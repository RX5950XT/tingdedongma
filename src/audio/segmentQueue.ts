// Ordered segment queue (SPEC §5.2): increasing seq, at most 2 requests in flight, 12 s timeout per segment.
import { postSegment } from '../api/client';
import type { Scenario } from '../content/topics';
import type { SegmentResult } from '../shared/api';
import { floatToWavBase64 } from './wav';

const MAX_IN_FLIGHT = 2;
const TIMEOUT_MS = 12_000;

export type RowStatus = 'pending' | 'done' | 'failed';
export interface Row {
  seq: number;
  status: RowStatus;
  result?: SegmentResult;
  error?: number;
}

export class SegmentQueue {
  private seq = 0;
  private inFlight = 0;
  private waiting: { seq: number; audio: string }[] = [];
  private transcripts = new Map<number, string>();
  private readonly scenario: Scenario;
  private readonly onRow: (row: Row) => void;

  constructor(scenario: Scenario, onRow: (row: Row) => void) {
    this.scenario = scenario;
    this.onRow = onRow;
  }

  push(samples: Float32Array): void {
    const seq = this.seq++;
    this.onRow({ seq, status: 'pending' });
    this.waiting.push({ seq, audio: floatToWavBase64(samples) });
    this.pump();
  }

  private pump(): void {
    while (this.inFlight < MAX_IN_FLIGHT && this.waiting.length) {
      const job = this.waiting.shift()!;
      this.inFlight++;
      void this.send(job.seq, job.audio).finally(() => {
        this.inFlight--;
        this.pump();
      });
    }
  }

  /** Context = transcripts of the two previous segments that are already back (text only, never stored). */
  private context(seq: number): string[] {
    return [seq - 2, seq - 1].map((s) => this.transcripts.get(s)).filter((t): t is string => !!t);
  }

  private async send(seq: number, audioBase64: string): Promise<void> {
    try {
      const result = await postSegment(
        {
          seq,
          topic: this.scenario.topic,
          audience: this.scenario.audience,
          audioBase64,
          context: this.context(seq),
          ...(this.scenario.topic === 'free' ? { title: this.scenario.title } : {}),
        },
        AbortSignal.timeout(TIMEOUT_MS),
      );
      if (result.transcript) this.transcripts.set(seq, result.transcript);
      this.onRow({ seq, status: 'done', result });
    } catch (e) {
      this.onRow({ seq, status: 'failed', error: e instanceof Error && 'status' in e ? Number(e.status) : 0 });
    }
  }
}
