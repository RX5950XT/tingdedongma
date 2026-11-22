// POST /api/tts — read "what the listener heard" aloud (SPEC §6.6). Returns audio/wav bytes, not JSON.
import { speak, TtsBody } from '../lib/server/extras.js';
import { errors, readJson } from '../lib/server/http.js';
import { log } from '../lib/server/log.js';
import { spend } from '../lib/server/ratelimit.js';
import { verifyToken } from '../lib/server/token.js';

export async function POST(request: Request): Promise<Response> {
  const session = verifyToken(request.headers.get('authorization'));
  if (!session) return errors.unauthorized();
  const raw = await readJson(request, 4 * 1024);
  if (raw === 'too_large') return errors.tooLarge();
  const parsed = TtsBody.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.some((i) => i.code === 'too_big') ? errors.tooLarge() : errors.badRequest();
  if (!spend(session, 'tts')) return errors.quota();

  try {
    const wav = await speak(parsed.data.text);
    log({ route: 'tts', status: 200 });
    return new Response(new Blob([wav as Uint8Array<ArrayBuffer>]), { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' } });
  } catch {
    log({ route: 'tts', status: 502 });
    return errors.upstream();
  }
}
