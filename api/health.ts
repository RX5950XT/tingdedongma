// GET /api/health  — SPEC §6.8. ?deep=1 makes one tiny decisions call and one tiny chat call.
import { config } from '../lib/server/config.js';
import { log } from '../lib/server/log.js';
import { chat, decisions, UpstreamError } from '../lib/server/openrouter.js';

async function probe(fn: () => Promise<{ ms: number }>): Promise<{ ok: boolean; ms?: number; status?: number }> {
  try {
    const { ms } = await fn();
    return { ok: true, ms };
  } catch (e) {
    return { ok: false, status: e instanceof UpstreamError ? e.status : 0 };
  }
}

export async function GET(request: Request): Promise<Response> {
  const models = config.models();
  const deep = new URL(request.url).searchParams.get('deep') === '1';
  const body: Record<string, unknown> = { ok: true, models, time: new Date().toISOString() };

  if (deep) {
    const [decider, asr] = await Promise.all([
      probe(() =>
        decisions({
          model: models.decider,
          state: '天空是藍色的。',
          questions: { q: { type: 'noul', instructions: '這句話是在描述天空嗎？' } },
        }),
      ),
      probe(() =>
        chat({
          model: models.asr,
          messages: [{ role: 'user', content: '回答「好」' }],
          max_tokens: 5,
          provider: { data_collection: 'deny' },
        }),
      ),
    ]);
    body.deep = { decider, asr };
    body.ok = decider.ok && asr.ok;
  }

  log({ route: 'health', status: body.ok ? 200 : 503 });
  return Response.json(body, { status: body.ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
