// One practice run: mic + VAD + segment queue, exposed as an external store for React (useSyncExternalStore).
import type { Mic } from '../audio/mic';
import { SegmentQueue, type Row } from '../audio/segmentQueue';
import type { AudienceId, TopicId } from '../content/topics';

export interface PracticeState {
  rows: Row[];
  speaking: boolean;
  /** Talk time accumulated before the current utterance. */
  speakMs: number;
  speakingSince: number | null;
  suspended: boolean;
}

const SETTLE_TIMEOUT_MS = 13_000;

/** The VAD + onnxruntime bundle is large; load it on the topic page, not on home. */
export const loadMic = () => import('../audio/mic');

export class Practice {
  private state: PracticeState = { rows: [], speaking: false, speakMs: 0, speakingSince: null, suspended: false };
  private readonly listeners = new Set<() => void>();
  private readonly queue: SegmentQueue;
  private mic: Mic | null = null;

  private constructor(topic: TopicId, audience: AudienceId) {
    this.queue = new SegmentQueue(topic, audience, (row) => this.upsert(row));
  }

  /** Call from a click handler (opens the mic synchronously enough for iOS). */
  static async start(topic: TopicId, audience: AudienceId): Promise<Practice> {
    const context = new AudioContext(); // before any await: iOS only allows this inside the tap
    const p = new Practice(topic, audience);
    const { openMic } = await loadMic();
    const micPromise = openMic(context, {
      onSpeechStart: () => p.set({ speaking: true, speakingSince: Date.now() }),
      onSpeechEnd: () => p.stopClock(),
      onSegment: (samples) => p.queue.push(samples),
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

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  snapshot = (): PracticeState => this.state;

  private set(patch: Partial<PracticeState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  private stopClock(): void {
    const { speakingSince, speakMs } = this.state;
    this.set({ speaking: false, speakingSince: null, speakMs: speakMs + (speakingSince ? Date.now() - speakingSince : 0) });
  }

  private upsert(row: Row): void {
    const rows = this.state.rows.filter((r) => r.seq !== row.seq).concat(row).sort((a, b) => a.seq - b.seq);
    this.set({ rows });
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
