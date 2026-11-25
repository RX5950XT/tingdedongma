// /api/segment pipeline (SPEC §6.3): listen + loose proposals (Gemini) → strict judging (Decisions) → marks.
import { z } from 'zod';
import { DEICTIC_TIP, DEICTIC_WORDS } from '../../src/content/picture.js';
import { audienceOf, AUDIENCES, cleanTitle, FREE_AUDIENCE_MAX, FREE_TITLE_MAX, TOPICS, type AudienceId, type TopicId } from '../../src/content/topics.js';
import type { ListenerMood, Mark, SegmentResult } from '../../src/shared/api.js';
import { config } from './config.js';
import { lexiconHits } from './lexicon.js';
import { log } from './log.js';
import { toTaiwan } from './opencc.js';
import { chat, decisions, noulOf, UpstreamError, type DecisionsResult } from './openrouter.js';
import { decisionQuestionsMix as Q, decisionState, SEGMENT_SYSTEM, segmentUserText } from './prompts.js';
import { parseJson, SEGMENT_JSON_SCHEMA, SegmentOutput } from './schemas.js';
import { THRESHOLDS } from './thresholds.js';

export const MAX_AUDIO_B64 = 400 * 1024;
const MAX_WAV_SECONDS = 10;

export const SegmentBody = z.object({
  seq: z.number().int().min(0).max(10_000),
  topic: z.enum(Object.keys(TOPICS) as [TopicId, ...TopicId[]]),
  audience: z.enum(Object.keys(AUDIENCES) as [AudienceId, ...AudienceId[]]),
  audioBase64: z.string().min(100).max(MAX_AUDIO_B64),
  context: z.array(z.string().max(300)).max(2),
  /** Free mode only: the user's own topic. Preset topics always use the server's title. */
  title: z.string().max(FREE_TITLE_MAX * 2).optional(),
  /** Free mode, audience 'custom': the user's own words for the listener. */
  audienceText: z.string().max(FREE_AUDIENCE_MAX * 2).optional(),
  /** The previous piece of the same utterance as shown on screen (force-cut, SPEC §5.1). Lets a word cut in two
   *  (「身、口、｜意」) be found across the joint; such a mark has a negative start (it begins in the carry). */
  carry: z.string().max(300).optional(),
});
export type SegmentBody = z.infer<typeof SegmentBody>;

/** The topic title the prompts see. Free text is cleaned; an empty free title falls back to a neutral one. */
export function titleOf(body: Pick<SegmentBody, 'topic' | 'title'>): string {
  if (body.topic !== 'free') return TOPICS[body.topic].title;
  return cleanTitle(body.title ?? '') || '講者自己選的題目';
}

/** The listener the prompts see: a preset's description, or the user's own words (cleaned) for a custom one. */
export function whoOf(body: { audience: AudienceId; audienceText?: string }): string {
  return audienceOf(body).description;
}

/** Seconds of audio in a 16-bit PCM WAV, or null when the header is not a WAV we accept. */
export function wavSeconds(b64: string): number | null {
  const head = Buffer.from(b64.slice(0, 64), 'base64');
  if (head.length < 44 || head.toString('ascii', 0, 4) !== 'RIFF' || head.toString('ascii', 8, 12) !== 'WAVE') return null;
  const byteRate = head.readUInt32LE(28);
  const bytes = Math.floor((b64.length * 3) / 4) - 44;
  return byteRate > 0 ? bytes / byteRate : null;
}

/** RMS of the 16-bit PCM payload, 0–1. Near-silent audio makes the model invent text from context. */
export function wavRms(b64: string): number {
  const buf = Buffer.from(b64, 'base64');
  const n = Math.floor((buf.length - 44) / 2);
  if (n <= 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = buf.readInt16LE(44 + i * 2) / 32768;
    sum += v * v;
  }
  return Math.sqrt(sum / n);
}
const MIN_RMS = 0.008; // keep in sync with src/audio/mic.ts

/** The model sometimes echoes the context back instead of transcribing; treat that as "not heard". */
export function echoesContext(transcript: string, context: string[]): boolean {
  const norm = (t: string) => t.replace(/[\s\p{P}]/gu, '');
  const t = norm(transcript);
  return t.length > 0 && context.some((c) => norm(c).includes(t));
}

export function audioTooLong(b64: string): boolean {
  const s = wavSeconds(b64);
  return s === null || s > MAX_WAV_SECONDS;
}

interface Candidate {
  type: 'term' | 'phrase';
  text: string;
  start: number;
  alternatives: string[];
  /** Matches the fixed lexicon of well-known words / pressure phrases (a prior the judge's threshold accounts for). */
  known?: boolean;
}

