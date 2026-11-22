// Topic page (SPEC §4.2): topic, cheat sheet, openers, legend, "guess first" slider, start.
// Phone: content scrolls, the guess + start sit in a sticky bottom band. Laptop: content left, a sticky start panel right.
import { useEffect, useState } from 'react';
import { healthy } from '../api/client';
import { BackIcon, Legend, MicIcon, OpenerHints, Title } from '../components/bits';
import { Picture } from '../components/Picture';
import { EXPERTS, type ExpertId } from '../data/experts';
import { AUDIENCES, TOPICS, type Scenario } from '../content/topics';
import { COPY } from '../copy';
import { loadMic } from '../state/practice';

interface Props {
  scenario: Scenario;
  starting: boolean;
  micError: string | null;
  onBack: () => void;
  onStart: (prediction: number | null) => void;
  /** Start by reading an expert script aloud (SPEC §4.8-2); the click opens the mic. */
  onExpert: (id: ExpertId, prediction: number | null) => void;
  onDemo: () => void;
}

/** SPEC §4.8-2: pick a field, read its jargon-heavy version aloud, then translate it in your own words. */
function ExpertPicker({ disabled, onPick }: { disabled: boolean; onPick: (id: ExpertId) => void }) {
  return (
    <details className="group rounded-[18px] border-2 border-dashed border-line bg-paper px-4 py-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-bold text-ink-2">
        不知道要講什麼？先唸一段「專家說法」再翻譯
        <span className="text-chart transition-transform group-open:rotate-90" aria-hidden="true">
          ›
        </span>
      </summary>
      <div className="flex flex-col gap-2 pt-1 pb-3">
        <p className="m-0 text-[13px] leading-relaxed text-muted">選一個領域，照著唸一段塞滿術語的話，雷達會標滿；接著再用你自己的話翻給聽的人。</p>
        <div className="flex flex-wrap gap-2">
          {EXPERTS.map((e) => (
            <button
              key={e.id}
              type="button"
              disabled={disabled}
              onClick={() => onPick(e.id)}
              className="min-h-11 cursor-pointer rounded-full border-2 border-chart-mist bg-paper px-4 text-sm font-bold text-chart-ink hover:border-chart hover:bg-chart-soft disabled:cursor-wait disabled:opacity-60"
            >
              {e.label}
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}

function Guess({ id, who, guess, moved, onChange }: { id: string; who: string; guess: number; moved: boolean; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[15px] font-bold">
          開口前先猜：{who}能聽懂幾成？
        </label>
        <span className="shrink-0 text-sm text-chart-ink" aria-hidden="true">
          <span className="font-round text-[28px] leading-none">{moved ? guess : '?'}</span> 成
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={10}
        step={1}
        value={guess}
        aria-valuetext={moved ? `${guess} 成` : '還沒猜'}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-h-8 w-full cursor-pointer"
      />
      <span className="text-xs text-muted">{moved ? '講完後，雷達會告訴你可能卡在哪裡' : '拖一下滑桿，留下你的猜測（不猜也可以開始）'}</span>
    </div>
  );
}

function StartButton({ starting, onClick }: { starting: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={starting}
      onClick={onClick}
      className="flex h-16 w-full cursor-pointer items-center justify-center gap-3 rounded-[18px] bg-chart text-lg font-bold text-white shadow-[0_8px_20px_-10px_rgba(31,79,163,0.8)] transition-[transform,background-color] duration-150 hover:bg-chart-ink active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
    >
      <span className="grid size-10 place-items-center rounded-full bg-white/15">
        <MicIcon size={24} />
      </span>
      {starting ? '正在準備麥克風……' : '按下開始說'}
    </button>
  );
}

export function Prompt({ scenario, starting, micError, onBack, onStart, onExpert, onDemo }: Props) {
  const preset = scenario.topic === 'free' ? null : TOPICS[scenario.topic];
  const openers = TOPICS[scenario.topic].openers;
  const aud = AUDIENCES[scenario.audience];
  const picture = scenario.topic === 'describe_picture';
  const audienceNote = preset && preset.audience === scenario.audience ? preset.audienceNote : aud.who;
  const [guess, setGuess] = useState(5);
  const [moved, setMoved] = useState(false);
  const [down, setDown] = useState(false);
  useEffect(() => {
    void loadMic();
    let live = true;
    void healthy().then((ok) => live && setDown(!ok));
    return () => {
      live = false;
    };
  }, []);

  const start = () => onStart(moved ? guess : null);
  const offer = (micError || down) && (
    <button type="button" onClick={onDemo} className="min-h-12 w-full cursor-pointer rounded-[14px] border-2 border-ink bg-paper text-base font-bold text-ink hover:bg-well">
      {COPY.demoOffer}
    </button>
  );
  const note = micError ? (
    <p role="alert" className="m-0 text-sm leading-relaxed font-bold text-term-ink">
      {micError}
    </p>
  ) : down ? (
    <p role="status" className="m-0 text-sm leading-relaxed font-bold text-chart-ink">
      {COPY.netShaky}
    </p>
  ) : (
    <p className="m-0 text-[13px] leading-relaxed text-muted">聽到你的聲音才開始計時，停下來想的時候計時也會暫停。</p>
  );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col">
      <header className="flex items-center justify-between px-5 pt-3 lg:px-10 lg:pt-7">
        <button type="button" onClick={onBack} className="-ml-2 flex min-h-11 cursor-pointer items-center gap-1 rounded-full px-2 text-[15px] font-bold text-chart-ink hover:bg-chart-soft">
          <BackIcon />
          換情境
        </button>
        <span className="rounded-full bg-chart-soft px-3 py-1.5 text-[13px] font-bold text-chart-ink">聽眾：{aud.label}</span>
      </header>

      <main className="grid flex-1 gap-6 px-5 pt-4 pb-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 lg:px-10 lg:pt-8">
        <div className="flex flex-col gap-6">
          <section className="overflow-hidden rounded-[22px] border-[3px] border-chart bg-paper">
            <p className="m-0 bg-chart px-5 py-2 font-round text-[15px] text-white">說給{audienceNote}聽・約 30 秒</p>
            <div className="flex flex-col gap-3 px-5 pt-4 pb-5 lg:px-7 lg:pt-6 lg:pb-7">
              <h1 className="m-0 font-round text-[26px] leading-[1.4] font-normal lg:text-[36px]">
                <Title text={preset ? preset.title : scenario.title} />
              </h1>
              {preset?.note && <p className="m-0 text-[15px] leading-[1.75] text-ink-2">{preset.note}</p>}
              {!preset && <p className="m-0 text-[15px] leading-[1.75] text-ink-2">自由模式：題目是你自己出的，聽眾是{aud.who}。</p>}
              {picture && (
                <figure className="m-0 overflow-hidden rounded-[14px] border-2 border-chart-mist">
                  <Picture />
                  <figcaption className="bg-chart-soft px-3 py-2 text-[13px] text-chart-ink">看著這張圖，說給看不見的朋友聽。說出在哪裡、什麼顏色，比「這邊、那個」好懂。</figcaption>
                </figure>
              )}
              {preset?.cheatSheet && (
                <div className="flex flex-col gap-1 rounded-[14px] bg-chart-soft px-4 py-3">
                  <span className="text-xs font-bold text-chart-ink">小抄（忘了可以看，不是考試）</span>
                  {preset.cheatSheet.map((c) => (
                    <span key={c} className="text-[15px] leading-[1.75]">
                      <Title text={c} />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="m-0 font-round text-[17px] font-normal text-ink-2">不知道怎麼開頭？照這三句走就好</h2>
            <OpenerHints openers={openers} variant="list" />
          </section>

          {!picture && (
            <section className="flex flex-col gap-2">
              <h2 className="m-0 text-[13px] font-bold text-muted">講完後你會看到這三種標記</h2>
              <Legend />
            </section>
          )}

          {!picture && <ExpertPicker disabled={starting} onPick={(id) => onExpert(id, moved ? guess : null)} />}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-8 flex flex-col gap-5 rounded-[22px] border-2 border-line bg-paper p-6">
            <Guess id="guess-wide" who={aud.label} guess={guess} moved={moved} onChange={(v) => (setGuess(v), setMoved(true))} />
            <StartButton starting={starting} onClick={start} />
            {note}
            {offer}
          </div>
        </aside>
      </main>

      <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t-2 border-line bg-ground px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] lg:hidden">
        <Guess id="guess-phone" who={aud.label} guess={guess} moved={moved} onChange={(v) => (setGuess(v), setMoved(true))} />
        <StartButton starting={starting} onClick={start} />
        {note}
        {offer}
      </div>
    </div>
  );
}
