// API contract shared by browser and server (SPEC §6.1). Types only, no imports with side effects.
import type { AudienceId, TopicId } from '../content/topics.js';

export type MarkKind = 'jargon' | 'maybe_jargon' | 'pressure';
export type ListenerMood = 'neutral' | 'confused' | 'nervous' | 'smile';

export interface Mark {
  id: string;
  text: string;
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
}

export interface SegmentResult {
  seq: number;
  transcript: string;
  marks: Mark[];
  mood: ListenerMood;
  degraded: boolean;
  timing: { asrMs: number; decideMs: number; totalMs: number };
}

export interface SessionResponse {
  token: string;
  expiresAt: number;
}

export interface ApiError {
  error: { code: string; message: string };
}