/** Lexicon hits in carry + transcript that reach into this piece, positioned relative to the transcript. */
export function lexiconFor(transcript: string, carry: string, topic: TopicId): Candidate[] {
  return lexiconHits(carry + transcript, topic)
    .map((h) => ({ ...h, start: h.start - carry.length }))
    .filter((h) => h.start + h.text.length > 0);
}

export async function listen(body: SegmentBody): Promise<{ transcript: string; candidates: Candidate[]; ms: number }> {
  const m = config.models();
  const r = await chat(
    {
      models: [m.asr, m.asrFallback],
      messages: [
        { role: 'system', content: SEGMENT_SYSTEM },
        {
          role: 'user',
          content: [
            { type: 'text', text: segmentUserText(whoOf(body), titleOf(body), body.context) },
            { type: 'input_audio', input_audio: { data: body.audioBase64, format: 'wav' } },
          ],
        },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'segment', strict: true, schema: SEGMENT_JSON_SCHEMA } },
      temperature: 0,
      max_tokens: 800,
      provider: { data_collection: 'deny' },
    },
    8_000,
  );
  log({ route: 'segment', step: 'chat', seq: body.seq, model: r.model as `${string}/${string}`, ms: r.ms, cost: r.cost });
  const out = SegmentOutput.parse(parseJson(r.content));
  const said = toTaiwan(out.transcript.trim());
  const transcript = echoesContext(said, body.context) ? '' : said;
  const candidates = transcript ? withLexicon(locate(transcript, out.candidates), lexiconFor(transcript, body.carry ?? '', body.topic)) : [];
  return { transcript, candidates, ms: r.ms };
}

/** Keep only candidates that are exact substrings of the transcript; dedupe by text; sort by position. */
export function locate(transcript: string, raw: SegmentOutput['candidates']): Candidate[] {
  const seen = new Set<string>();
  const found: Candidate[] = [];
  for (const c of raw) {
    const text = toTaiwan(c.text.trim());
    const start = text ? transcript.indexOf(text) : -1;
    if (start < 0 || seen.has(text)) continue;
    // A lone character (e.g. 「簡」 from a forced cut mid-word) is never a word the listener can stumble on.
    if (c.type === 'term' && [...text.replace(/[\s\p{P}]/gu, '')].length < 2) continue;
    seen.add(text);
    found.push({ type: c.type, text, start, alternatives: c.alternatives.map((a) => toTaiwan(a.trim()).replace(/[。．.]+$/u, '')).filter(Boolean) });
  }
  return found.sort((a, b) => a.start - b.start);
}

const overlaps = (a: Candidate, b: Candidate) => a.start < b.start + b.text.length && b.start < a.start + a.text.length;

/** Add lexicon hits the generator missed. A generator candidate overlapping a hit wins (its alternatives fit the
 *  context) but is flagged `known` when the hit is of the same type. */
export function withLexicon(cands: Candidate[], hits: Candidate[]): Candidate[] {
  const flagged = cands.map((c) => (hits.some((h) => h.type === c.type && overlaps(h, c)) ? { ...c, known: true } : c));
  const extra = hits.filter((h) => !cands.some((c) => overlaps(h, c))).map((h) => ({ ...h, known: true }));
  return [...flagged, ...extra].sort((a, b) => a.start - b.start).slice(0, 10);
}

async function judge(body: SegmentBody, transcript: string, cands: Candidate[]): Promise<DecisionsResult> {
  const questions: Record<string, unknown> = {};
  cands.forEach((c, i) => {
    if (c.type === 'term') {
      questions[`t${i}_understand`] = Q.understand(c.text);
      questions[`t${i}_adultjargon`] = Q.adultJargon(c.text);
    } else {
      questions[`p${i}_pressure`] = Q.pressure(c.text);
    }
  });
  const m = config.models();
  const state = decisionState(whoOf(body), titleOf(body), (body.carry ?? '') + transcript);
  const ask = (model: string, timeoutMs: number) => decisions({ model, state, questions, provider: { data_collection: 'deny' } }, timeoutMs);
  const status = (e: unknown) => (e instanceof UpstreamError ? e.status : 504);
  // The primary judge rate-limits bursts (429): one quick retry, then the second-best deterministic judge
  // (Phase 2 eval) instead of the degraded path, which would mark every candidate.
  const r = await ask(m.decider, 2_500)
    .catch(async (e: unknown) => {
      log({ route: 'segment', step: 'decisions', seq: body.seq, model: m.decider as `${string}/${string}`, status: status(e) });
      if (status(e) !== 429) throw e;
      await new Promise((ok) => setTimeout(ok, 300));
      return ask(m.decider, 2_000);
    })
    .catch((e: unknown) => {
      log({ route: 'segment', step: 'decisions', seq: body.seq, model: m.decider as `${string}/${string}`, status: status(e) });
      return ask(m.deciderFallback, 2_500);
    });
  log({ route: 'segment', step: 'decisions', seq: body.seq, model: r.model as `${string}/${string}`, ms: r.ms, cost: r.cost });
  return r;
}

