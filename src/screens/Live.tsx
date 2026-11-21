// Live radar (SPEC §4.3): sentences appear in send order; transcript first, marks fade in a beat later.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { OpenerHints, Waveform } from '../components/bits';
import { ListenerFace, type FaceMood } from '../components/ListenerFace';
import { MarkedText } from '../components/MarkedText';
import { AUDIENCES, TOPICS, type TopicId } from '../content/topics';
import { COPY, reactionFor } from '../copy';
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

function Line({ row, onPick }: { row: Row; onPick: (m: Mark) => void }) {
  const [marked, setMarked] = useState(false);
  const done = row.status === 'done';
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setMarked(true), MARK_DELAY_MS);
    return () => clearTimeout(id);
  }, [done]);

  if (row.status === 'pending') return <p className="m-0 text-lg leading-[1.9] text-line-2">……</p>;
  if (row.status === 'failed') return <p className="m-0 text-sm leading-[1.9] text-faint">{COPY.unheard}</p>;
  const transcript = row.result?.transcript ?? '';
  if (!transcript) return null;
  return (
    <p className="m-0 text-lg leading-[1.9] font-medium">
      <MarkedText text={transcript} marks={row.result!.marks} showMarks={marked} onPick={onPick} />
      {!marked && <span className="ml-1.5 text-xs text-faint">判斷中…</span>}
    </p>
  );
}

function fixLead(m: Mark): string {
  if (m.kind === 'pressure') return `「${m.text}」可能讓聽的人不敢問。可以改說：`;
  if (m.kind === 'maybe_jargon') return `「${m.text}」可能有點難，可以說成：`;
  return `剛剛的「${m.text}」，可以說成：`;
}

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface Props {
  practice: Practice;
  topic: TopicId;
  finishing: boolean;
  onFinish: () => void;
}

export function Live({ practice, topic, finishing, onFinish }: Props) {
  const st: PracticeState = useSyncExternalStore(practice.subscribe, practice.snapshot);
  const t = TOPICS[topic];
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
  const latestMark = picked ?? latest?.marks.at(-1) ?? marks.at(-1) ?? null;
  const counts = {
    words: new Set(marks.filter((m) => m.kind !== 'pressure').map((m) => m.text)).size,
    soft: new Set(marks.filter((m) => m.kind === 'pressure').map((m) => m.text)).size,
  };
  const pct = Math.min(100, (talked / SUGGEST_MS) * 100);

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-3.5 px-5 pt-6 pb-7">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-teal-soft px-3 py-1.5 text-[13px] font-bold text-teal">聽眾：{AUDIENCES[t.audience].label}</span>
          <span className="flex items-center gap-2 text-[13px] text-muted">
            <span className={`size-2 rounded-full ${st.speaking ? 'bg-term' : 'bg-line-2'}`} />
            {st.speaking ? '聆聽中' : '等你說'}
            <span className="font-num text-xl font-bold text-ink">{clock(talked)}</span>
            <span className="font-num">/ 0:30</span>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-1.5 rounded-full bg-teal transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        {talked >= SUGGEST_MS && <p className="m-0 text-center text-sm font-bold text-teal-dark">{COPY.nearlyDone}</p>}
      </div>

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="flex flex-col gap-3.5 lg:col-start-2 lg:row-start-1">
          <div className="flex items-center gap-3.5">
            <ListenerFace mood={mood} audience={t.audience} />
            <div className="flex-1 rounded-[18px_18px_18px_4px] border border-line bg-white px-3.5 py-3 text-[15px] leading-relaxed font-medium">
              {mood === 'thinking' ? COPY.judging : reactionFor(latest?.mood ?? 'neutral', topic, done.length)}
            </div>
          </div>
          <OpenerHints openers={t.openers} variant="chips" />
        </div>

        <section aria-label="字幕" className="flex min-h-[300px] flex-col gap-2.5 rounded-[22px] border border-line bg-white px-[18px] pt-4 pb-[18px] lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <span className="text-xs font-bold text-muted">字幕（停頓後整句出現）</span>
          <div className="flex flex-col gap-1.5" aria-live="polite">
            {st.rows.map((r) => (
              <Line key={r.seq} row={r} onPick={setPicked} />
            ))}
          </div>
          <div className="mt-auto flex items-center gap-2.5 pt-1">
            <Waveform analyser={practice.analyser} active={st.speaking} />
            <span className="text-[13px] text-faint">{st.rows.length ? '停頓一下，整句就會出現' : '開始說吧，停頓後整句會出現在這裡'}</span>
          </div>
        </section>

        <div className="lg:col-start-2 lg:row-start-2">
          <section aria-label="換句話說" className="flex flex-col gap-2.5 rounded-[22px] bg-ink px-[18px] py-4 text-white">
            <div className="flex gap-[18px] text-[13px] text-[#C7D0D9]">
              <span>
                可能聽不懂的詞 <span className="font-num text-2xl font-bold text-term-glow">{counts.words}</span>
              </span>
              <span>
                不敢問／被唸 <span className="font-num text-2xl font-bold text-soft-glow">{counts.soft}</span>
              </span>
            </div>
            <p className="m-0 text-sm leading-relaxed text-[#C7D0D9]">{latestMark ? fixLead(latestMark) : '遇到可能卡住的地方，換個說法會出現在這裡。'}</p>
            {latestMark && <p className="m-0 text-[19px] leading-normal font-bold">{latestMark.alternatives[0]}</p>}
          </section>
        </div>
      </div>

      {st.suspended && (
        <button type="button" onClick={() => void practice.resume()} className="min-h-12 rounded-2xl bg-term px-4 text-base font-bold text-white">
          麥克風暫停了，請再按一次開始
        </button>
      )}

      <button
        type="button"
        disabled={finishing}
        onClick={onFinish}
        className="mt-auto flex h-14 cursor-pointer items-center justify-center gap-2.5 rounded-[18px] border-2 border-ink bg-white text-[17px] font-bold text-ink disabled:opacity-60"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" rx="2" fill="#14202B" />
        </svg>
        {finishing ? '整理最後幾句……' : '說完了，看報告'}
      </button>
    </main>
  );
}
