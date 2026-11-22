// Renders "what the listener heard": hidden words as empty 田字格 cells.
import type { HeardPart } from '../lib/heard';

export function HeardText({ parts }: { parts: HeardPart[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'text' ? (
          <span key={i}>{p.text}</span>
        ) : (
          <span key={i} role="img" aria-label="一個聽不懂的詞" className="whitespace-nowrap">
            {Array.from({ length: p.cells }, (_, k) => (
              <span key={k} className="grid-cell" />
            ))}
          </span>
        ),
      )}
    </>
  );
}
