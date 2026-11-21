// Topic page (SPEC §4.2): topic, cheat sheet, openers, legend, "guess first" slider, start button.
import { useEffect, useState } from 'react';
import { Legend, OpenerHints } from '../components/bits';
import { AUDIENCES, TOPICS, type TopicId } from '../content/topics';
import { loadMic } from '../state/practice';

interface Props {
  topic: TopicId;
  starting: boolean;
  micError: string | null;
  onBack: () => void;
  onStart: (prediction: number | null) => void;
}

export function Prompt({ topic, starting, micError, onBack, onStart }: Props) {
  const t = TOPICS[topic];
  const who = AUDIENCES[t.audience].label;
  const [guess, setGuess] = useState(5);
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    void loadMic();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-5 pt-4 pb-7">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className="flex min-h-11 cursor-pointer items-center gap-1 text-[15px] font-medium text-teal">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path d="M11 4L6 9l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          換情境
        </button>
        <span className="rounded-full bg-teal-soft px-3 py-1.5 text-[13px] font-bold text-teal">聽眾：{who}</span>
      </div>

      <section className="flex flex-col gap-2.5 rounded-[22px] border border-line bg-white p-5">
        <span className="text-[13px] font-bold text-muted">用 30 秒，說給{t.audienceNote}聽</span>
        <h1 className="m-0 text-[23px] leading-[1.45] font-black">{t.title}</h1>
        {t.note && <p className="m-0 rounded-[14px] bg-ground px-3.5 py-2.5 text-sm leading-[1.7] text-ink-2">{t.note}</p>}
        {t.cheatSheet && (
          <div className="flex flex-col gap-1 rounded-[14px] border border-dashed border-line-2 px-3.5 py-2.5">
            <span className="text-xs font-bold text-muted">小抄（忘了可以看，不是考試）</span>
            {t.cheatSheet.map((c) => (
              <span key={c} className="text-sm leading-[1.7]">
                {c}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-[13px] font-bold text-ink-2">不知道怎麼開頭？照這三句走就好</h2>
        <OpenerHints openers={t.openers} variant="list" />
      </section>

      <Legend />

      <section className="flex flex-col gap-2 rounded-[18px] border-2 border-teal bg-white px-4 py-3.5">
        <label htmlFor="guess" className="text-[15px] font-bold">
          開口前先猜：{who}能聽懂幾成？
        </label>
        <input
          id="guess"
          type="range"
          min={0}
          max={10}
          step={1}
          value={guess}
          onChange={(e) => {
            setGuess(Number(e.target.value));
            setMoved(true);
          }}
          className="min-h-7 w-full accent-teal"
        />
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs text-muted">{moved ? '講完後，雷達會告訴你可能卡在哪裡' : '拖一下滑桿，留下你的猜測'}</span>
          <span className="shrink-0 text-sm text-teal-dark">
            你猜 <span className="font-num text-2xl font-bold">{moved ? guess : '?'}</span> 成
          </span>
        </div>
      </section>

      <div className="mt-auto flex flex-col items-center gap-3 pt-4">
        <button
          type="button"
          disabled={starting}
          onClick={() => onStart(moved ? guess : null)}
          aria-label="開始說"
          className="grid size-[92px] cursor-pointer place-items-center rounded-full bg-teal shadow-[0_0_0_10px_#D3E9EC,0_0_0_20px_#E8F3F5] disabled:opacity-60"
        >
          <svg width="36" height="36" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <rect x="7" y="2" width="6" height="11" rx="3" stroke="#fff" strokeWidth="1.6" />
            <path d="M4 10a6 6 0 0 0 12 0M10 16v2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        <span className="mt-2 text-[17px] font-bold">{starting ? '正在準備麥克風……' : '按下開始說'}</span>
        {micError ? (
          <p role="alert" className="m-0 max-w-80 text-center text-sm leading-relaxed text-term-ink">
            {micError}
          </p>
        ) : (
          <p className="m-0 max-w-80 text-center text-[13px] leading-relaxed text-muted">不用急：聽到你的聲音才開始計時，停下來想時計時也會暫停。</p>
        )}
      </div>
    </main>
  );
}
