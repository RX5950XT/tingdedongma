// POST /api/segment — one VAD segment in, transcript + marks out (SPEC §6.3).
import { errors, json, readJson } from '../lib/server/http.js';
import { log } from '../lib/server/log.js';
import { audioTooLong, MAX_AUDIO_B64, runSegment, SegmentBody } from '../lib/server/segment.js';
import { verifyToken } from '../lib/server/token.js';

export async function POST(request: Request): Promise<Response> {
  if (!verifyToken(request.headers.get('authorization'))) return errors.unauthorized();

  const raw = await readJson(request, MAX_AUDIO_B64 + 4096);
  if (raw === 'too_large') return errors.tooLarge();
  const parsed = SegmentBody.safeParse(raw);
  if (!parsed.success) return errors.badRequest();
  if (audioTooLong(parsed.data.audioBase64)) return errors.tooLarge();

  const result = await runSegment(parsed.data);
  log({ route: 'segment', step: 'total', seq: result.seq, ms: result.timing.totalMs, status: 200 });
  return json(result);
}
