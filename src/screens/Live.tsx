// Live radar (SPEC §4.3): sentences appear in send order; transcript first, marks fade in a beat later.
// Phone: listener + clock pinned on top, captions in the middle, the rephrase card + finish pinned at the bottom.
// Laptop: a listener rail on the left; captions on the right with each line's notes hanging in its margin.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { OpenerHints, Waveform } from '../components/bits';
import { ListenerFace, type FaceMood } from '../components/ListenerFace';
import { MarkedText } from '../components/MarkedText';
import { AUDIENCES, TOPICS, type Scenario } from '../content/topics';
import { COPY, reactionFor } from '../copy';
import { MARK_CLASS } from '../lib/marks';
import type { Row } from '../audio/segmentQueue';
import type { Mark } from '../shared/api';
import type { Practice, PracticeState } from '../state/practice';

const SUGGEST_MS = 30_000;
const MAX_MS = 90_000;
const MARK_DELAY_MS = 400;

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function MarginNote({ m }: { m: Mark }) {
  return (
    <li className="rise flex flex-col gap-0.5 text-sm leading-snug">
      <span className={`${MARK_CLASS[m.kind]} w-fit`}>{m.text}</span>
      <span className="text-ink-2">
        {m.kind === 'pressure' ? '改說' : '換成'}「{m.alternatives[0]}」
      </span>
    </li>
  );
}

function Line({ row, annotate, onPick }: { row: Row; annotate: string | null; onPick: (m: Mark) => void }) {
  const [marked, setMarked] = useState(false);
  const done = row.status === 'done';
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setMarked(true), MARK_DELAY_MS);
    return () => clearTimeout(id);
  }, [done]);

  if (row.status === 'pending') return <li className="text-xl leading-[2.4] tracking-[0.3em] text-line-2">……</li>;
  if (row.status === 'failed') return <li className="text-sm leading-[2.4] text-faint">{COPY.unheard}</li>;
  const result = row.result!;
  if (!result.transcript) return null;
  return (
    <li className="rise grid gap-x-6 lg:grid-cols-[minmax(0,1fr)_240px]">
      <p data-annot-bounds className={`m-0 text-[19px] leading-[2.5] font-medium lg:text-[22px] ${marked && result.marks.length ? '' : 'lg:col-span-2'}`}>
        <MarkedText text={result.transcript} marks={result.marks} showMarks={marked} annotate={marked ? annotate : null} onPick={onPick} />
        {!marked && <span className="ml-2 align-middle text-xs text-faint">判斷中…</span>}
      </p>
      {marked && result.marks.length > 0 && (
        <ul className="m-0 hidden list-none flex-col gap-2.5 border-l-2 border-dashed border-chart-mist py-2.5 pl-4 lg:flex">
          {result.marks.map((m) => (
            <MarginNote key={m.id} m={m} />
          ))}
        </ul>
      )}
    </li>
  );
}

function fixLead(m: Mark): string {
  if (m.kind === 'pressure') return `「${m.text}」可能讓聽的人不敢問，可以改說：`;
  if (m.kind === 'maybe_jargon') return `「${m.text}」可能有點難，可以說成：`;
  return `剛剛的「${m.text}」，可以說成：`;
}

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface Props {
  practice: Practice;
  scenario: Scenario;
  finishing: boolean;
  onFinish: () => void;
}

