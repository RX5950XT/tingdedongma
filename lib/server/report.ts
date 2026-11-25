// /api/report (SPEC §6.5): the clearest sentence (Decisions `choice`) + "praise first, then remind" text (report model).
// Counts, "what they heard" and the retry comparison are pure program and stay in the browser.
import { z } from 'zod';
import { AUDIENCES, TOPICS, type AudienceId, type TopicId } from '../../src/content/topics.js';
import type { ReportResponse } from '../../src/shared/api.js';
import { config } from './config.js';
import { log } from './log.js';
import { toTaiwan } from './opencc.js';
import { chat, decisions } from './openrouter.js';
import { BEST_INSTRUCTIONS, bestState, REPORT_JSON_SCHEMA, reportSystem, reportUser } from './prompts.js';
import { isSafe } from './safety.js';
import { parseJson } from './schemas.js';
import { titleOf, whoOf } from './segment.js';

const MAX_BEST_OPTIONS = 12;

export const ReportBody = z.object({
  topic: z.enum(Object.keys(TOPICS) as [TopicId, ...TopicId[]]),
  audience: z.enum(Object.keys(AUDIENCES) as [AudienceId, ...AudienceId[]]),
  title: z.string().max(80).optional(),
  audienceText: z.string().max(48).optional(),
  sentences: z.array(z.string().max(400)).min(1).max(40),
  words: z.array(z.string().max(40)).max(30),
  pressure: z.array(z.object({ id: z.string().max(24), text: z.string().max(80), alternatives: z.array(z.string().max(80)).max(2) })).max(15),
});
export type ReportBody = z.infer<typeof ReportBody>;

const ReportOutput = z.object({
  praise: z.string(),
  pressureNotes: z.array(z.object({ markId: z.string(), why: z.string(), rewrite: z.string() })),
  closing: z.string(),
});

export const FALLBACK = {
  praise: '這句你用了很具體的說法，聽的人比較容易跟上。',
  why: '聽的人可能會覺得不好意思問',
  closing: '換個說法，再說一次看看吧！',
};

const clip = (s: string, n: number) => [...toTaiwan(s.trim())].slice(0, n).join('');

/** Index of the clearest non-empty sentence; one option needs no model call. */
export async function bestSentence(body: ReportBody): Promise<number> {
  // Prefer sentences with nothing marked: praising a sentence that also holds a marked word reads as mixed signals.
  const marked = [...body.words, ...body.pressure.map((p) => p.text)];
  const all = body.sentences.map((text, i) => ({ key: `s${i}`, text: text.trim(), i })).filter((o) => o.text);
  const clean = all.filter((o) => !marked.some((m) => o.text.includes(m)));
  const options = (clean.length ? clean : all).slice(0, MAX_BEST_OPTIONS);
  if (options.length <= 1) return options[0]?.i ?? 0;
  const m = config.models();
  const ask = (model: string) =>
    decisions(
      {
        model,
        state: bestState(whoOf(body), titleOf(body), options),
        questions: { best: { type: 'choice', instructions: BEST_INSTRUCTIONS, criteria: Object.fromEntries(options.map((o) => [o.key, o.text])) } },
        provider: { data_collection: 'deny' },
      },
      4_000,
    );
  const r = await ask(m.decider).catch(() => ask(m.deciderFallback));
  log({ route: 'report', step: 'decisions', model: r.model as `${string}/${string}`, ms: r.ms, cost: r.cost });
  const a = r.answers.best;
  const hit = a?.type === 'choice' ? options.find((o) => o.key === a.choice) : undefined;
  return hit?.i ?? options[0].i;
}

/** Fallback-only report text: used when the writer fails, times out or says something off-limits. */
export function fallbackText(body: ReportBody): Omit<ReportResponse, 'bestSentenceIndex' | 'degraded'> {
  return {
    praise: FALLBACK.praise,
    pressureNotes: body.pressure.map((p) => ({ markId: p.id, why: FALLBACK.why, rewrite: p.alternatives[0] ?? '' })),
    closing: FALLBACK.closing,
  };
}

async function writeText(body: ReportBody, best: number): Promise<Omit<ReportResponse, 'bestSentenceIndex' | 'degraded'>> {
  const m = config.models();
  const r = await chat(
    {
      models: [m.report, m.reportFallback],
      messages: [
        { role: 'system', content: reportSystem(whoOf(body), titleOf(body)) },
        { role: 'user', content: reportUser(body.sentences, best, body.words, body.pressure) },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'report', strict: true, schema: REPORT_JSON_SCHEMA } },
      temperature: 0.4,
      max_tokens: 700,
      // Every current Gemini text model reasons by default and refuses effort 'none'; 'low' keeps it ~1.6 s.
      reasoning: { effort: 'low' },
      provider: { data_collection: 'deny' },
    },
    9_000,
  );
  log({ route: 'report', step: 'chat', model: r.model as `${string}/${string}`, ms: r.ms, cost: r.cost });
  const out = ReportOutput.parse(parseJson(r.content));
  const fb = fallbackText(body);
  const praise = clip(out.praise, 80);
  const closing = clip(out.closing, 40);
  return {
    praise: praise && isSafe(praise) ? praise : fb.praise,
    // One note per pressure mark, in input order; a missing or off-limits note falls back to the generator's rewrite.
    pressureNotes: fb.pressureNotes.map((f) => {
      const n = out.pressureNotes.find((x) => x.markId === f.markId);
      const why = n ? clip(n.why, 40) : '';
      const rewrite = n ? clip(n.rewrite, 36) : '';
      return { markId: f.markId, why: why && isSafe(why) ? why : f.why, rewrite: rewrite && isSafe(rewrite) ? rewrite : f.rewrite };
    }),
    closing: closing && isSafe(closing) ? closing : fb.closing,
  };
}

export async function runReport(body: ReportBody): Promise<ReportResponse> {
  const best = await bestSentence(body).catch(() => {
    log({ route: 'report', step: 'decisions', status: 502 });
    return body.sentences.findIndex((s) => s.trim());
  });
  const index = Math.max(0, best);
  try {
    return { bestSentenceIndex: index, ...(await writeText(body, index)), degraded: false };
  } catch {
    log({ route: 'report', step: 'chat', status: 502 });
    return { bestSentenceIndex: index, ...fallbackText(body), degraded: true };
  }
}
