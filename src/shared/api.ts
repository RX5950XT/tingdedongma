// API contract shared by browser and server (SPEC §6.1). Types only, no imports with side effects.
import type { AudienceId, TopicId } from '../content/topics.js';

export type MarkKind = 'jargon' | 'maybe_jargon' | 'pressure';
export type ListenerMood = 'neutral' | 'confused' | 'nervous' | 'smile';

export interface Mark {
  id: string;
  text: string;
  /** Position in the transcript. Negative when the word began in the previous piece of the same utterance (carry). */
  start: number;
  end: number;
  kind: MarkKind;
  probability: number;
  unexpected: boolean;
  alternatives: string[];
  reason?: string;
}

export interface SegmentRequest {
  seq: number;
  topic: TopicId;
  audience: AudienceId;
  audioBase64: string;
  context: string[];
  title?: string;
  audienceText?: string;
  /** Previous piece of the same utterance, as shown (force-cut). */
  carry?: string;
}

export interface SegmentResult {
  seq: number;
  transcript: string;
  marks: Mark[];
  mood: ListenerMood;
  degraded: boolean;
  timing: { asrMs: number; decideMs: number; totalMs: number };
}

/** SPEC §6.5. Counts, "what they heard" and the retry comparison are computed in the browser from the
 *  segment results (pure program); the server only adds what needs a model. */
export interface ReportRequest {
  topic: TopicId;
  audience: AudienceId;
  title?: string;
  audienceText?: string;
  sentences: string[];
  words: string[];
  pressure: { id: string; text: string; alternatives: string[] }[];
}

export interface ReportResponse {
  bestSentenceIndex: number;
  praise: string;
  pressureNotes: { markId: string; why: string; rewrite: string }[];
  closing: string;
  degraded: boolean;
}

export interface FollowupRequest {
  topic: TopicId;
  audience: AudienceId;
  title?: string;
  audienceText?: string;
  recentTranscript: string[];
}

export interface DescribeResponse {
  covered: string[];
  missing: string[];
}

export interface SessionResponse {
  token: string;
  expiresAt: number;
}

export interface ApiError {
  error: { code: string; message: string };
}
