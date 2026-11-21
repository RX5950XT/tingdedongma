// "What the listener heard" (SPEC §4.4-3): every jargon / maybe_jargon becomes □ per character, English words □□.
import type { Mark } from '../shared/api';

const ASCII_WORD = /[A-Za-z0-9]+/g;

function boxes(text: string): string {
  const latinCollapsed = text.replace(ASCII_WORD, '\u0000');
  return [...latinCollapsed].map((ch) => (ch === '\u0000' ? '□□' : /\s/.test(ch) ? '' : /\p{P}/u.test(ch) ? ch : '□')).join('');
}

export interface Heard {
  original: string;
  heard: string;
  ttsText: string;
}

export function heardOf(transcript: string, marks: Mark[]): Heard {
  const hidden = marks.filter((m) => m.kind !== 'pressure').sort((a, b) => a.start - b.start);
  let heard = '';
  let tts = '';
  let at = 0;
  for (const m of hidden) {
    heard += transcript.slice(at, m.start) + boxes(m.text);
    tts += transcript.slice(at, m.start) + '嗯……';
    at = m.end;
  }
  return { original: transcript, heard: heard + transcript.slice(at), ttsText: tts + transcript.slice(at) };
}
