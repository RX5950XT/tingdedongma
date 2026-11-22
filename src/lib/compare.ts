// Retry comparison (SPEC §4.5, §11.3): counts before → after, suggestions that were used, the listener's last line.
// Pure program — never a model — so the same two tries always give the same comparison.
import type { TopicId } from '../content/topics';
import type { Counts } from './marks';
import type { Utterance } from './utterances';

const norm = (t: string) => t.replace(/[\s\p{P}\p{S}]/gu, '');

function longestCommon(a: string, b: string): number {
  let best = 0;
  const prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j];
      prev[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
      if (prev[j] > best) best = prev[j];
      diag = up;
    }
  }
  return best;
}

/** A suggestion counts as used when most of it (≥ half, at least 3 characters) shows up in the new try. */
export function usedSuggestion(suggestion: string, spoken: string): boolean {
  const s = norm(suggestion);
  if (s.length < 2) return false;
  if (spoken.includes(s)) return true;
  const need = Math.max(3, Math.ceil(s.length * 0.5));
  return s.length >= need && longestCommon(s, spoken) >= need;
}

/** Suggestions from the earlier try (first alternative of each mark) that the new try picked up, deduplicated. */
export function wellUsed(before: Utterance[], after: Utterance[]): string[] {
  const spoken = norm(after.map((u) => u.transcript).join(''));
  const suggestions = [...new Set(before.flatMap((u) => u.marks.map((m) => m.alternatives[0]).filter(Boolean)))];
  return suggestions.filter((s) => usedSuggestion(s, spoken));
}

/** The listener's closing line after a retry (SPEC §11.3). */
export function retryLine(topic: TopicId, before: Counts, after: Counts): string {
  const better = after.words < before.words || after.soft < before.soft;
  if (topic === 'scam' && better && after.soft <= before.soft) return '好，那我們一起打 165 問問看。';
  if (before.soft > 0 && after.soft === 0) return '你說可以問，我就敢問了。';
  if (after.words < before.words) return '這次我聽得懂耶！';
  return '換個說法真的不容易，我們再試一次？';
}

/** More marks the second time must never read as blame (SPEC §4.5). */
export function gotMore(before: Counts, after: Counts): boolean {
  return after.words + after.soft > before.words + before.soft;
}
