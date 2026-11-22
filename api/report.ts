// POST /api/report — clearest sentence + "praise first, then remind" text (SPEC §6.5).
import { errors, json, readJson } from '../lib/server/http.js';
import { log } from '../lib/server/log.js';
import { spend } from '../lib/server/ratelimit.js';
import { ReportBody, runReport } from '../lib/server/report.js';
import { verifyToken } from '../lib/server/token.js';

export async function POST(request: Request): Promise<Response> {
  const session = verifyToken(request.headers.get('authorization'));
  if (!session) return errors.unauthorized();
  const raw = await readJson(request, 64 * 1024);
  if (raw === 'too_large') return errors.tooLarge();
  const parsed = ReportBody.safeParse(raw);
  if (!parsed.success) return errors.badRequest();
  if (!spend(session, 'report')) return errors.quota();

  const t0 = Date.now();
  const result = await runReport(parsed.data);
  log({ route: 'report', step: 'total', ms: Date.now() - t0, status: 200 });
  return json(result);
}
