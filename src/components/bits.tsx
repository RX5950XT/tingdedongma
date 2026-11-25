// Small shared pieces: brand mark, wordmark, legend, opener hints, waveform, icons.
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { COPY } from '../copy';
import { demoSound } from '../lib/demoSound';

/** Logo: a cobalt chart card holding an ear drawn as a question mark; the dot is the one annotation. */
export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="40" height="40" rx="11" fill="#1F4FA3" />
      <path d="M13.5 16.5a6.5 6.5 0 1 1 10.6 5c-2.3 1.8-3.6 3-3.6 5.6" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M17.6 16.6a2.6 2.6 0 0 1 4.6-1.4" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
      <circle cx="20.5" cy="32" r="2.6" fill="#FDBA74" />
    </svg>
  );
}

/** Breaks after 「：」 and 「、」 first, so 「什麼是三好四給？」 or 「給人方便」 stays together when it fits. */
export function Title({ text }: { text: string }) {
  return text.split(/(?<=[：、])/).map((p, i) => (
    <span key={i} className="inline-block">
      {p}
    </span>
  ));
}

export function Wordmark({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark size={size === 'lg' ? 40 : 34} />
      <span className={`font-round ${size === 'lg' ? 'text-[24px]' : 'text-[21px]'} leading-none tracking-wide text-ink`}>{COPY.title}</span>
    </span>
  );
}

export function Legend({ compact = false }: { compact?: boolean }) {
  return (
    <ul className={`m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 ${compact ? 'text-xs' : 'text-[13px]'} text-ink-2`} aria-label="標記圖例">
      <li className="flex items-center gap-1.5">
        <span className="mark-jargon">{compact ? '聽不懂' : '術語'}</span>
        {!compact && '他可能聽不懂的詞'}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="mark-maybe">{compact ? '可能' : '實踐'}</span>
        {!compact && '可能聽不懂'}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="mark-pressure">{compact ? '不敢問' : '很簡單'}</span>
        {!compact && '讓人不敢問、或覺得被唸的話'}
      </li>
    </ul>
  );
}

export function OpenerHints({ openers, variant, highlight = -1 }: { openers: readonly string[]; variant: 'list' | 'chips'; highlight?: number }) {
  if (variant === 'chips') {
    return (
      <ol className="m-0 flex list-none flex-wrap gap-1.5 p-0 text-[13px] text-ink-2">
        {openers.map((o, i) => (
          <li
            key={o}
            className={`flex items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 transition-colors duration-300 ${
              i === highlight ? 'border-chart bg-chart-soft font-bold text-chart-ink' : 'border-line bg-paper'
            }`}
          >
            <span className="grid size-5 place-items-center rounded-full bg-chart-soft font-round text-xs text-chart-ink">{i + 1}</span>
            {o}
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol className="m-0 flex list-none flex-col gap-2 p-0">
      {openers.map((o, i) => (
        <li key={o} className="flex items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-chart font-round text-base text-white">{i + 1}</span>
          <span className="text-base font-bold text-ink">「{o}」</span>
        </li>
      ))}
    </ol>
  );
}

/** Report-style panel: chart (3px cobalt border, cobalt title band) or plain (2px line border). */
export function Panel({ title, children, tone = 'plain' }: { title: React.ReactNode; children: React.ReactNode; tone?: 'plain' | 'chart' }) {
  return (
    <section className={`overflow-hidden rounded-[22px] ${tone === 'chart' ? 'border-[3px] border-chart' : 'border-2 border-line'} bg-paper`}>
      <h2 className={`m-0 px-5 py-2.5 font-round text-[17px] font-normal ${tone === 'chart' ? 'bg-chart text-white' : 'border-b-2 border-well text-ink'}`}>{title}</h2>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

/** Always visible during the demo (SPEC §12.3): what this is, the sound switch, and the way out. */
const DEMO_STEPS = ['第一次說，聽聽孩子卡在哪', '看報告：孩子聽到了什麼', '換個說法，再說一次', '前後比一比'];

/**
 * Shown above every demo screen: which step of the guided demo this is, the sound switch, the way out,
 * and (on the report and compare screens) the next step. Live steps move on by themselves.
 */
export function DemoBanner({ step, next, onExit }: { step: number | null; next?: { label: string; onClick: () => void }; onExit: () => void }) {
  const sound = useSyncExternalStore(demoSound.subscribe, demoSound.get);
  return (
    <div className="bg-ink text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-1.5 py-1.5 pr-2 pl-4 lg:px-10">
        <p role="status" className="m-0 flex min-w-0 flex-1 items-center gap-2 text-[13px] font-bold tracking-wide">
          <span className="shrink-0 rounded-full bg-white/15 px-2 leading-6">{step ? `示範 ${step}/${DEMO_STEPS.length}` : '示範'}</span>
          <span className="truncate">{step ? DEMO_STEPS[step - 1] : COPY.demoBanner}</span>
        </p>
        <button
          type="button"
          onClick={() => demoSound.set(!sound)}
          aria-pressed={sound}
          aria-label={sound ? '聲音開' : '聲音關'}
          className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[13px] font-bold whitespace-nowrap text-white/90 hover:bg-white/10"
        >
          <SpeakerIcon on={sound} />
          <span className="hidden min-[440px]:inline">{sound ? '聲音開' : '聲音關'}</span>
        </button>
        <button
          type="button"
          onClick={onExit}
          className="flex min-h-9 cursor-pointer items-center rounded-full px-3 text-[13px] font-bold whitespace-nowrap text-white/90 ring-1 ring-white/40 hover:bg-white/10"
        >
          離開示範
        </button>
        {next && (
          <button
            type="button"
            onClick={next.onClick}
            className="flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-bold whitespace-nowrap text-ink hover:bg-chart-soft sm:w-auto"
          >
            {next.label}
            <ArrowIcon />
          </button>
        )}
      </div>
    </div>
  );
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3 7h2.5L9 4v10l-3.5-3H3z" fill="currentColor" />
      {on ? (
        <path d="M12 6.5a3.5 3.5 0 0 1 0 5M13.8 4.5a6 6 0 0 1 0 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path d="M12 7l4 4M16 7l-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** Top row of every inner screen: the way back on the left, optional context on the right. */
export function TopBar({ onBack, label, children }: { onBack: () => void; label: string; children?: ReactNode }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 pt-3 lg:px-10 lg:pt-6">
      <button type="button" onClick={onBack} className="-ml-2 flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-[15px] font-bold text-chart-ink hover:bg-chart-soft">
        <BackIcon />
        {label}
      </button>
      {children}
    </header>
  );
}

export function MicIcon({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="7" y="2" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4 10a6 6 0 0 0 12 0M10 16v2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function BackIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M11 4L6 9l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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
        el.style.transform = `scaleY(${0.25 + v * 0.75})`;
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
          className={`inline-block h-7 w-1 origin-center scale-y-25 rounded-full transition-transform duration-75 ${active ? 'bg-chart' : 'bg-line-2'}`}
        />
      ))}
    </span>
  );
}
