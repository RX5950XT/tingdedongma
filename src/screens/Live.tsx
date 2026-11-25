// Live radar (SPEC §4.3): sentences appear in send order; transcript first, marks fade in a beat later.
// Phone: listener + clock pinned on top, captions in the middle, the rephrase card + finish pinned at the bottom.
// Laptop: a listener rail on the left; captions on the right with each line's notes hanging in its margin.
// Also here: silence rescue (§4.8-3), the expert script to read (§4.8-2), last try's suggestions (§4.5), mode 2 picture.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { postFollowup } from '../api/client';
import { OpenerHints, TopBar, Waveform } from '../components/bits';
import { ListenerFace, type FaceMood } from '../components/ListenerFace';
import { MarkedText } from '../components/MarkedText';
import { Picture } from '../components/Picture';
import { rescueQuestion } from '../data/experts';
import { audienceOf, freeFields, TOPICS, type Scenario } from '../content/topics';
import { COPY, reactionFor } from '../copy';
import { countMarks, MARK_CLASS } from '../lib/marks';
import { groupRows, joinPieces } from '../lib/utterances';
import type { Row } from '../audio/segmentQueue';
import type { Mark } from '../shared/api';
import type { PracticeLike, PracticeState } from '../state/practice';

const SUGGEST_MS = 30_000;
const MAX_MS = 90_000;
const MARK_DELAY_MS = 400;
const RESCUE_AFTER_MS = 4_000;
const RESCUE_MAX = 3;
const RESCUE_WAIT_MS = 2_000;

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** Seqs whose marks are visible: each done row's marks appear MARK_DELAY_MS after its transcript. */
function useMarked(doneSeqs: number[]): Set<number> {
  const [marked, setMarked] = useState<Set<number>>(() => new Set());
  const key = doneSeqs.join(',');
  useEffect(() => {
    const ids = doneSeqs.filter((s) => !marked.has(s)).map((s) => setTimeout(() => setMarked((m) => new Set(m).add(s)), MARK_DELAY_MS));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the seq list
  }, [key]);
  return marked;
}

function MarginNote({ m }: { m: Mark }) {
  return (
    <li className="rise flex flex-col gap-1.5 text-sm leading-snug">
      <span className={`${MARK_CLASS[m.kind]} w-fit`}>{m.text}</span>
      <span className="text-ink-2">
        {m.kind === 'pressure' ? '改說' : '換成'}「{m.alternatives[0]}」
      </span>
    </li>
  );
}

/** One caption line = one utterance. Pieces that are back are joined into one sentence (SPEC §5.1), so a word
 *  cut across two pieces is marked across the joint; pieces still on their way trail behind. */
