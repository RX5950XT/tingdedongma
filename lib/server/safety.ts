// Post-check for every model-written sentence shown to users (SPEC §9): no blame words, no religious terms.
// A hit means the caller swaps in its fixed fallback copy.
const BANNED = /錯|不對|扣分|失敗|佛|菩薩|功德|業障|修行|法師/;

export function isSafe(text: string): boolean {
  return !BANNED.test(text);
}

/** First non-empty line, quotes and trailing whitespace removed, capped to `max` characters. */
export function oneLine(text: string, max: number): string {
  const line = text.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? '';
  return [...line.replace(/^[「『"']+|[」』"']+$/g, '')].slice(0, max).join('');
}
