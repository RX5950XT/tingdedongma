// Demo practice (SPEC §12.3): plays hard-coded utterances through the same store the live screen reads,
// so the demo looks exactly like a real run. Each line is spoken with its pre-recorded clip (src/lib/demoSound);
// muted, it waits a fixed time instead. No mic, no network.
import type { Row } from '../audio/segmentQueue';
import type { Utterance } from '../lib/utterances';
import { moodFor } from '../lib/marks';
import { playClip, stopClip } from '../lib/demoSound';
import { Store, type PracticeLike, type PracticeState } from './practice';

const LEAD_MS = 600;
const SPEAK_MS = 2600;
const MIN_SPEAK_MS = 800;
const JUDGE_MS = 1300;
const GAP_MS = 700;
const END_MS = 1500; // after the last line, before moving on to the report by itself

export class DemoPractice extends Store implements PracticeLike {
  readonly demo = true;
  readonly analyser = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private alive = true;
  private readonly lines: Utterance[];
  private readonly onEnd: () => void;

  /** `onEnd` runs once every line has played, so the demo walks on to the report without a tap. */
  constructor(lines: Utterance[], onEnd: () => void) {
    super();
    this.lines = lines;
    this.onEnd = onEnd;
    void this.play();
  }

  /** Resolves after `ms`; never resolves once the demo is stopped (its timer is cleared). */
  private wait(ms: number): Promise<void> {
    return new Promise((done) => this.timers.push(setTimeout(done, ms)));
  }

  private async play(): Promise<void> {
    await this.wait(LEAD_MS);
    for (let i = 0; i < this.lines.length; i++) {
      this.startClock();
      const t0 = Date.now();
      const spoke = await playClip(this.lines[i].transcript);
      if (!this.alive) return;
      await this.wait(spoke ? Math.max(0, MIN_SPEAK_MS - (Date.now() - t0)) : SPEAK_MS);
      this.stopClock();
      this.upsert({ seq: i, utt: i, status: 'pending' });
      await this.wait(JUDGE_MS);
      this.upsert(this.doneRow(i));
      await this.wait(GAP_MS);
    }
    await this.wait(END_MS);
    if (this.alive) this.onEnd();
  }

  private doneRow(i: number): Row {
    const u = this.lines[i];
    return {
      seq: i,
      utt: i,
      status: 'done',
      result: { seq: i, transcript: u.transcript, marks: u.marks, mood: moodFor(u.marks), degraded: false, timing: { asrMs: 0, decideMs: 0, totalMs: 0 } },
    };
  }

  checkSuspended(): void {}

  async resume(): Promise<void> {}

  private stop(): void {
    this.alive = false;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    stopClip();
  }

  /** Finishing early still shows every line (the demo always has a complete report). */
  async finish(): Promise<PracticeState> {
    this.stop();
    if (this.state.speaking) this.stopClock();
    this.set({ rows: this.lines.map((_, i) => this.doneRow(i)) });
    return this.state;
  }

  async abort(): Promise<void> {
    this.stop();
  }
}
