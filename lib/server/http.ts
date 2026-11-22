// Response helpers: one JSON error shape, Chinese messages safe to show users (SPEC §6).
export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function fail(status: number, code: string, message: string): Response {
  return json({ error: { code, message } }, status);
}

export const errors = {
  unauthorized: () => fail(401, 'unauthorized', '練習連線過期了，請重新整理頁面再試一次。'),
  badRequest: () => fail(400, 'bad_request', '資料格式不對，請重新整理頁面再試一次。'),
  tooLarge: () => fail(413, 'too_large', '這段太長了，請分成短一點的句子說。'),
  upstream: () => fail(502, 'upstream', '聽的人暫時沒聽清楚，請再說一次。'),
  quota: () => fail(429, 'quota', '今天練習的人太多了，先看示範好嗎？'),
};

/** Parse a JSON body with a hard byte cap (the cap runs before JSON.parse). */
export async function readJson(request: Request, maxBytes: number): Promise<unknown | 'too_large' | null> {
  const text = await request.text();
  if (text.length > maxBytes) return 'too_large';
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
