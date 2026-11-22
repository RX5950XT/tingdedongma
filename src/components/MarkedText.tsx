// One transcript line with the three mark styles (SPEC §4.0). Marks are buttons: tap to see the alternative.
// `annotate` writes that mark's plain alternative above the word (the wall-chart signature).
import { MARK_CLASS } from '../lib/marks';
import { Annotated } from './Annotated';
import type { Mark } from '../shared/api';

interface Props {
  text: string;
  marks: Mark[];
  showMarks: boolean;
  annotate?: string | null;
  onPick?: (mark: Mark) => void;
}

export function MarkedText({ text, marks, showMarks, annotate, onPick }: Props) {
  if (!showMarks || !marks.length) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const m of [...marks].sort((a, b) => a.start - b.start)) {
    if (m.start > at) parts.push(text.slice(at, m.start));
    const button = (
      <button
        type="button"
        onClick={() => onPick?.(m)}
        className={`${MARK_CLASS[m.kind]} mark-enter cursor-pointer align-baseline font-[inherit] text-[length:inherit] leading-[1.3]`}
        aria-label={`${m.text}：${m.kind === 'pressure' ? '可能讓人不敢問' : '可能聽不懂'}，可以改說「${m.alternatives[0]}」`}
      >
        {m.text}
      </button>
    );
    parts.push(
      annotate === m.id ? (
        <Annotated key={m.id} note={m.alternatives[0]} tone={m.kind === 'pressure' ? 'pressure' : 'term'}>
          {button}
        </Annotated>
      ) : (
        <span key={m.id}>{button}</span>
      ),
    );
    at = m.end;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}
