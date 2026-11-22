// "What the listener heard" (SPEC §4.4-3): every jargon / maybe_jargon becomes one empty cell per character,
// English words two cells. `parts` drives the on-screen 田字格; `heard` / `ttsText` are the plain-text forms.
import type { Mark } from '../shared/api';

const ASCII_WORD = /[A-Za-z0-9]+/g;

/** Number of empty cells a hidden word takes: one per CJK character, two per English word, punctuation kept out. */
function cellCount(text: string): number {
  const collapsed = text.replace(ASCII_WORD, '\u0000');
  return [...collapsed].reduce((n, ch) => (ch === '\u0000' ? n + 2 : /[\s\p{P}]/u.test(ch) ? n : n + 1), 0);
}

export type HeardPart = { kind: 'text'; text: string } | { kind: 'gap'; cells: number; word: string };

export interface Heard {
  original: string;
  heard: string;
  ttsText: string;
  parts: HeardPart[];
}

export function heardOf(transcript: string, marks: Mark[]): Heard {
  const hidden = marks.filter((m) => m.kind !== 'pressure').sort((a, b) => a.start - b.start);
  const parts: HeardPart[] = [];
  let tts = '';
  let at = 0;
  for (const m of hidden) {
    if (m.start > at) parts.push({ kind: 'text', text: transcript.slice(at, m.start) });
    parts.push({ kind: 'gap', cells: Math.max(1, cellCount(m.text)), word: m.text });
    tts += transcript.slice(at, m.start) + '嗯……';
    at = m.end;
  }
  if (at < transcript.length) parts.push({ kind: 'text', text: transcript.slice(at) });
  const heard = parts.map((p) => (p.kind === 'text' ? p.text : '□'.repeat(p.cells))).join('');
  return { original: transcript, heard, ttsText: tts + transcript.slice(at), parts };
}
