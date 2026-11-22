// Browser-side API calls. The practice token is fetched once and refreshed when it expires.
import type { DescribeResponse, FollowupRequest, ReportRequest, ReportResponse, SegmentRequest, SegmentResult, SessionResponse } from '../shared/api';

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

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify(body),
    signal,
  });
  if (res.status === 401) session = null;
  if (!res.ok) throw new ApiError(res.status, path);
  return res;
}

export async function postSegment(body: SegmentRequest, signal: AbortSignal): Promise<SegmentResult> {
  return (await (await post('/api/segment', body, signal)).json()) as SegmentResult;
}

export async function postReport(body: ReportRequest): Promise<ReportResponse> {
  return (await (await post('/api/report', body, AbortSignal.timeout(15_000))).json()) as ReportResponse;
}

/** Resolves within `ms`; the caller falls back to prepared questions on any failure (SPEC §4.8-3). */
export async function postFollowup(body: FollowupRequest, ms: number): Promise<string> {
  const json = (await (await post('/api/followup', body, AbortSignal.timeout(ms))).json()) as { question?: unknown };
  if (typeof json.question !== 'string' || !json.question) throw new ApiError(502, 'followup');
  return json.question;
}

export async function postDescribe(transcript: string): Promise<DescribeResponse> {
  return (await (await post('/api/describe', { transcript }, AbortSignal.timeout(10_000))).json()) as DescribeResponse;
}

export async function postTts(text: string): Promise<Blob> {
  return (await post('/api/tts', { text }, AbortSignal.timeout(28_000))).blob();
}

/** Cheap liveness check for the topic page; false means "offer the demo". */
export async function healthy(): Promise<boolean> {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(5_000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Warm the token before the user starts talking so the first segment is not slower. */
export function prefetchSession(): void {
  void token().catch(() => undefined);
}
