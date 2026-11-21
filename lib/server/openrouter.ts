// Thin wrappers for the three OpenRouter calls: chat completions, decisions (alpha), TTS.
import { config } from './config.js';

const BASE = 'https://openrouter.ai';

export class UpstreamError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function headers(): Record<string, string> {
  const key = config.apiKey();
  if (!key) throw new UpstreamError(500, 'OPENROUTER_API_KEY is not set');
  return {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': config.appUrl(),
    // Header values must be ISO-8859-1; percent-encode the Chinese title.
    'X-Title': encodeURIComponent('聽得懂嗎'),
  };
}

async function post(path: string, body: unknown, timeoutMs: number): Promise<Response> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    // Error bodies are OpenRouter's own messages (no user content); keep them short.
    const text = (await res.text()).slice(0, 300);
    throw new UpstreamError(res.status, text);
  }
  return res;
}

export interface ChatResult {
  content: string;
  model: string;
  cost: number;
  ms: number;
}

export async function chat(body: Record<string, unknown>, timeoutMs = 10_000): Promise<ChatResult> {
  const t0 = Date.now();
  const res = await post('/api/v1/chat/completions', body, timeoutMs);
  const json = (await res.json()) as {
    model?: string;
    choices?: { message?: { content?: string } }[];
    usage?: Usage;
  };
  const content = json.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new UpstreamError(502, 'chat: empty content');
  return { content, model: json.model ?? '', cost: costOf(json.usage), ms: Date.now() - t0 };
}

interface Usage {
  cost?: number;
  cost_details?: { upstream_inference_cost?: number };
}

/** BYOK requests report cost 0 and put the provider-billed amount in upstream_inference_cost; count both. */
function costOf(usage: Usage | undefined): number {
  return (usage?.cost ?? 0) + (usage?.cost_details?.upstream_inference_cost ?? 0);
}

export type DecisionAnswer =
  | { type: 'noul'; noul: number; confidence: number }
  | { type: 'choice'; choice: string; probabilities: Record<string, number>; confidence: number }
  | { type: 'score'; score: number; confidence: number }
  | { type: 'refusal' };

export interface DecisionsResult {
  answers: Record<string, DecisionAnswer | undefined>;
  model: string;
  cost: number;
  ms: number;
}

export async function decisions(body: Record<string, unknown>, timeoutMs = 6_000): Promise<DecisionsResult> {
  const t0 = Date.now();
  const res = await post('/api/alpha/decisions', body, timeoutMs);
  const json = (await res.json()) as { model?: string; answers?: Record<string, DecisionAnswer>; usage?: Usage };
  return { answers: json.answers ?? {}, model: json.model ?? '', cost: costOf(json.usage), ms: Date.now() - t0 };
}

/** Read a noul answer; refusal / missing / wrong type → null ("not answered", never "no"). */
export function noulOf(answers: DecisionsResult['answers'], key: string): number | null {
  const a = answers[key];
  return a && a.type === 'noul' && typeof a.noul === 'number' ? a.noul : null;
}

export interface TtsResult {
  audio: ArrayBuffer;
  contentType: string;
  ms: number;
}

export async function tts(body: Record<string, unknown>, timeoutMs = 15_000): Promise<TtsResult> {
  const t0 = Date.now();
  const res = await post('/api/v1/audio/speech', body, timeoutMs);
  return { audio: await res.arrayBuffer(), contentType: res.headers.get('content-type') ?? '', ms: Date.now() - t0 };
}
