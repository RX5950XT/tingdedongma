// POST /api/describe — mode 2: which of the six picture elements the speaker got across (SPEC §6.7).
import { DescribeBody, describe } from '../lib/server/extras.js';
import { errors, json, readJson } from '../lib/server/http.js';
import { log } from '../lib/server/log.js';
import { spend } from '../lib/server/ratelimit.js';
import { verifyToken } from '../lib/server/token.js';

export async function POST(request: Request): Promise<Response> {
  const session = verifyToken(request.headers.get('authorization'));
  if (!session) return errors.unauthorized();
  const raw = await readJson(request, 16 * 1024);
  if (raw === 'too_large') return errors.tooLarge();
  const parsed = DescribeBody.safeParse(raw);
  if (!parsed.success) return errors.badRequest();
  if (!spend(session, 'describe')) return errors.quota();

  try {
    const result = await describe(parsed.data.transcript);
    log({ route: 'describe', status: 200 });
    return json(result);
  } catch {
    log({ route: 'describe', status: 502 });
    return errors.upstream();
  }
}
