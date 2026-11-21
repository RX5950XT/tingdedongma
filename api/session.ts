// POST /api/session — issue a 30-minute practice token (SPEC §6.2).
import { fail, json } from '../lib/server/http.js';
import { log } from '../lib/server/log.js';
import { issueToken } from '../lib/server/token.js';

export async function POST(): Promise<Response> {
  try {
    const body = issueToken();
    log({ route: 'session', status: 200 });
    return json(body);
  } catch {
    log({ route: 'session', status: 500 });
    return fail(500, 'not_ready', '網站還在準備中，請稍後再試。');
  }
}
