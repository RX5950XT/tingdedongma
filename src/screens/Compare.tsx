// Retry comparison (SPEC §4.5): counts before → after (no score), what the listener heard both times,
// suggestions you picked up, and the listener's closing line. All computed by program.
import { Panel, TopBar } from '../components/bits';
import { HeardText } from '../components/HeardText';
import { ListenerFace } from '../components/ListenerFace';
import { audienceOf, TOPICS, type Scenario } from '../content/topics';
import { COPY } from '../copy';
import { buildCard, type CardData } from '../lib/card';
import { gotMore, retryLine, wellUsed } from '../lib/compare';
import { heardOf } from '../lib/heard';
import { countMarks, MARK_CLASS, uniqueMarks } from '../lib/marks';
import type { Utterance } from '../lib/utterances';

interface Props {
  scenario: Scenario;
  before: Utterance[];
  after: Utterance[];
  onRetry: () => void;
  onCard: (card: CardData) => void;
  onHome: () => void;
  onBack: () => void;
}

function Change({ label, from, to, tone }: { label: string; from: number; to: number; tone: 'term' | 'soft' }) {
  const ink = tone === 'term' ? 'text-term-ink' : 'text-soft-ink';
  return (
    <p className="m-0 flex flex-col gap-0.5">
      <span className="text-xs text-muted">{label}</span>
      <span className={`font-round text-[34px] leading-tight ${ink}`}>
        {from}
        <span className="mx-2 text-xl text-faint" aria-label="變成">
          →
        </span>
        {to}
      </span>
    </p>
  );
}

function HeardBlock({ label, run, who }: { label: string; run: Utterance[]; who: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-muted">{label}</span>
      {run.length === 0 ? (
        <p className="m-0 text-[15px] text-muted">這次沒有聽到內容。</p>
      ) : (
        <p className="m-0 text-[17px] leading-[1.9] font-bold">
          {run.map((u) => (
            <span key={u.seq}>
              <HeardText parts={heardOf(u.transcript, u.marks).parts} />
            </span>
          ))}
        </p>
      )}
      <span className="sr-only">這是{who}聽到的版本，空格是聽不懂的詞</span>
    </div>
  );
}

export function Compare({ scenario, before, after, onRetry, onCard, onHome, onBack }: Props) {
  const who = audienceOf(scenario).label;
  const title = scenario.topic === 'free' ? scenario.title : TOPICS[scenario.topic].title;
  const a = countMarks(before.flatMap((u) => u.marks));
  const b = countMarks(after.flatMap((u) => u.marks));
  const used = wellUsed(before, after);
  const left = uniqueMarks(after.flatMap((u) => u.marks));
  const card = () => onCard(buildCard({ title, who, runs: [before, after], off: {}, rewrites: {} }));

  const actions = (
    <>
      <button type="button" onClick={onRetry} className="flex h-14 w-full cursor-pointer items-center justify-center rounded-[16px] bg-chart text-lg font-bold text-white hover:bg-chart-ink">
        再說一次
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={card} className="min-h-11 cursor-pointer rounded-[12px] border-2 border-line bg-paper text-[15px] font-bold hover:border-line-2">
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
      <TopBar onBack={onBack} label="回首頁" />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
        <header className="flex flex-col gap-1 px-5 pt-2 lg:px-10 lg:pt-4">
          <span className="text-[13px] font-bold text-chart-ink">
            說給{who}聽・{title}
          </span>
          <h1 className="m-0 font-round text-[28px] leading-snug font-normal lg:text-[40px]">換個說法之後，{who}聽到了什麼？</h1>
        </header>

        <main className="grid flex-1 gap-5 px-5 pt-5 pb-6 lg:grid-cols-2 lg:items-start lg:gap-8 lg:px-10 lg:pt-8">
          <div className="flex flex-col gap-5">
            <Panel title="上一次 → 這一次" tone="chart">
              <div className="grid grid-cols-2 gap-4">
                <Change label="可能聽不懂的詞" from={a.words} to={b.words} tone="term" />
                <Change label="可能讓他不敢問的話" from={a.soft} to={b.soft} tone="soft" />
              </div>
              {gotMore(a, b) && <p className="m-0 mt-3 text-sm leading-relaxed text-ink-2">{COPY.retryNote}</p>}
              <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-leaf-soft px-3 py-2.5">
                <ListenerFace mood={b.soft ? 'nervous' : b.words > a.words ? 'confused' : 'smile'} audience={scenario.audience} size={44} />
                <p className="m-0 text-[16px] leading-snug font-bold text-leaf">{retryLine(scenario.topic, a, b)}</p>
              </div>
            </Panel>

            <Panel title={`${who}聽到的是……`}>
              <div className="flex flex-col gap-4">
                <HeardBlock label="上一次" run={before} who={who} />
                <div className="border-t-2 border-dashed border-chart-mist" />
                <HeardBlock label="這一次" run={after} who={who} />
              </div>
            </Panel>
            <div className="hidden flex-col gap-2 lg:flex">{actions}</div>
          </div>

          <div className="flex flex-col gap-5">
            <Panel title="這次用得好的說法">
              {used.length ? (
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {used.map((u) => (
                    <li key={u} className="rounded-full bg-leaf-soft px-3 py-1.5 text-[15px] font-bold text-leaf">
                      ✓ {u}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 text-[15px] leading-relaxed text-ink-2">這次你換成了自己的說法，聽的人一樣能跟上。</p>
              )}
            </Panel>

            {left.length > 0 && (
              <Panel title="這次還可能卡住的地方">
                <ul className="m-0 flex list-none flex-col divide-y-2 divide-well p-0">
                  {left.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                      <span className={`${MARK_CLASS[m.kind]} text-[16px]`}>{m.text}</span>
                      <span className="text-[15px] text-ink-2">→「{m.alternatives[0]}」</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <p className="m-0 text-center font-round text-[15px] text-muted lg:text-left">{COPY.closing}</p>
          </div>
        </main>

        <div className="sticky bottom-0 z-10 flex flex-col gap-2 border-t-2 border-line bg-ground px-5 pt-3 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden">{actions}</div>
      </div>
    </div>
  );
}
