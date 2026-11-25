// Per-audience decision thresholds (SPEC §8.3), calibrated in Phase 2 on eval/labeled.jsonl with
// baseten/bison-1 + the "mix" question set (see eval/results/decisions.md). pNot = 1 - understand.
// child / parent / family come from per-audience scans; the others have little data and use the
// conservative global value (SPEC: a wrong mark hurts more than a missed one). child's 0.72 keeps the
// cheat-sheet wording (給人信心、給人方便, 0.68–0.71) unmarked, so following the cheat sheet clears the marks.
import type { AudienceId } from '../../src/content/topics.js';

export interface Threshold {
  solid: number;
  dashed: number;
  pressure: number;
  unexpectedAdultMax: number;
}

export const THRESHOLDS: Record<AudienceId, Threshold> = {
  child: { solid: 0.9, dashed: 0.72, pressure: 0.5, unexpectedAdultMax: 0.4 },
  child6: { solid: 0.85, dashed: 0.65, pressure: 0.5, unexpectedAdultMax: 0.4 },
  foreign_student: { solid: 0.85, dashed: 0.6, pressure: 0.55, unexpectedAdultMax: 0.4 },
  parent: { solid: 0.8, dashed: 0.55, pressure: 0.65, unexpectedAdultMax: 0.4 },
  family: { solid: 0.85, dashed: 0.6, pressure: 0.55, unexpectedAdultMax: 0.4 },
  teen: { solid: 0.85, dashed: 0.6, pressure: 0.55, unexpectedAdultMax: 0.4 },
  student: { solid: 0.85, dashed: 0.6, pressure: 0.55, unexpectedAdultMax: 0.4 },
  blind_friend: { solid: 0.85, dashed: 0.6, pressure: 0.55, unexpectedAdultMax: 0.4 },
  custom: { solid: 0.85, dashed: 0.6, pressure: 0.55, unexpectedAdultMax: 0.4 },
};