function Line({ rows, annotate, onPick }: { rows: Row[]; annotate: string | null; onPick: (m: Mark) => void }) {
  const marked = useMarked(rows.filter((r) => r.status === 'done').map((r) => r.seq));
  const pieces = rows.filter((r) => r.status !== 'done' || r.result?.transcript);
  if (!pieces.length) return null;
  if (pieces.every((r) => r.status === 'failed')) return <li className="text-sm leading-[2.4] text-faint">{COPY.unheard}</li>;
  const headN = pieces.findIndex((r) => r.status !== 'done');
  const head = headN < 0 ? pieces : pieces.slice(0, headN);
  const tail = headN < 0 ? [] : pieces.slice(headN);
  const joined = head.length
    ? joinPieces(head.map((r) => ({ seq: r.seq, transcript: r.result!.transcript, marks: marked.has(r.seq) ? r.result!.marks : [] })), tail.length > 0)
    : null;
  const notes = joined?.marks ?? [];
  const judging = head.some((r) => !marked.has(r.seq));
  return (
    <li className="rise grid gap-x-6 lg:grid-cols-[minmax(0,1fr)_240px]">
      <p data-annot-bounds className={`m-0 text-[19px] leading-[2.5] font-medium lg:text-[22px] ${notes.length ? '' : 'lg:col-span-2'}`}>
        {joined && <MarkedText text={joined.transcript} marks={joined.marks} showMarks={notes.length > 0} annotate={annotate} onPick={onPick} />}
        {tail.map((r) =>
          r.status === 'pending' ? (
            <span key={r.seq} className="tracking-[0.3em] text-line-2">
              ……
            </span>
          ) : r.status === 'failed' ? (
            <span key={r.seq} className="text-sm text-faint">
              （這段沒聽清楚）
            </span>
          ) : (
            <span key={r.seq}>{r.result!.transcript}</span>
          ),
        )}
        {judging && <span className="ml-2 align-middle text-xs text-faint">判斷中…</span>}
      </p>
      {notes.length > 0 && (
        <ul className="m-0 hidden list-none flex-col gap-2.5 border-l-2 border-dashed border-chart-mist py-2.5 pl-4 lg:flex">
          {notes.map((m) => (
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

/** Silence rescue: after speech has started, ~4 s of quiet → the listener asks a question (max 3 per practice). */
function useRescue(st: PracticeState, now: number, scenario: Scenario, recent: string[], enabled: boolean): { question: string | null; count: number } {
  const [question, setQuestion] = useState<string | null>(null);
  const done = useRef({ count: 0, forEnd: 0 });
  const end = st.lastSpeechEndAt;
  const due = enabled && !st.speaking && end !== null && now - end >= RESCUE_AFTER_MS && done.current.forEnd !== end && done.current.count < RESCUE_MAX;

  useEffect(() => {
    if (st.speaking) setQuestion(null);
  }, [st.speaking]);

  useEffect(() => {
    if (!due || end === null) return;
    const n = done.current.count;
    done.current = { count: n + 1, forEnd: end };
    const fallback = rescueQuestion(scenario.topic, n);
    postFollowup({ topic: scenario.topic, audience: scenario.audience, recentTranscript: recent.slice(-2), ...freeFields(scenario) }, RESCUE_WAIT_MS)
      .catch(() => fallback)
      .then((q) => setQuestion(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per silence
  }, [due]);

  return { question, count: done.current.count };
}

interface Props {
  practice: PracticeLike;
  scenario: Scenario;
  finishing: boolean;
  onBack: () => void;
  onFinish: () => void;
  onDemo: () => void;
  /** Suggestions from the previous try, shown as a reminder (SPEC §4.5). */
  hints?: string[];
  /** Expert text to read aloud first (SPEC §4.8-2). */
  script?: string;
}

export function Live({ practice, scenario, finishing, onBack, onFinish, onDemo, hints = [], script }: Props) {
  const st: PracticeState = useSyncExternalStore(practice.subscribe, practice.snapshot);
  const openers = TOPICS[scenario.topic].openers;
  const aud = audienceOf(scenario);
  const picture = scenario.topic === 'describe_picture';
  const now = useNow(!finishing);
  // `now` ticks every 250 ms, so right after speech starts it can be older than speakingSince.
  const talked = st.speakMs + (st.speakingSince ? Math.max(0, now - st.speakingSince) : 0);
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
  const rescue = useRescue(st, now, scenario, done.map((r) => r.result!.transcript), !practice.demo && !script && !finishing);
  const mood: FaceMood = lastRow?.status === 'pending' ? 'thinking' : rescue.question ? 'neutral' : (latest?.mood ?? 'neutral');
  const focus = picked ?? latest?.marks.at(-1) ?? marks.at(-1) ?? null;
  const counts = countMarks(marks);
  const pct = Math.min(100, (talked / SUGGEST_MS) * 100);
  const reaction = mood === 'thinking' ? COPY.judging : (rescue.question ?? reactionFor(latest?.mood ?? 'neutral', scenario.topic, done.length));
  const failedRun = st.rows.slice(-3);
  const stuck = !practice.demo && failedRun.length === 3 && failedRun.every((r) => r.status === 'failed');
  const quota = st.rows.some((r) => r.status === 'failed' && r.error === 429);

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
          {picture ? '指示詞' : '可能聽不懂的詞'} <b className="font-round text-xl font-normal text-term-glow">{counts.words}</b>
        </span>
        {!picture && (
          <span>
            不敢問／被唸 <b className="font-round text-xl font-normal text-soft-glow">{counts.soft}</b>
          </span>
        )}
      </div>
      <p className="m-0 text-sm leading-relaxed text-chart-mist">
        {focus ? (picture ? `「${focus.text}」看不見的人跟不上，可以：` : fixLead(focus)) : '遇到可能卡住的地方，換個說法會出現在這裡。'}
      </p>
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

  const highlight = rescue.question ? Math.min(rescue.count, openers.length - 1) : -1;

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar onBack={onBack} label="返回">
        <span className="min-w-0 truncate rounded-full bg-chart-soft px-3 py-1.5 text-[13px] font-bold text-chart-ink">說給{aud.label}聽</span>
      </TopBar>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-10 lg:px-10 lg:pt-4 lg:pb-8">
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
              <p className={`m-0 flex-1 text-[15px] leading-snug font-medium lg:text-base ${rescue.question ? 'rise rounded-[14px] bg-chart-soft px-3 py-2 text-chart-ink' : ''}`} aria-live="polite">
                <span className="block text-xs text-muted">{rescue.question ? `${aud.label}問你` : `${aud.label}心裡想`}</span>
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
              <OpenerHints openers={openers} variant="chips" highlight={highlight} />
            </div>
            {finishButton}
          </div>
        </aside>

        <main className="flex flex-1 flex-col gap-3 px-5 pt-4 pb-4 lg:p-0">
          {picture && (
            <figure className="m-0 overflow-hidden rounded-[22px] border-[3px] border-chart bg-paper">
              <Picture />
              <figcaption className="px-4 py-2 text-[13px] text-muted">把這張圖說給{aud.who}聽：在哪裡、什麼顏色、在做什麼。</figcaption>
            </figure>
          )}
          {script && (
            <section className="flex flex-col gap-1.5 rounded-[18px] border-2 border-dashed border-chart-mist bg-paper px-4 py-3">
              <span className="text-xs font-bold text-chart-ink">照著唸這段「專家說法」，看雷達會標出什麼</span>
              <p className="m-0 text-[17px] leading-[1.8] font-bold">{script}</p>
            </section>
          )}
          {hints.length > 0 && (
            <section className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-muted">上一次的換句話說，可以用用看</span>
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {hints.map((h) => (
                  <li key={h} className="rounded-full bg-leaf-soft px-3 py-1 text-[13px] font-bold text-leaf">
                    {h}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex items-center justify-between">
            <h1 className="m-0 font-round text-[17px] font-normal text-ink-2">字幕</h1>
            <span className="flex items-center gap-2 text-[13px] text-faint">
              <Waveform analyser={practice.analyser} active={st.speaking} />
              停頓一下，整句就會出現
            </span>
          </div>
          <ol className="m-0 flex min-h-[40vh] list-none flex-col gap-1 rounded-[22px] border-2 border-line bg-paper px-5 py-4 lg:min-h-[520px] lg:px-7 lg:py-6" aria-live="polite">
            {st.rows.length === 0 && <li className="text-[17px] leading-[2.4] text-faint">開始說吧，停頓後整句會出現在這裡。</li>}
            {groupRows(st.rows).map((g) => (
              <Line key={g[0].seq} rows={g} annotate={focus?.id ?? null} onPick={setPicked} />
            ))}
          </ol>
          {(stuck || quota) && (
            <div role="alert" className="flex flex-col gap-2 rounded-[18px] border-2 border-ink bg-paper px-4 py-3">
              <p className="m-0 text-[15px] leading-relaxed font-bold">{quota ? COPY.tooBusy : COPY.manyFailed}</p>
              <button type="button" onClick={onDemo} className="min-h-11 cursor-pointer rounded-[14px] bg-ink px-4 text-[15px] font-bold text-white">
                {COPY.demoOffer}
              </button>
            </div>
          )}
          <div className="lg:hidden">
            <OpenerHints openers={openers} variant="chips" highlight={highlight} />
          </div>
          {st.suspended && (
            <button type="button" onClick={() => void practice.resume()} className="min-h-12 cursor-pointer rounded-2xl bg-chart px-4 text-base font-bold text-white">
              麥克風暫停了，請再按一次開始
            </button>
          )}
        </main>
      </div>

      <div className="sticky bottom-0 z-10 flex flex-col gap-2.5 border-t-2 border-line bg-ground px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] lg:hidden">
        {fixCard}
        {finishButton}
      </div>
    </div>
  );
}
