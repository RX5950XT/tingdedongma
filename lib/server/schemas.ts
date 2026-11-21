// JSON schemas sent to models + zod validators for what comes back (SPEC §7.3).
import { z } from 'zod';

export const SEGMENT_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['transcript', 'candidates'],
  properties: {
    transcript: { type: 'string' },
    candidates: {
      type: 'array',
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['type', 'text', 'alternatives'],
        properties: {
          type: { type: 'string', enum: ['term', 'phrase'] },
          text: { type: 'string' },
          alternatives: { type: 'array', minItems: 1, maxItems: 2, items: { type: 'string' } },
        },
      },
    },
  },
} as const;

export const SegmentOutput = z.object({
  transcript: z.string(),
  candidates: z
    .array(
      z.object({
        type: z.enum(['term', 'phrase']),
        text: z.string().min(1),
        alternatives: z.array(z.string()).min(1).max(2),
      }),
    )
    .max(8),
});
export type SegmentOutput = z.infer<typeof SegmentOutput>;

/** Model output may be wrapped in ```json fences; strip them before parsing. */
export function parseJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  return JSON.parse(cleaned);
}
