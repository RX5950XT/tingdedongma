import type { ListenerMood, Mark, MarkKind } from '../shared/api';

/** CSS class per mark kind (styles in index.css; shapes differ, not only colours). */
export const MARK_CLASS: Record<MarkKind, string> = {
  jargon: 'mark-jargon',
  maybe_jargon: 'mark-maybe',
  pressure: 'mark-pressure',
};

const norm = (t: string) => t.replace(/[\s\p{P}]/gu, '');

/** One entry per word or phrase across the practice. 「老師應該教過吧」 and 「你們老師應該教過吧」 count once
 *  (one contains the other), and so do 「身口意」 and 「身、口、意」. The first occurrence is kept. */
export function uniqueMarks(marks: Mark[]): Mark[] {
  const kept: Mark[] = [];
  for (const m of marks) {
    const t = norm(m.text);
    if (!kept.some((k) => norm(k.text).includes(t) || t.includes(norm(k.text)))) kept.push(m);
  }
  return kept;
}

/** Same rule as the server's moodOf, for lines that never went through it (demo). */
export function moodFor(marks: Mark[]): ListenerMood {
  if (marks.some((m) => m.kind === 'pressure')) return 'nervous';
  return marks.length ? 'confused' : 'smile';
}

export interface Counts {
  words: number;
  soft: number;
}

/** Unique words / pressure phrases; `off` holds words the user said are not jargon (browser only). */
export function countMarks(marks: Mark[], off: Record<string, boolean> = {}): Counts {
  return {
    words: uniqueMarks(marks.filter((m) => m.kind !== 'pressure')).filter((m) => !off[m.text]).length,
    soft: uniqueMarks(marks.filter((m) => m.kind === 'pressure')).length,
  };
}
