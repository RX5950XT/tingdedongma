// HMAC-signed practice token (SPEC §6.2): "<sessionId>.<expiresAt>.<sig>".
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const TTL_MS = 30 * 60 * 1000;

function secret(): string {
  const s = process.env.SESSION_SECRET?.trim();
  if (!s) throw new Error('SESSION_SECRET is not set');
  return s;
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function issueToken(now = Date.now()): { token: string; expiresAt: number } {
  const expiresAt = now + TTL_MS;
  const payload = `${randomUUID()}.${expiresAt}`;
  return { token: `${payload}.${sign(payload)}`, expiresAt };
}

/** Returns the sessionId when the token is authentic and unexpired, else null. */
export function verifyToken(header: string | null, now = Date.now()): string | null {
  const token = header?.startsWith('Bearer ') ? header.slice(7) : '';
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return Number(exp) > now ? id : null;
}
