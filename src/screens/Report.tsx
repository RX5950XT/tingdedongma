// Report (SPEC §4.4, order fixed): 1 prediction vs the listener's ears · 2 the clearest sentence · 3 what they heard
// (+ read aloud) · 4 words, "you might not expect" first · 5 phrases that may stop them asking · 6 actions.
// Phone: one column, retry pinned at the bottom. Laptop: 1–3 left, 4–5 right.
import { useEffect, useState } from 'react';
import { postReport } from '../api/client';
import { Annotated } from '../components/Annotated';
import { Panel } from '../components/bits';
import { HeardText } from '../components/HeardText';
import { ListenButton } from '../components/ListenButton';
import { ListenerFace } from '../components/ListenerFace';
import type { DemoFixture } from '../data/demoFixtures';
import { AUDIENCES, TOPICS, type AudienceId, type Scenario } from '../content/topics';
import { COPY } from '../copy';
import { buildCard, type CardData } from '../lib/card';
import { heardOf } from '../lib/heard';
import { countMarks, MARK_CLASS, uniqueMarks } from '../lib/marks';
import { speechText } from '../lib/speech';
import { sentencesOf, type Utterance } from '../lib/utterances';
import type { Mark, ReportResponse } from '../shared/api';
import { DemoBanner } from '../components/bits';

interface Props {
  scenario: Scenario;
  prediction: number | null;
  run: Utterance[];
  demo: DemoFixture | null;
  /** The first try was the expert script: the retry is "now say it in your own words". */
  expert: boolean;
  onRetry: () => void;
  onCard: (card: CardData) => void;
  onPick: (s: Scenario) => void;
  onHome: () => void;
}

const pending = new WeakMap<Utterance[], Promise<ReportResponse>>();
const sentencesOfRun = (run: Utterance[]) => run.flatMap((u) => sentencesOf(u.transcript)).slice(0, 40);

/** Fetch once per run (StrictMode mounts twice); demo runs use their fixture and never call the API. */
function useReport(scenario: Scenario, run: Utterance[], demo: DemoFixture | null): ReportResponse | null | 'failed' {
  const [report, setReport] = useState<ReportResponse | null | 'failed'>(demo?.report ?? null);
  useEffect(() => {
    if (demo || !run.length) return;
    let p = pending.get(run);
    if (!p) {
      const marks = run.flatMap((u) => u.marks);
      p = postReport({
        topic: scenario.topic,
        audience: scenario.audience,
        ...(scenario.topic === 'free' ? { title: scenario.title } : {}),
        sentences: sentencesOfRun(run),
        words: uniqueMarks(marks.filter((m) => m.kind !== 'pressure')).map((m) => m.text),
        pressure: uniqueMarks(marks.filter((m) => m.kind === 'pressure')).map((m) => ({ id: m.id, text: m.text, alternatives: m.alternatives })),
      });
      pending.set(run, p);
    }
    let live = true;
    p.then((r) => live && setReport(r)).catch(() => live && setReport('failed'));
    return () => {
      live = false;
    };
  }, [scenario, run, demo]);
  return report;
}

function listenerLine(scenario: Scenario, words: number, soft: number, demo: DemoFixture | null): string {
  if (demo) return demo.listenerLine;
  if (soft > 0 && scenario.topic === 'scam') return '又被唸了……下次收到這種訊息，還是別跟他說好了。';
  if (soft > 0) return '那……我還可以問嗎？';
  if (words > 0) return '我好像沒聽懂……';
  return '喔～我懂了！';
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

/** "Challenge a harder listener" when the run was already clear (SPEC §4.4 all-clear). */
function Challenge({ scenario, onPick }: { scenario: Scenario; onPick: (s: Scenario) => void }) {
  const harder = (['child6', 'foreign_student'] as AudienceId[]).filter((a) => a !== scenario.audience);
  return (
    <Panel title="挑戰更難的聽眾？">
      <div className="flex flex-col gap-2">
        {scenario.topic !== 'describe_picture' &&
          harder.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => onPick({ ...scenario, audience: a })}
              className="min-h-12 cursor-pointer rounded-[14px] border-2 border-chart bg-paper px-4 text-left text-[15px] font-bold text-chart-ink hover:bg-chart-soft"
            >
              同一題，說給{AUDIENCES[a].who}聽
            </button>
          ))}
        {scenario.topic !== 'scam' && (
          <button
            type="button"
            onClick={() => onPick({ topic: 'scam', audience: 'parent', title: TOPICS.scam.title })}
            className="min-h-12 cursor-pointer rounded-[14px] border-2 border-line bg-paper px-4 text-left text-[15px] font-bold hover:border-line-2"
          >
            換一題：提醒爸媽別信投資群組
          </button>
        )}
      </div>
    </Panel>
  );
}

