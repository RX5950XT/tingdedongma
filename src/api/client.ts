// Browser-side API calls. The practice token is fetched once and refreshed when it expires.
import type { SegmentRequest, SegmentResult, SessionResponse } from '../shared/api';

let session: SessionResponse | null = null;

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function token(): Promise<string> {
  if (session && session.expiresAt - Date.now() > 60_000) return session.token;
  const res = await fetch('/api/session', { method: 'POST' });
  if (!res.ok) throw new ApiError(res.status, 'session');
  session = (await res.json()) as SessionResponse;
  return session.token;
}

export async function postSegment(body: SegmentRequest, signal: AbortSignal): Promise<SegmentResult> {
  const res = await fetch('/api/segment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify(body),
    signal,
  });
  if (res.status === 401) session = null;
  if (!res.ok) throw new ApiError(res.status, 'segment');
  return (await res.json()) as SegmentResult;
}

/** Warm the token before the user starts talking so the first segment is not slower. */
export function prefetchSession(): void {
  void token().catch(() => undefined);
}
