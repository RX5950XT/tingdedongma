// Force-cut pieces of one utterance read as one sentence (SPEC §5.1): the model ends every piece with 。, so the
// joint 。 is dropped and marks are shifted onto the joined text. Pure functions, shared by live view and report.
import type { Row } from '../audio/segmentQueue';
import type { Mark } from '../shared/api';

export interface Utterance {
  seq: number;
  transcript: string;
  marks: Mark[];
}

/** Consecutive rows of the same utterance, in send order. */
export function groupRows(rows: Row[]): Row[][] {
  const groups: Row[][] = [];
  for (const r of rows) {
    const last = groups.at(-1);
    if (last && last[0].utt === r.utt) last.push(r);
    else groups.push([r]);
  }
  return groups;
}

/** A piece's text as shown inside its line: a closing 。 becomes ，when another piece of the same breath follows. */
export function pieceText(transcript: string, last: boolean): string {
  return last ? transcript : transcript.replace(/[。．.]+$/u, '，');
}

/** Sentences of a transcript, split after 。！？ (for "the clearest sentence"). */
export function sentencesOf(transcript: string): string[] {
  return (transcript.match(/[^。！？!?]+[。！？!?]*/gu) ?? []).map((s) => s.trim()).filter(Boolean);
}

/** Join pieces into one sentence. Marks are shifted onto the joined text; a mark that began in the previous piece
 *  (negative start) lands across the joint; overlapping marks keep the earlier one. `more`: pieces still to come. */
export function joinPieces(pieces: { seq: number; transcript: string; marks: Mark[] }[], more = false): Utterance {
  let transcript = '';
  const marks: Mark[] = [];
  pieces.forEach((p, i) => {
    const text = pieceText(p.transcript, i === pieces.length - 1 && !more);
    const at = transcript.length;
    for (const m of p.marks) {
      const shifted = { ...m, start: m.start + at, end: m.end + at };
      if (m.end <= text.length && shifted.start >= 0 && !marks.some((k) => shifted.start < k.end && k.start < shifted.end)) marks.push(shifted);
    }
    transcript += text;
  });
  return { seq: pieces[0].seq, transcript, marks };
}

/** Everything that was heard, one entry per utterance. */
export function toUtterances(rows: Row[]): Utterance[] {
  return groupRows(rows)
    .map((g) => g.flatMap((r) => (r.status === 'done' && r.result?.transcript ? [{ seq: r.seq, transcript: r.result.transcript, marks: r.result.marks }] : [])))
    .filter((pieces) => pieces.length > 0)
    .map((pieces) => joinPieces(pieces));
}
