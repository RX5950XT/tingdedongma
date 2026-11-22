// POST /api/followup — the listener asks one short question when the speaker goes quiet (SPEC §6.4).
// The browser gives up after 2 s and uses its own prepared questions, so a slow answer is simply unused.
import { FollowupBody, followup } from '../lib/server/extras.js';
import { errors, json, readJson } from '../lib/server/http.js';
import { log } from '../lib/server/log.js';
import { spend } from '../lib/server/ratelimit.js';
import { verifyToken } from '../lib/server/token.js';

export async function POST(request: Request): Promise<Response> {
  const session = verifyToken(request.headers.get('authorization'));
  if (!session) return errors.unauthorized();
  const raw = await readJson(request, 8 * 1024);
  if (raw === 'too_large') return errors.tooLarge();
  const parsed = FollowupBody.safeParse(raw);
  if (!parsed.success) return errors.badRequest();
  if (!spend(session, 'followup')) return errors.quota();

  const question = await followup(parsed.data).catch(() => null);
  log({ route: 'followup', status: question ? 200 : 502 });
  return question ? json({ question }) : errors.upstream();
}
