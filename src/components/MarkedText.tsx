// One transcript line with the three mark styles (SPEC §4.0). Marks are buttons: tap to see the alternative.
import { MARK_CLASS } from '../lib/marks';
import type { Mark } from '../shared/api';

interface Props {
  text: string;
  marks: Mark[];
  showMarks: boolean;
  onPick?: (mark: Mark) => void;
}

export function MarkedText({ text, marks, showMarks, onPick }: Props) {
  if (!showMarks || !marks.length) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const m of [...marks].sort((a, b) => a.start - b.start)) {
    if (m.start > at) parts.push(text.slice(at, m.start));
    parts.push(
      <button
        key={m.id}
        type="button"
        onClick={() => onPick?.(m)}
        className={`${MARK_CLASS[m.kind]} mark-enter cursor-pointer font-[inherit] text-[length:inherit] leading-[inherit]`}
        aria-label={`${m.text}：${m.kind === 'pressure' ? '可能讓人不敢問' : '可能聽不懂'}，點一下看換句話說`}
      >
        {m.text}
      </button>,
    );
    at = m.end;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}
