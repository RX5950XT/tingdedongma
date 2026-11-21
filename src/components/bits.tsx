// Small shared pieces: brand mark, legend, opener hints, waveform.
import { useEffect, useRef } from 'react';

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="18" stroke="#0E6B7F" strokeWidth="2" />
      <circle cx="20" cy="20" r="11" stroke="#0E6B7F" strokeWidth="2" opacity="0.55" />
      <circle cx="20" cy="20" r="4" fill="#0E6B7F" />
      <path d="M20 20 L33 9" stroke="#EA580C" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="29" cy="12" r="2.5" fill="#EA580C" />
    </svg>
  );
}

export function Legend({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex flex-wrap gap-x-3 gap-y-1 ${compact ? 'text-xs' : 'text-[13px]'} text-ink-2`}>
      <span className="flex items-center gap-1.5">
        <span className="mark-jargon">{compact ? '聽不懂' : '術語'}</span>
        {!compact && '他可能聽不懂的詞'}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="mark-maybe">{compact ? '可能' : '實踐'}</span>
        {!compact && '可能聽不懂'}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="mark-pressure">{compact ? '不敢問' : '很簡單'}</span>
        {!compact && '讓人不敢問、或覺得被唸的話'}
      </span>
    </div>
  );
}

export function OpenerHints({ openers, variant }: { openers: readonly string[]; variant: 'list' | 'chips' }) {
  if (variant === 'chips') {
    return (
      <div className="flex flex-wrap gap-1.5 text-xs text-faint">
        {openers.map((o, i) => (
          <span key={o} className="rounded-full border border-line px-2.5 py-0.5">
            {i + 1} {o}
          </span>
        ))}
      </div>
    );
  }
  return (
    <ol className="flex flex-col gap-1.5">
      {openers.map((o, i) => (
        <li key={o} className="flex items-center gap-3 rounded-[14px] border border-line bg-white px-3.5 py-2">
          <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-teal font-num text-sm font-bold text-white">{i + 1}</span>
          <span className="text-base font-bold">「{o}」</span>
        </li>
      ))}
    </ol>
  );
}

/** Live input level from an AnalyserNode (no model involved). */
export function Waveform({ analyser, active }: { analyser: AnalyserNode | null; active: boolean }) {
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    let raf = 0;
    const tick = () => {
      analyser.getByteFrequencyData(data);
      bars.current.forEach((el, i) => {
        if (!el) return;
        const v = data[2 + i * 3] / 255;
        el.style.height = `${6 + Math.round(v * 22)}px`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [analyser]);
  return (
    <span className="flex h-7 items-center gap-[3px]" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            bars.current[i] = el;
          }}
          className={`inline-block h-1.5 w-1 rounded-sm transition-[height] duration-75 ${active ? 'bg-teal' : 'bg-line-2'}`}
        />
      ))}
    </span>
  );
}
