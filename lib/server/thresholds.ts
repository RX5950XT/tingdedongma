// Per-audience decision thresholds (SPEC §8.3). Calibrated in Phase 2.
import type { AudienceId } from '../../src/content/topics.js';

export interface Threshold {
  solid: number;
  dashed: number;
  pressure: number;
  unexpectedAdultMax: number;
}

export const THRESHOLDS: Record<AudienceId, Threshold> = {
  child: { solid: 0.75, dashed: 0.5, pressure: 0.6, unexpectedAdultMax: 0.4 },
  child6: { solid: 0.7, dashed: 0.45, pressure: 0.6, unexpectedAdultMax: 0.4 },
  foreign_student: { solid: 0.75, dashed: 0.5, pressure: 0.6, unexpectedAdultMax: 0.4 },
  parent: { solid: 0.8, dashed: 0.6, pressure: 0.55, unexpectedAdultMax: 0.4 },
  family: { solid: 0.8, dashed: 0.6, pressure: 0.6, unexpectedAdultMax: 0.4 },
  teen: { solid: 0.8, dashed: 0.6, pressure: 0.6, unexpectedAdultMax: 0.4 },
  student: { solid: 0.8, dashed: 0.6, pressure: 0.55, unexpectedAdultMax: 0.4 },
  blind_friend: { solid: 0.8, dashed: 0.6, pressure: 0.6, unexpectedAdultMax: 0.4 },
};
