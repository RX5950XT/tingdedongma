// Home (SPEC §4.1): auto-playing example (hard-coded, no API), then two tabs: preset scenarios / free mode
// (your own topic, and a listener picked from the presets or written yourself).
// Phone: one column, example first. Laptop: promise + large example on the left, choices on the right.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowIcon, Legend, Title, Wordmark } from '../components/bits';
import { Annotated } from '../components/Annotated';
import { ListenerFace } from '../components/ListenerFace';
import {
  AUDIENCES,
  cleanAudience,
  cleanTitle,
  FREE_AUDIENCE_MAX,
  FREE_AUDIENCES,
  FREE_TITLE_MAX,
  FREE_TOPIC_IDEAS,
  presetScenario,
  TOPICS,
  type AudienceId,
  type Scenario,
  type TopicId,
} from '../content/topics';
import { COPY } from '../copy';

type Piece = { t: string; k?: 'mark-pressure' | 'mark-jargon' | 'mark-maybe'; alt?: string };
const EXAMPLE: Piece[] = [
  { t: '三好四給' },
  { t: '其實很簡單', k: 'mark-pressure', alt: '有點難，隨時問我' },
  { t: '，就是' },
  { t: '身口意', k: 'mark-jargon', alt: '做的、說的、想的' },
  { t: '的' },
  { t: '實踐', k: 'mark-maybe', alt: '真的去做' },
  { t: '。' },
];
const MARKED = EXAMPLE.filter((x) => x.k);
const LAST_STEP = MARKED.length + 2;
const REWRITE = '三好就是做好事、說好話、存好心。聽不懂隨時問我喔！'; // SPEC §10.6 rewrite, shortened
const REACTION = ['……', '那……我還可以問嗎？', '身口意是什麼？', '實踐是什麼意思？', '喔～換個說法我就懂了！', '喔～換個說法我就懂了！'];

function Example() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setStep((s) => (s >= LAST_STEP ? 0 : s + 1)), 1500);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <section aria-label="範例：它會這樣幫你" className="overflow-hidden rounded-[22px] border-[3px] border-chart bg-paper">
      <div className="flex items-center justify-between gap-3 bg-chart py-1.5 pr-1.5 pl-4 text-white">
        <span className="font-round text-[15px] tracking-wide whitespace-nowrap">範例：它會這樣幫你</span>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-[13px] whitespace-nowrap text-white/90 hover:bg-white/10"
        >
          <span className={`size-2 rounded-full ${paused ? 'bg-white/40' : 'bg-white'}`} />
          <span>
            <span className="hidden min-[400px]:inline">{paused ? '已暫停，' : '播放中，'}</span>
            {paused ? '按一下播放' : '按一下暫停'}
          </span>
        </button>
      </div>
      <div className="flex items-end gap-4 px-5 pt-3 pb-4 lg:px-7 lg:pt-5 lg:pb-6">
        <p data-annot-bounds className="m-0 min-h-[128px] flex-1 text-[21px] leading-[2.6] font-medium lg:min-h-[150px] lg:text-[28px]">
          {step > MARKED.length ? (
            <span key="rewrite" className="rise block pt-2 leading-[1.8] text-leaf">
              <span className="mr-2 inline-block rounded-full bg-leaf-soft px-2.5 align-middle text-[13px] leading-6 font-bold text-leaf lg:text-sm">換個說法</span>
              {REWRITE}
            </span>
          ) : EXAMPLE.map((x) => {
            const at = x.k ? MARKED.indexOf(x) : -1;
            if (at < 0 || at >= step) return <span key={x.t} className="whitespace-nowrap">{x.t}</span>;
            // Only the newest mark carries its note: neighbouring notes would collide.
            if (at !== step - 1) return <span key={x.t} className={x.k}>{x.t}</span>;
            return (
              <Annotated key={x.t} note={x.alt!} tone={x.k === 'mark-pressure' ? 'pressure' : 'term'}>
                <span className={`${x.k} mark-enter`}>{x.t}</span>
              </Annotated>
            );
          })}
        </p>
      </div>
      <div className="flex items-center gap-3 border-t-2 border-dashed border-chart-mist bg-chart-soft px-5 py-3 lg:px-7">
        <ListenerFace mood={step === 0 ? 'neutral' : step > MARKED.length ? 'smile' : step === 1 ? 'nervous' : 'confused'} audience="child" size={48} />
        <p className="m-0 text-[15px] leading-snug text-ink-2" aria-live="polite">
          <span className="text-muted">孩子心裡想：</span>
          {REACTION[Math.min(step, REACTION.length - 1)]}
        </p>
      </div>
    </section>
  );
}