export function Report({ scenario, prediction, run, demo, expert, onRetry, onCard, onPick, onHome }: Props) {
  const who = AUDIENCES[scenario.audience].label;
  const title = scenario.topic === 'free' ? scenario.title : TOPICS[scenario.topic].title;
  const [off, setOff] = useState<Record<string, boolean>>({});
  const report = useReport(scenario, run, demo);
  const all = run.flatMap((u) => u.marks);
  const words = uniqueMarks(all.filter((m) => m.kind !== 'pressure'));
  const soft = uniqueMarks(all.filter((m) => m.kind === 'pressure'));
  const { words: wordCount } = countMarks(all, off);
  const heard = run.map((u) => ({ ...heardOf(u.transcript, u.marks.filter((m) => !off[m.text])), seq: u.seq })).filter((h) => h.heard !== h.original);
  const allClear = wordCount + soft.length <= 1;
  const toggle = (text: string) => setOff((o) => ({ ...o, [text]: !o[text] }));
  const groups = [
    { label: '你可能沒想到的', list: words.filter((m) => m.unexpected) },
    { label: '常見的專業用語', list: words.filter((m) => !m.unexpected) },
  ].filter((g) => g.list.length);
  const ready = report && report !== 'failed' ? report : null;
  const sentences = sentencesOfRun(run);
  const best = ready ? sentences[ready.bestSentenceIndex] : report === 'failed' ? sentences[0] : undefined;
  const notes = new Map((ready?.pressureNotes ?? []).map((n) => [n.markId, n]));
  const rewrites = Object.fromEntries(soft.map((m) => [m.id, notes.get(m.id)?.rewrite ?? m.alternatives[0] ?? '']));
  const card = () => onCard(buildCard({ title, who, runs: [run], off, rewrites }));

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
        {expert ? `現在用你自己的話，翻給${who}聽` : '換個說法，再說一次'}
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={card} className="min-h-11 cursor-pointer rounded-[12px] border-2 border-line bg-paper text-[15px] font-bold text-ink hover:border-line-2">
          做成白話詞卡
        </button>
        <button type="button" onClick={onHome} className="min-h-11 cursor-pointer rounded-[12px] text-[15px] font-bold text-chart-ink hover:bg-chart-soft">
          換一題
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      {demo && <DemoBanner />}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
        <header className="flex flex-col gap-1 px-5 pt-6 lg:px-10 lg:pt-10">
          <span className="text-[13px] font-bold text-chart-ink">
            說給{who}聽・{title}
          </span>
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
              <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-chart-soft px-3 py-2.5">
                <ListenerFace mood={soft.length ? 'nervous' : wordCount ? 'confused' : 'smile'} audience={scenario.audience} size={44} />
                <p className="m-0 text-[15px] leading-snug text-ink-2">
                  <span className="text-muted">{who}心裡想：</span>
                  {listenerLine(scenario, wordCount, soft.length, demo)}
                </p>
              </div>
            </Panel>

            <Panel title="你講得最清楚的一句">
              {best ? (
                <div className="rise flex flex-col gap-2.5">
                  <p className="m-0 border-l-4 border-leaf pl-3 text-[18px] leading-[1.75] font-bold">「{best}」</p>
                  <p className="m-0 text-[15px] leading-[1.75] text-ink-2">{ready?.praise ?? COPY.praiseFallback}</p>
                </div>
              ) : (
                <p className="m-0 animate-pulse text-[15px] text-muted">{COPY.judging}</p>
              )}
            </Panel>

            <Panel title={`${who}聽到的是……`}>
              {heard.length === 0 ? (
                <p className="m-0 text-[15px] leading-[1.7]">{who}聽到的和你說的一樣。</p>
              ) : (
                <div className="flex flex-col gap-3">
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
                  {!demo && <ListenButton text={speechText(heard.map((h) => h.ttsText))} who={who} />}
                </div>
              )}
            </Panel>

            <div className="hidden flex-col gap-2 lg:flex">{actions}</div>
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
                      <span className="text-sm leading-relaxed text-muted">{report === null ? COPY.judging : (notes.get(m.id)?.why ?? COPY.whyFallback)}</span>
                      <span className="text-[16px] font-bold">改說：「{rewrites[m.id]}」</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            {allClear && <Challenge scenario={scenario} onPick={onPick} />}

            <p className="m-0 text-center font-round text-[15px] text-muted lg:text-left">{ready?.closing ?? COPY.closing}</p>
            {ready?.closing && <p className="m-0 -mt-3 text-center font-round text-[13px] text-faint lg:text-left">{COPY.closing}</p>}
          </div>
        </main>

        <div className="sticky bottom-0 z-10 flex flex-col gap-2 border-t-2 border-line bg-ground px-5 pt-3 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden">{actions}</div>
      </div>
    </div>
  );
}