export function Live({ practice, scenario, finishing, onFinish }: Props) {
  const st: PracticeState = useSyncExternalStore(practice.subscribe, practice.snapshot);
  const openers = TOPICS[scenario.topic].openers;
  const aud = AUDIENCES[scenario.audience];
  const now = useNow(!finishing);
  const talked = st.speakMs + (st.speakingSince ? now - st.speakingSince : 0);
  const [picked, setPicked] = useState<Mark | null>(null);

  useEffect(() => {
    if (talked >= MAX_MS && !finishing) onFinish();
  }, [talked, finishing, onFinish]);

  useEffect(() => {
    const onVis = () => document.visibilityState === 'visible' && practice.checkSuspended();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [practice]);

  const done = st.rows.filter((r) => r.status === 'done' && r.result?.transcript);
  const marks = done.flatMap((r) => r.result!.marks);
  const latest = done.at(-1)?.result;
  const lastRow = st.rows.at(-1);
  const mood: FaceMood = lastRow?.status === 'pending' ? 'thinking' : (latest?.mood ?? 'neutral');
  const focus = picked ?? latest?.marks.at(-1) ?? marks.at(-1) ?? null;
  const counts = {
    words: new Set(marks.filter((m) => m.kind !== 'pressure').map((m) => m.text)).size,
    soft: new Set(marks.filter((m) => m.kind === 'pressure').map((m) => m.text)).size,
  };
  const pct = Math.min(100, (talked / SUGGEST_MS) * 100);
  const reaction = mood === 'thinking' ? COPY.judging : reactionFor(latest?.mood ?? 'neutral', scenario.topic, done.length);

  const clockBlock = (
    <div className="flex flex-col items-end gap-0.5 lg:items-start">
      <span className="flex items-center gap-1.5 text-xs text-muted">
        <span className={`size-2 rounded-full ${st.speaking ? 'animate-pulse bg-chart' : 'bg-line-2'}`} />
        {st.speaking ? '聆聽中' : '等你說'}
      </span>
      <span className="font-round text-[26px] leading-none text-ink lg:text-[44px]" role="timer" aria-label={`已說 ${clock(talked)}`}>
        {clock(talked)}
        <span className="ml-1 text-sm text-faint lg:text-lg">/ 0:30</span>
      </span>
    </div>
  );

  const progress = (
    <div className="h-2 overflow-hidden rounded-full bg-well" aria-hidden="true">
      <div className="h-2 rounded-full bg-chart transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );

  const fixCard = (
    <section aria-label="換句話說" aria-live="polite" className="flex flex-col gap-1.5 rounded-[18px] bg-chart-night px-4 py-3.5 text-white lg:px-5 lg:py-4">
      <div className="flex gap-4 text-[13px] text-chart-mist">
        <span>
          可能聽不懂的詞 <b className="font-round text-xl font-normal text-term-glow">{counts.words}</b>
        </span>
        <span>
          不敢問／被唸 <b className="font-round text-xl font-normal text-soft-glow">{counts.soft}</b>
        </span>
      </div>
      <p className="m-0 text-sm leading-relaxed text-chart-mist">{focus ? fixLead(focus) : '遇到可能卡住的地方，換個說法會出現在這裡。'}</p>
      {focus && <p className="m-0 font-round text-[20px] leading-snug">{focus.alternatives[0]}</p>}
    </section>
  );

  const finishButton = (
    <button
      type="button"
      disabled={finishing}
      onClick={onFinish}
      className="flex h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-[16px] border-2 border-ink bg-paper text-[17px] font-bold text-ink transition-colors hover:bg-well disabled:cursor-wait disabled:opacity-60"
    >
      <span className="size-3.5 rounded-[3px] bg-ink" aria-hidden="true" />
      {finishing ? '整理最後幾句……' : '說完了，看報告'}
    </button>
  );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-10 lg:px-10 lg:py-8">
      {/* Phone: pinned listener bar. Laptop: left rail. */}
      <aside className="sticky top-0 z-10 flex flex-col gap-2.5 border-b-2 border-line bg-ground px-5 pt-3 pb-3 lg:top-8 lg:self-start lg:border-0 lg:p-0">
        <div className="flex items-center gap-3 lg:flex-col lg:items-stretch lg:gap-4">
          <div className="flex items-center gap-3 lg:rounded-[22px] lg:border-[3px] lg:border-chart lg:bg-paper lg:p-4">
            <span className="lg:hidden">
              <ListenerFace mood={mood} audience={scenario.audience} size={52} />
            </span>
            <span className="hidden lg:block">
              <ListenerFace mood={mood} audience={scenario.audience} size={96} />
            </span>
            <p className="m-0 flex-1 text-[15px] leading-snug font-medium lg:text-base">
              <span className="block text-xs text-muted">{aud.label}心裡想</span>
              {reaction}
            </p>
          </div>
          <span className="shrink-0 lg:hidden">{clockBlock}</span>
        </div>
        <span className="hidden lg:block">{clockBlock}</span>
        {progress}
        {talked >= SUGGEST_MS && <p className="m-0 text-center text-sm font-bold text-chart-ink lg:text-left">{COPY.nearlyDone}</p>}
        <div className="hidden flex-col gap-4 pt-2 lg:flex">
          {fixCard}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-muted">卡住的時候，照這三句走</span>
            <OpenerHints openers={openers} variant="chips" />
          </div>
          {finishButton}
        </div>
      </aside>

      <main className="flex flex-1 flex-col gap-3 px-5 pt-4 pb-4 lg:p-0">
        <div className="flex items-center justify-between">
          <h1 className="m-0 font-round text-[17px] font-normal text-ink-2">字幕</h1>
          <span className="flex items-center gap-2 text-[13px] text-faint">
            <Waveform analyser={practice.analyser} active={st.speaking} />
            停頓一下，整句就會出現
          </span>
        </div>
        <ol className="m-0 flex min-h-[40vh] list-none flex-col gap-1 rounded-[22px] border-2 border-line bg-paper px-5 py-4 lg:min-h-[520px] lg:px-7 lg:py-6" aria-live="polite">
          {st.rows.length === 0 && <li className="text-[17px] leading-[2.4] text-faint">開始說吧，停頓後整句會出現在這裡。</li>}
          {st.rows.map((r) => (
            <Line key={r.seq} row={r} annotate={focus?.id ?? null} onPick={setPicked} />
          ))}
        </ol>
        <div className="lg:hidden">
          <OpenerHints openers={openers} variant="chips" />
        </div>
        {st.suspended && (
          <button type="button" onClick={() => void practice.resume()} className="min-h-12 cursor-pointer rounded-2xl bg-chart px-4 text-base font-bold text-white">
            麥克風暫停了，請再按一次開始
          </button>
        )}
      </main>

      <div className="sticky bottom-0 z-10 flex flex-col gap-2.5 border-t-2 border-line bg-ground px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] lg:hidden">
        {fixCard}
        {finishButton}
      </div>
    </div>
  );
}
