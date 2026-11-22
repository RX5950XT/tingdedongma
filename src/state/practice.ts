// One practice run: mic + VAD + segment queue, exposed as an external store for React (useSyncExternalStore).
// The demo (state/demo.ts) implements the same PracticeLike surface without a mic or any API.
import type { Mic } from '../audio/mic';
import { SegmentQueue, type Row } from '../audio/segmentQueue';
import type { Scenario } from '../content/topics';

export interface PracticeState {
  rows: Row[];
  speaking: boolean;
  /** Talk time accumulated before the current utterance. */
  speakMs: number;
  speakingSince: number | null;
  /** When the last utterance ended (silence rescue counts from here); null before the first one. */
  lastSpeechEndAt: number | null;
  suspended: boolean;
}

export interface PracticeLike {
  readonly demo: boolean;
  readonly analyser: AnalyserNode | null;
  subscribe: (fn: () => void) => () => void;
  snapshot: () => PracticeState;
  checkSuspended: () => void;
  resume: () => Promise<void>;
  finish: () => Promise<PracticeState>;
  abort: () => Promise<void>;
}

export const EMPTY_STATE: PracticeState = { rows: [], speaking: false, speakMs: 0, speakingSince: null, lastSpeechEndAt: null, suspended: false };

const SETTLE_TIMEOUT_MS = 13_000;

/** The VAD + onnxruntime bundle is large; load it on the topic page, not on home. */
export const loadMic = () => import('../audio/mic');

/** Shared store plumbing for the real practice and the demo. */
export class Store {
  protected state: PracticeState = EMPTY_STATE;
  private readonly listeners = new Set<() => void>();

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  snapshot = (): PracticeState => this.state;

  protected set(patch: Partial<PracticeState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  protected startClock(): void {
    this.set({ speaking: true, speakingSince: Date.now() });
  }

  protected stopClock(): void {
    const { speakingSince, speakMs } = this.state;
    const now = Date.now();
    this.set({ speaking: false, speakingSince: null, speakMs: speakMs + (speakingSince ? now - speakingSince : 0), lastSpeechEndAt: now });
  }

  protected upsert(row: Row): void {
    const rows = this.state.rows.filter((r) => r.seq !== row.seq).concat(row).sort((a, b) => a.seq - b.seq);
    this.set({ rows });
  }
}

export class Practice extends Store implements PracticeLike {
  readonly demo = false;
  private readonly queue: SegmentQueue;
  private mic: Mic | null = null;
  private utt = 0;

  private constructor(scenario: Scenario) {
    super();
    this.queue = new SegmentQueue(scenario, (row) => this.upsert(row));
  }

  /** Call from a click handler (opens the mic synchronously enough for iOS). */
  static async start(scenario: Scenario): Promise<Practice> {
    const context = new AudioContext(); // before any await: iOS only allows this inside the tap
    const p = new Practice(scenario);
    const { openMic } = await loadMic();
    const micPromise = openMic(context, {
      onSpeechStart: () => {
        p.utt++;
        p.startClock();
      },
      onSpeechEnd: () => p.stopClock(),
      onSegment: (samples) => p.queue.push(samples, p.utt),
    });
    try {
      p.mic = await micPromise;
    } catch (e) {
      await context.close().catch(() => undefined);
      throw e;
    }
    await p.mic.start();
    return p;
  }

  get analyser(): AnalyserNode | null {
    return this.mic?.analyser ?? null;
  }

  checkSuspended(): void {
    if (this.mic && this.mic.context.state !== 'running') this.set({ suspended: true });
  }

  async resume(): Promise<void> {
    await this.mic?.start();
    this.set({ suspended: false });
  }

  /** Flush speech in progress, wait for in-flight segments (bounded), release the mic. */
  async finish(): Promise<PracticeState> {
    await this.mic?.stop();
    if (this.state.speaking) this.stopClock();
    const deadline = Date.now() + SETTLE_TIMEOUT_MS;
    while (this.state.rows.some((r) => r.status === 'pending') && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 150));
    }
    await this.mic?.destroy();
    this.mic = null;
    return this.state;
  }

  async abort(): Promise<void> {
    await this.mic?.destroy();
    this.mic = null;
  }
}