const FEATURED: { id: Exclude<TopicId, 'free'>; desc: string }[] = [
  { id: 'sanhao', desc: '你正在評三好比賽。最熟的事，反而最難講淺。' },
  { id: 'scam', desc: '又急又氣的時候，關心最容易變成責備。' },
  { id: 'busy_today', desc: '你今天正在評一場 AI 比賽，回家怎麼講？' },
];
const OTHERS: Exclude<TopicId, 'free'>[] = ['my_major', 'student_report', 'describe_picture'];

function Featured({ onPick }: { onPick: (s: Scenario) => void }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
      {FEATURED.map((f, i) => {
        const t = TOPICS[f.id];
        const lead = i === 0;
        return (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => onPick(presetScenario(f.id))}
              className={`group flex w-full cursor-pointer items-start gap-3.5 rounded-[18px] text-left transition-[transform,box-shadow] duration-200 ease-out-expo hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-8px_rgba(15,30,58,0.35)] ${
                lead ? 'bg-chart px-4 py-4 text-white' : 'border-2 border-line bg-paper px-4 py-3.5'
              }`}
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-[12px] font-round text-xl ${lead ? 'bg-white text-chart' : 'bg-chart-soft text-chart-ink'}`}
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={`text-[13px] font-bold ${lead ? 'text-chart-mist' : 'text-chart-ink'}`}>
                  說給{AUDIENCES[t.audience].label}聽{lead && '・推薦先玩這題'}
                </span>
                <span className={`${lead ? 'text-[19px]' : 'text-[17px]'} leading-snug font-black`}>
                  <Title text={t.title} />
                </span>
                <span className={`text-[13px] leading-relaxed ${lead ? 'text-white/85' : 'text-muted'}`}>{f.desc}</span>
              </span>
              <span className={`mt-2.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${lead ? 'text-white' : 'text-chart'}`}>
                <ArrowIcon />
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

type Who = AudienceId | 'own';

function Chip({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="cursor-pointer">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span className="flex min-h-10 items-center rounded-full border-2 border-line bg-paper px-3.5 text-sm font-bold text-ink-2 transition-colors peer-checked:border-chart peer-checked:bg-chart peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-chart">
        {children}
      </span>
    </label>
  );
}

const FIELD =
  'min-h-12 w-full rounded-[14px] border-2 border-line bg-ground px-3.5 text-base text-ink placeholder:text-faint focus:border-chart focus:bg-paper focus:outline-none';

function FreeComposer({ onPick }: { onPick: (s: Scenario) => void }) {
  const [who, setWho] = useState<Who>('child');
  const [own, setOwn] = useState('');
  const [title, setTitle] = useState('');
  const ownRef = useRef<HTMLInputElement>(null);
  const clean = cleanTitle(title);
  const ownClean = cleanAudience(own);
  const ready = !!clean && (who !== 'own' || !!ownClean);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    onPick(who === 'own' ? { topic: 'free', audience: 'custom', audienceText: ownClean, title: clean } : { topic: 'free', audience: who, title: clean });
  };
  const pickOwn = () => {
    setWho('own');
    requestAnimationFrame(() => ownRef.current?.focus());
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 rounded-[20px] border-2 border-line bg-paper px-4 py-4 lg:px-5 lg:py-5">
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[15px] font-bold text-ink">{COPY.freeWho}</legend>
        <div className="flex flex-wrap gap-2">
          {FREE_AUDIENCES.map((id) => (
            <Chip key={id} name="free-audience" checked={who === id} onChange={() => setWho(id)}>
              {AUDIENCES[id].label}
            </Chip>
          ))}
          <Chip name="free-audience" checked={who === 'own'} onChange={pickOwn}>
            ＋ {COPY.freeOwn}
          </Chip>
        </div>
        {who === 'own' ? (
          <input
            ref={ownRef}
            type="text"
            value={own}
            maxLength={FREE_AUDIENCE_MAX}
            onChange={(e) => setOwn(e.target.value)}
            placeholder={COPY.freeOwnHint}
            aria-label="自己寫聽眾"
            enterKeyHint="next"
            className={`${FIELD} mt-1`}
          />
        ) : (
          <span className="text-xs text-muted">{AUDIENCES[who].who}</span>
        )}
      </fieldset>
      <div className="flex flex-col gap-2">
        <label htmlFor="free-title" className="text-[15px] font-bold text-ink">
          {COPY.freeWhat}
        </label>
        <input
          id="free-title"
          type="text"
          value={title}
          maxLength={FREE_TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={COPY.freeHint}
          enterKeyHint="go"
          className={FIELD}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-muted">{COPY.freeIdeas}</span>
          {FREE_TOPIC_IDEAS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTitle(t)}
              className="min-h-9 cursor-pointer rounded-full bg-chart-soft px-3 text-[13px] font-bold text-chart-ink hover:bg-chart-mist"
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <button
        type="submit"
        disabled={!ready}
        className="flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-chart text-base font-bold text-white transition-[opacity,background-color] hover:bg-chart-ink disabled:cursor-not-allowed disabled:bg-ink disabled:opacity-30"
      >
        {COPY.freeGo}
        <ArrowIcon />
      </button>
    </form>
  );
}

function Others({ onPick }: { onPick: (s: Scenario) => void }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {OTHERS.map((id) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => onPick(presetScenario(id))}
            className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[14px] border-2 border-line bg-paper px-3.5 py-2 text-left hover:border-chart-mist"
          >
            <span className="shrink-0 rounded-full bg-chart-soft px-2.5 py-0.5 text-xs font-bold text-chart-ink">{AUDIENCES[TOPICS[id].audience].label}</span>
            <span className="flex-1 text-[15px] font-bold">
              <Title text={TOPICS[id].title} />
            </span>
            <span className="shrink-0 text-chart" aria-hidden="true">
              <ArrowIcon />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The full guided demo (first try → report → retry → compare), right under the example it expands on. */
function DemoEntry({ onDemo }: { onDemo: () => void }) {
  return (
    <button
      type="button"
      onClick={onDemo}
      className="group flex w-full cursor-pointer items-center gap-3.5 rounded-[18px] border-2 border-ink bg-paper px-4 py-3 text-left transition-colors hover:bg-well"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-white" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M5 3.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5z" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[16px] font-black">看一次完整示範</span>
        <span className="text-[13px] text-muted">有聲音、不用麥克風，約一分鐘</span>
      </span>
      <span className="shrink-0 text-ink transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true">
        <ArrowIcon />
      </span>
    </button>
  );
}

type Tab = 'pick' | 'free';
const TABS: { id: Tab; label: string }[] = [
  { id: 'pick', label: '挑一題' },
  { id: 'free', label: '自己出題' },
];

/** Two ways in: a ready-made topic, or your own topic and listener. */
function Chooser({ onPick }: { onPick: (s: Scenario) => void }) {
  const [tab, setTab] = useState<Tab>('pick');
  return (
    <section aria-label="選一個情境" className="flex flex-col gap-4">
      <div role="tablist" aria-label="怎麼開始" className="grid grid-cols-2 gap-1 rounded-[16px] bg-well p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`min-h-11 cursor-pointer rounded-[12px] text-[15px] font-bold transition-colors ${
              tab === t.id ? 'bg-paper text-chart-ink shadow-[0_1px_4px_rgba(15,30,58,0.15)]' : 'text-muted hover:text-ink-2'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-col gap-5">
        {tab === 'pick' ? (
          <>
            <Featured onPick={onPick} />
            <div className="flex flex-col gap-2">
              <h2 className="m-0 text-[13px] font-bold text-muted">其他情境</h2>
              <Others onPick={onPick} />
            </div>
          </>
        ) : (
          <FreeComposer onPick={onPick} />
        )}
      </div>
    </section>
  );
}

export function Home({ onPick, onDemo }: { onPick: (s: Scenario) => void; onDemo: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto w-full max-w-6xl px-5 pt-5 lg:px-10 lg:pt-8">
        <Wordmark />
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-8 px-5 pt-6 pb-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:gap-14 lg:px-10 lg:pt-12">
        <section className="flex flex-col gap-5 lg:sticky lg:top-10 lg:gap-7 lg:self-start">
          <h1 className="m-0 font-round text-[34px] leading-[1.25] font-normal tracking-wide text-balance lg:text-[54px]">
            你的好意，
            <br />
            對方聽得懂嗎？
          </h1>
          <p className="m-0 text-[15px] leading-relaxed text-balance text-ink-2 lg:text-lg">{COPY.tagline}</p>
          <Example />
          <DemoEntry onDemo={onDemo} />
          <div className="hidden lg:block">
            <Legend />
          </div>
        </section>

        <Chooser onPick={onPick} />
      </main>

    </div>
  );
}
