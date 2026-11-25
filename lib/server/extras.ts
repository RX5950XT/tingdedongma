// Small model calls: silence-rescue question (SPEC §6.4), mode-2 coverage (§6.7), TTS (§6.6).
import { z } from 'zod';
import { PICTURE_ELEMENTS } from '../../src/content/picture.js';
import { AUDIENCES, TOPICS, type AudienceId, type TopicId } from '../../src/content/topics.js';
import type { DescribeResponse } from '../../src/shared/api.js';
import { config } from './config.js';
import { log } from './log.js';
import { toTaiwan } from './opencc.js';
import { chat, decisions, noulOf, tts } from './openrouter.js';
import { describeQuestion, describeState, followupPrompt, TTS_STYLE } from './prompts.js';
import { isSafe, oneLine } from './safety.js';
import { titleOf, whoOf } from './segment.js';
import { pcm16ToWav } from './wav.js';

export const FollowupBody = z.object({
  topic: z.enum(Object.keys(TOPICS) as [TopicId, ...TopicId[]]),
  audience: z.enum(Object.keys(AUDIENCES) as [AudienceId, ...AudienceId[]]),
  title: z.string().max(80).optional(),
  audienceText: z.string().max(48).optional(),
  recentTranscript: z.array(z.string().max(300)).max(3),
});

/** One short, friendly question in the listener's voice; null when the model says nothing usable. */
export async function followup(body: z.infer<typeof FollowupBody>): Promise<string | null> {
  const m = config.models();
  const r = await chat(
    {
      models: [m.asr, m.asrFallback],
      messages: [{ role: 'user', content: followupPrompt(whoOf(body), titleOf(body), body.recentTranscript) }],
      temperature: 0.7,
      max_tokens: 60,
      provider: { data_collection: 'deny' },
    },
    2_500,
  );
  log({ route: 'followup', step: 'chat', model: r.model as `${string}/${string}`, ms: r.ms, cost: r.cost });
  const q = toTaiwan(oneLine(r.content, 24));
  return q && isSafe(q) ? q : null;
}

export const DescribeBody = z.object({ transcript: z.string().min(1).max(3000) });

const DESCRIBE_COVERED = 0.5;

export async function describe(transcript: string): Promise<DescribeResponse> {
  const m = config.models();
  const questions = Object.fromEntries(PICTURE_ELEMENTS.map((e, k) => [`e${k}_covered`, describeQuestion(e.label)]));
  const ask = (model: string) => decisions({ model, state: describeState(transcript), questions, provider: { data_collection: 'deny' } }, 4_000);
  const r = await ask(m.decider).catch(() => ask(m.deciderFallback));
  log({ route: 'describe', step: 'decisions', model: r.model as `${string}/${string}`, ms: r.ms, cost: r.cost });
  const covered: string[] = [];
  const missing: string[] = [];
  PICTURE_ELEMENTS.forEach((e, k) => ((noulOf(r.answers, `e${k}_covered`) ?? 0) >= DESCRIBE_COVERED ? covered : missing).push(e.id));
  return { covered, missing };
}

export const TtsBody = z.object({ text: z.string().min(1).max(300) });

/** Gemini TTS only returns 24 kHz PCM; wrap it as WAV for <audio>. */
export async function speak(text: string): Promise<Uint8Array> {
  const m = config.models();
  const r = await tts({ model: m.tts, input: text, voice: m.ttsVoice, response_format: 'pcm', instructions: TTS_STYLE }, 25_000);
  log({ route: 'tts', step: 'tts', model: m.tts as `${string}/${string}`, ms: r.ms });
  return pcm16ToWav(new Uint8Array(r.audio), 24_000);
}