/** Lexicon phrases are curated pressure phrases; the judge scores 「其實很簡單」 0.47–0.62 depending on punctuation
 *  around it, so a known phrase needs a little less evidence (docs/DECISIONS.md). */
const KNOWN_PHRASE_BONUS = 0.15;

/** Turn candidates + answers into marks. answers === null means the judge failed (degraded path). */
export function toMarks(seq: number, audience: AudienceId, cands: Candidate[], answers: DecisionsResult['answers'] | null): Mark[] {
  const th = THRESHOLDS[audience];
  const marks: Mark[] = [];
  cands.forEach((c, i) => {
    const base = { id: `${seq}-${i}`, text: c.text, start: c.start, end: c.start + c.text.length, alternatives: c.alternatives };
    if (c.type === 'phrase') {
      const p = answers ? noulOf(answers, `p${i}_pressure`) : null;
      const bar = c.known ? th.pressure - KNOWN_PHRASE_BONUS : th.pressure;
      if (p === null || p >= bar) marks.push({ ...base, kind: 'pressure', probability: p ?? 0.5, unexpected: false });
      return;
    }
    const understand = answers ? noulOf(answers, `t${i}_understand`) : null;
    if (understand === null) {
      marks.push({ ...base, kind: 'maybe_jargon', probability: 0.5, unexpected: false });
      return;
    }
    const pNot = 1 - understand;
    if (pNot < th.dashed) return;
    const adult = noulOf(answers!, `t${i}_adultjargon`);
    const unexpected = adult !== null && adult < th.unexpectedAdultMax;
    marks.push({ ...base, kind: pNot >= th.solid ? 'jargon' : 'maybe_jargon', probability: pNot, unexpected });
  });
  return dropOverlaps(marks);
}

/** Marks must not overlap for rendering; keep the earlier one. */
function dropOverlaps(marks: Mark[]): Mark[] {
  const kept: Mark[] = [];
  for (const m of marks) if (!kept.some((k) => m.start < k.end && k.start < m.end)) kept.push(m);
  return kept;
}

export function moodOf(transcript: string, marks: Mark[]): ListenerMood {
  if (!transcript) return 'neutral';
  if (marks.some((m) => m.kind === 'pressure')) return 'nervous';
  if (marks.length) return 'confused';
  return 'smile';
}

/** Mode 2 (SPEC §4.7): pointing words are matched by program, never judged by a model. */
export function deicticMarks(seq: number, transcript: string): Mark[] {
  const marks: Mark[] = [];
  for (const w of DEICTIC_WORDS) {
    for (let at = transcript.indexOf(w); at >= 0; at = transcript.indexOf(w, at + w.length)) {
      marks.push({ id: `${seq}-d${marks.length}`, text: w, start: at, end: at + w.length, kind: 'maybe_jargon', probability: 1, unexpected: false, alternatives: [DEICTIC_TIP] });
    }
  }
  return dropOverlaps(marks.sort((a, b) => a.start - b.start));
}

export async function runSegment(body: SegmentBody): Promise<SegmentResult> {
  const t0 = Date.now();
  const empty = (asrMs: number): SegmentResult => ({
    seq: body.seq, transcript: '', marks: [], mood: 'neutral', degraded: false, timing: { asrMs, decideMs: 0, totalMs: Date.now() - t0 },
  });

  if (wavRms(body.audioBase64) < MIN_RMS) return empty(0);

  let heard: Awaited<ReturnType<typeof listen>>;
  try {
    heard = await listen(body);
  } catch {
    log({ route: 'segment', step: 'chat', seq: body.seq, status: 502 });
    return empty(Date.now() - t0);
  }
  if (!heard.transcript) return empty(heard.ms);
  if (body.topic === 'describe_picture') {
    const marks = deicticMarks(body.seq, heard.transcript);
    return { seq: body.seq, transcript: heard.transcript, marks, mood: moodOf(heard.transcript, marks), degraded: false, timing: { asrMs: heard.ms, decideMs: 0, totalMs: Date.now() - t0 } };
  }

  let answers: DecisionsResult['answers'] | null = null;
  let decideMs = 0;
  if (heard.candidates.length) {
    const t1 = Date.now();
    try {
      answers = (await judge(body, heard.transcript, heard.candidates)).answers;
    } catch {
      log({ route: 'segment', step: 'decisions', seq: body.seq, status: 502 });
    }
    decideMs = Date.now() - t1;
  }
  const marks = toMarks(body.seq, body.audience, heard.candidates, answers);
  return {
    seq: body.seq,
    transcript: heard.transcript,
    marks,
    mood: moodOf(heard.transcript, marks),
    degraded: heard.candidates.length > 0 && answers === null,
    timing: { asrMs: heard.ms, decideMs, totalMs: Date.now() - t0 },
  };
}
