// Simple report (Phase 1 of SPEC §4.4): prediction vs radar, what the listener heard, words, pressure phrases.
// Phone: one column with the retry action pinned at the bottom. Laptop: summary + "heard" left, word lists right.
// Best-sentence praise, TTS and retry comparison arrive in Phase 3 with /api/report.
import { useState } from 'react';
import { Annotated } from '../components/Annotated';
import { HeardText } from '../components/HeardText';
import { AUDIENCES, TOPICS, type Scenario } from '../content/topics';
import { COPY } from '../copy';
import { heardOf } from '../lib/heard';
import { MARK_CLASS } from '../lib/marks';
import type { Mark, SegmentResult } from '../shared/api';

interface Props {
  scenario: Scenario;
  prediction: number | null;
  results: SegmentResult[];
  onRetry: () => void;
  onHome: () => void;
}

function uniqueByText(marks: Mark[]): Mark[] {
  const seen = new Set<string>();
  return marks.filter((m) => !seen.has(m.text) && seen.add(m.text));
}

function WordRow({ m, off, onToggle }: { m: Mark; off: boolean; onToggle: () => void }) {
  return (
    <li className={`flex items-center justify-between gap-3 py-3 ${off ? 'opacity-55' : ''}`}>
      <div data-annot-bounds className="flex min-w-0 flex-col gap-1 pt-4">
        <span className="w-fit text-[17px]">
          {off ? (
            <span className="text-muted line-through">{m.text}</span>
          ) : (
            <Annotated note={m.alternatives[0]} tone="term">
              <span className={MARK_CLASS[m.kind]}>{m.text}</span>
            </Annotated>
          )}
        </span>
        <span className="text-xs text-muted">{off ? '已拿掉，這次不算這個詞' : m.kind === 'jargon' ? '很可能卡住' : '可能卡住'}</span>
      </div>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={off}
        className="min-h-9 shrink-0 cursor-pointer rounded-full border-2 border-line px-3 text-xs font-bold text-ink-2 hover:border-line-2"
      >
        {off ? '復原' : '這不是術語'}
      </button>
    </li>
  );
}

