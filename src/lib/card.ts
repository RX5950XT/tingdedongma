// Plain-words card (SPEC §4.6): word → plain alternative, pressure phrase → kinder wording. Browser only (localStorage, ≤ 10).
import type { Mark } from '../shared/api';
import { uniqueMarks } from './marks';
import type { Utterance } from './utterances';

export interface CardData {
  id: string;
  title: string;
  who: string;
  date: string;
  words: [from: string, to: string][];
  phrases: [from: string, to: string][];
}

const KEY = 'tdm.cards';
const MAX = 10;

export function buildCard(o: { title: string; who: string; runs: Utterance[][]; off: Record<string, boolean>; rewrites: Record<string, string> }): CardData {
  const all: Mark[] = o.runs.flatMap((r) => r.flatMap((u) => u.marks));
  const words = uniqueMarks(all.filter((m) => m.kind !== 'pressure' && !o.off[m.text])).map((m): [string, string] => [m.text, m.alternatives[0] ?? '']);
  const phrases = uniqueMarks(all.filter((m) => m.kind === 'pressure')).map((m): [string, string] => [m.text, o.rewrites[m.id] ?? m.alternatives[0] ?? '']);
  const d = new Date();
  return { id: String(d.getTime()), title: o.title, who: o.who, date: `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, words, phrases };
}

export function cardText(c: CardData): string {
  return [
    `白話詞卡｜說給${c.who}聽：${c.title}（${c.date}）`,
    ...c.words.map(([a, b]) => `${a} → ${b}`),
    ...(c.phrases.length ? ['可以換個說法的話：', ...c.phrases.map(([a, b]) => `「${a}」→「${b}」`)] : []),
    '先讓人聽得懂，好意才送得到。',
  ].join('\n');
}

const isCard = (x: unknown): x is CardData =>
  !!x && typeof x === 'object' && typeof (x as CardData).id === 'string' && Array.isArray((x as CardData).words) && Array.isArray((x as CardData).phrases);

export function savedCards(): CardData[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter(isCard) : [];
  } catch {
    return [];
  }
}

/** Newest first, at most 10; storage failures (private mode, full) are ignored — the card still shows. */
export function saveCard(c: CardData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([c, ...savedCards().filter((x) => x.id !== c.id)].slice(0, MAX)));
  } catch {
    /* storage unavailable: nothing to keep */
  }
}
