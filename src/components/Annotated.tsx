// The wall-chart signature: a plain alternative written small above a word, like 注音 beside a character.
// Absolutely positioned (real <ruby> stretches the word's spacing when the note is wider than the word);
// a layout pass nudges the note back inside the nearest [data-annot-bounds] box so it never spills off-screen.
import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function Annotated({ note, tone, children }: { note: string; tone: 'term' | 'pressure'; children: ReactNode }) {
  const label = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = label.current;
    const bounds = el?.closest('[data-annot-bounds]')?.getBoundingClientRect();
    if (!el || !bounds) return;
    el.style.setProperty('--shift', '0px');
    const r = el.getBoundingClientRect();
    const shift = r.left < bounds.left ? bounds.left - r.left : r.right > bounds.right ? bounds.right - r.right : 0;
    el.style.setProperty('--shift', `${shift}px`);
  });
  return (
    <span className="annot">
      {children}
      <span ref={label} className={`annot-note tone-${tone}`} aria-hidden="true">
        {note}
      </span>
    </span>
  );
}