function Panel({ title, children, tone = 'plain' }: { title: React.ReactNode; children: React.ReactNode; tone?: 'plain' | 'chart' }) {
  return (
    <section className={`overflow-hidden rounded-[22px] ${tone === 'chart' ? 'border-[3px] border-chart' : 'border-2 border-line'} bg-paper`}>
      <h2 className={`m-0 px-5 py-2.5 font-round text-[17px] font-normal ${tone === 'chart' ? 'bg-chart text-white' : 'border-b-2 border-well text-ink'}`}>{title}</h2>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export function Report({ scenario, prediction, results, onRetry, onHome }: Props) {
  const who = AUDIENCES[scenario.audience].label;
  const title = scenario.topic === 'free' ? scenario.title : TOPICS[scenario.topic].title;
  const [off, setOff] = useState<Record<string, boolean>>({});
  const spoken = results.filter((r) => r.transcript);
  const all = spoken.flatMap((r) => r.marks);
  const words = uniqueByText(all.filter((m) => m.kind !== 'pressure'));
  const soft = uniqueByText(all.filter((m) => m.kind === 'pressure'));
  const wordCount = words.filter((m) => !off[m.text]).length;
  const heard = spoken.map((r) => ({ ...heardOf(r.transcript, r.marks.filter((m) => !off[m.text])), seq: r.seq })).filter((h) => h.heard !== h.original);
  const allClear = wordCount + soft.length <= 1;
  const toggle = (text: string) => setOff((o) => ({ ...o, [text]: !o[text] }));
  const groups = [
    { label: '你可能沒想到的', list: words.filter((m) => m.unexpected) },
    { label: '常見的專業用語', list: words.filter((m) => !m.unexpected) },
  ].filter((g) => g.list.length);

  const actions = (
    <>
      <button
        type="button"
        onClick={onRetry}
        className="flex h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-[16px] bg-chart text-lg font-bold text-white transition-colors hover:bg-chart-ink"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M4 10a6 6 0 1 0 2-4.5M4 3v3h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        換個說法，再說一次
      </button>
      <button type="button" onClick={onHome} className="min-h-11 w-full cursor-pointer rounded-[12px] text-[15px] font-bold text-chart-ink hover:bg-chart-soft">
        換一題
      </button>
    </>
  );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col">
      <header className="flex flex-col gap-1 px-5 pt-6 lg:px-10 lg:pt-10">
        <span className="text-[13px] font-bold text-chart-ink">說給{who}聽・{title}</span>
        <h1 className="m-0 font-round text-[28px] leading-snug font-normal lg:text-[40px]">{allClear ? COPY.praiseTitle : `${who}的耳朵，聽到了這些`}</h1>
      </header>

      <main className="grid flex-1 gap-5 px-5 pt-5 pb-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start lg:gap-8 lg:px-10 lg:pt-8">
        <div className="flex flex-col gap-5">
          <Panel title={prediction === null ? `${who}的耳朵` : `你的預測 vs ${who}的耳朵`} tone="chart">
            <div className={`grid gap-4 ${prediction === null ? '' : 'grid-cols-[auto_minmax(0,1fr)]'} items-center`}>
              {prediction !== null && (
                <p className="m-0 flex flex-col border-r-2 border-dashed border-chart-mist pr-5">
                  <span className="text-xs text-muted">你猜{who}能聽懂</span>
                  <span className="font-round text-[44px] leading-tight text-chart-ink">
                    {prediction}
                    <span className="ml-1 text-lg">成</span>
                  </span>
                </p>
              )}
              <p className="m-0 flex flex-col gap-1.5 text-[15px] leading-normal">
                <span className="text-xs text-muted">雷達看到</span>
                <span>
                  <b className="font-round text-[26px] font-normal text-term-ink">{wordCount}</b> 個詞可能卡住
                </span>
                <span>
                  <b className="font-round text-[26px] font-normal text-soft-ink">{soft.length}</b> 句可能讓他不敢問
                </span>
              </p>
            </div>
            {prediction !== null && <p className="m-0 mt-4 text-sm leading-[1.7] text-ink-2">{COPY.gapNote}</p>}
          </Panel>

          <Panel title={`${who}聽到的是……`}>
            {heard.length === 0 ? (
              <p className="m-0 text-[15px] leading-[1.7]">{who}聽到的和你說的一樣。</p>
            ) : (
              <ol className="m-0 flex list-none flex-col divide-y-2 divide-well p-0">
                {heard.map((h) => (
                  <li key={h.seq} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                    <span className="text-xs text-muted">你說的</span>
                    <p className="m-0 text-[15px] leading-[1.8] text-ink-2">{h.original}</p>
                    <span className="mt-1 text-xs text-muted">{who}聽到的</span>
                    <p className="m-0 text-[19px] leading-[1.9] font-bold">
                      <HeardText parts={h.parts} />
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <div className="hidden flex-col gap-1 lg:flex">{actions}</div>
        </div>

        <div className="flex flex-col gap-5">
          {words.length > 0 && (
            <Panel title={`${who}可能在這 ${wordCount} 個詞卡住`}>
              <p className="m-0 text-[13px] leading-relaxed text-muted">只看詞，不評人。上面小字是白話說法；覺得不是術語，按一下就拿掉。</p>
              {groups.map((g) => (
                <div key={g.label} className="mt-3 flex flex-col">
                  <h3 className="m-0 text-[13px] font-bold text-term-ink">{g.label}</h3>
                  <ul className="m-0 flex list-none flex-col divide-y-2 divide-well p-0">
                    {g.list.map((m) => (
                      <WordRow key={m.id} m={m} off={!!off[m.text]} onToggle={() => toggle(m.text)} />
                    ))}
                  </ul>
                </div>
              ))}
            </Panel>
          )}

          {soft.length > 0 && (
            <Panel title={`這 ${soft.length} 句，可能讓他不敢問`}>
              <ul className="m-0 flex list-none flex-col divide-y-2 divide-well p-0">
                {soft.map((m) => (
                  <li key={m.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                    <span className="mark-pressure w-fit text-[16px]">「{m.text}」</span>
                    <span className="text-[16px] font-bold">改說：「{m.alternatives[0]}」</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <p className="m-0 text-center font-round text-[15px] text-muted lg:text-left">{COPY.closing}</p>
        </div>
      </main>

      <div className="sticky bottom-0 z-10 flex flex-col gap-1 border-t-2 border-line bg-ground px-5 pt-3 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden">{actions}</div>
    </div>
  );
}
