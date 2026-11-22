// Demo practice (SPEC §12.3): plays hard-coded utterances through the same store the live screen reads,
// so the demo looks exactly like a real run. No mic, no network.
import type { Row } from '../audio/segmentQueue';
import type { Utterance } from '../lib/utterances';
import { moodFor } from '../lib/marks';
import { Store, type PracticeLike, type PracticeState } from './practice';

const SPEAK_MS = 2600;
const JUDGE_MS = 1300;
const GAP_MS = 700;

export class DemoPractice extends Store implements PracticeLike {
  readonly demo = true;
  readonly analyser = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private readonly lines: Utterance[];

  constructor(lines: Utterance[]) {
    super();
    this.lines = lines;
    let t = 600;
    lines.forEach((_, i) => {
      this.at(t, () => this.startClock());
      t += SPEAK_MS;
      this.at(t, () => {
        this.stopClock();
        this.upsert({ seq: i, utt: i, status: 'pending' });
      });
      this.at(t + JUDGE_MS, () => this.upsert(this.doneRow(i)));
      t += JUDGE_MS + GAP_MS;
    });
  }

  private at(ms: number, fn: () => void): void {
    this.timers.push(setTimeout(fn, ms));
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

  /** Finishing early still shows every line (the demo always has a complete report). */
  async finish(): Promise<PracticeState> {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (this.state.speaking) this.stopClock();
    this.set({ rows: this.lines.map((_, i) => this.doneRow(i)) });
    return this.state;
  }

  async abort(): Promise<void> {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
