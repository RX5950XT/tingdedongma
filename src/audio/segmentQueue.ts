// Ordered segment queue (SPEC §5.2): increasing seq, at most 2 requests in flight, 12 s timeout per segment.
// Pieces of one force-cut utterance go one after another, each carrying the previous piece's text, so a word
// cut in two can still be marked (SPEC §5.1).
import { postSegment } from '../api/client';
import { pieceText } from '../lib/utterances';
import type { Scenario } from '../content/topics';
import type { SegmentResult } from '../shared/api';
import { floatToWavBase64 } from './wav';

const MAX_IN_FLIGHT = 2;
const TIMEOUT_MS = 12_000;

export type RowStatus = 'pending' | 'done' | 'failed';
export interface Row {
  seq: number;
  /** One VAD utterance (speech start → end). Force-cut pieces share it and read as one caption line (SPEC §5.1). */
  utt: number;
  status: RowStatus;
  result?: SegmentResult;
  error?: number;
}

export class SegmentQueue {
  private seq = 0;
  private inFlight = 0;
  private waiting: { seq: number; utt: number; audio: string }[] = [];
  private transcripts = new Map<number, string>();
  private uttOf = new Map<number, number>();
  private busyUtts = new Set<number>();
  private readonly scenario: Scenario;
  private readonly onRow: (row: Row) => void;

  constructor(scenario: Scenario, onRow: (row: Row) => void) {
    this.scenario = scenario;
    this.onRow = onRow;
  }

  push(samples: Float32Array, utt: number): void {
    const seq = this.seq++;
    this.uttOf.set(seq, utt);
    this.onRow({ seq, utt, status: 'pending' });
    this.waiting.push({ seq, utt, audio: floatToWavBase64(samples) });
    this.pump();
  }

  private pump(): void {
    while (this.inFlight < MAX_IN_FLIGHT) {
      const i = this.waiting.findIndex((j) => !this.busyUtts.has(j.utt));
      if (i < 0) return;
      const [job] = this.waiting.splice(i, 1);
      this.inFlight++;
      this.busyUtts.add(job.utt);
      void this.send(job.seq, job.utt, job.audio).finally(() => {
        this.inFlight--;
        this.busyUtts.delete(job.utt);
        this.pump();
      });
    }
  }

  /** The previous piece of the same utterance as it is shown (its closing 。 dropped), if it came back. */
  private carry(seq: number, utt: number): string | undefined {
    if (this.uttOf.get(seq - 1) !== utt) return undefined;
    const t = this.transcripts.get(seq - 1);
    return t ? pieceText(t, false).slice(-200) : undefined;
  }

  /** Context = transcripts of the two previous segments that are already back (text only, never stored). */
  private context(seq: number): string[] {
    return [seq - 2, seq - 1].map((s) => this.transcripts.get(s)).filter((t): t is string => !!t);
  }

  private async send(seq: number, utt: number, audioBase64: string): Promise<void> {
    try {
      const result = await postSegment(
        {
          seq,
          topic: this.scenario.topic,
          audience: this.scenario.audience,
          audioBase64,
          context: this.context(seq),
          ...(this.scenario.topic === 'free' ? { title: this.scenario.title } : {}),
          ...(this.carry(seq, utt) ? { carry: this.carry(seq, utt) } : {}),
        },
        AbortSignal.timeout(TIMEOUT_MS),
      );
      if (result.transcript) this.transcripts.set(seq, result.transcript);
      this.onRow({ seq, utt, status: 'done', result });
    } catch (e) {
      this.onRow({ seq, utt, status: 'failed', error: e instanceof Error && 'status' in e ? Number(e.status) : 0 });
    }
  }
}
