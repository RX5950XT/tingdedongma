// Home (SPEC §4.1): auto-playing example (hard-coded, no API) + topic cards. One tap on a card opens it.
import { useEffect, useState } from 'react';
import { BrandMark } from '../components/bits';
import { ListenerFace } from '../components/ListenerFace';
import { AUDIENCES, TOPICS, type TopicId } from '../content/topics';
import { COPY } from '../copy';

const EXAMPLE = [
  { t: '三好四給' },
  { t: '其實很簡單', k: 'mark-pressure', fix: '「其實很簡單」可能讓孩子不敢問 → 改說「這個有點難，聽不懂隨時問我」' },
  { t: '，就是' },
  { t: '身口意', k: 'mark-jargon', fix: '身口意 → 做的事、說的話、心裡想的' },
  { t: '的' },
  { t: '實踐', k: 'mark-maybe', fix: '實踐 → 真的去做' },
  { t: '。' },
] as const;

const FEATURED: { id: TopicId; who: string; desc: string }[] = [
  { id: 'sanhao', who: '孩子', desc: '你正在評三好比賽。最熟的事，反而最難講淺。' },
  { id: 'scam', who: '爸媽', desc: '又急又氣的時候，關心最容易變成責備。' },
  { id: 'busy_today', who: '家人', desc: '你今天正在評一場 AI 比賽，回家怎麼講？' },
];
const OTHERS: { id: TopicId; who: string }[] = [
  { id: 'my_major', who: '國中生' },
  { id: 'student_report', who: '大一學生' },
];

function Example() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setStep((s) => (s >= 5 ? 0 : s + 1)), 1300);
    return () => clearInterval(id);
  }, [paused]);

  const marked = EXAMPLE.filter((x) => 'k' in x);
  const caption = step > 0 ? marked[Math.min(step, marked.length) - 1].fix : '聽你說話，同時站在聽的人那邊想……';
  const tokens = EXAMPLE.map((x) => {
    if (!('k' in x)) return <span key={x.t}>{x.t}</span>;
    const on = marked.indexOf(x) < step;
    return (
      <span key={x.t} className={on ? `${x.k} mark-enter` : ''}>
        {x.t}
      </span>
    );
  });

  return (
    <section aria-label="範例：它會這樣幫你" className="flex flex-col gap-2 rounded-[20px] bg-ink px-4 py-3.5 text-white">
      <div className="flex items-center justify-between text-xs text-[#C7D0D9]">
        <span className="font-bold tracking-wide">範例：它會這樣幫你</span>
        <button type="button" onClick={() => setPaused((p) => !p)} className="flex min-h-8 items-center gap-1.5 rounded-full px-2">
          <span className={`size-[7px] rounded-full ${paused ? 'bg-[#7B8794]' : 'bg-term-glow'}`} />
          {paused ? '已暫停，按一下播放' : '自動播放中，按一下暫停'}
        </button>
      </div>
      <div className="flex items-center gap-3">
        <p className="m-0 flex-1 text-lg leading-[1.9] font-medium [&_.mark-jargon]:bg-term-ink [&_.mark-jargon]:text-white [&_.mark-maybe]:text-term-glow [&_.mark-pressure]:text-[#DDD6FE]">
          {tokens}
        </p>
        <div className="rounded-full bg-white/10 p-1">
          <ListenerFace mood={step === 0 ? 'neutral' : step >= 4 ? 'smile' : 'confused'} audience="child" size={56} />
        </div>
      </div>
      <p className="m-0 min-h-[22px] text-sm leading-relaxed text-[#E3E8EC]" aria-live="polite">
        {caption}
      </p>
    </section>
  );
}

export function Home({ onPick }: { onPick: (topic: TopicId) => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-5 pt-6 pb-6">
      <header className="flex items-center gap-3">
        <BrandMark />
        <div className="flex flex-col">
          <span className="text-[21px] font-black tracking-wide">{COPY.title}</span>
          <span className="text-[13px] font-medium text-muted">{COPY.subtitle}</span>
        </div>
      </header>

      <h1 className="m-0 text-[26px] leading-[1.38] font-black">
        你的好意，
        <br />
        對方聽得懂嗎？
      </h1>
      <p className="m-0 text-[15px] leading-relaxed text-ink-2">{COPY.tagline}</p>

      <Example />

      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-sm font-bold text-ink-2">現在就能用，不用準備</h2>
        {FEATURED.map((f, i) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onPick(f.id)}
            className={`flex w-full cursor-pointer flex-col items-start gap-1.5 rounded-2xl border-2 text-left ${
              i === 0 ? 'border-teal bg-teal-soft px-4 py-4' : 'border-line bg-white px-3.5 py-3'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="rounded-full bg-teal px-2.5 py-0.5 text-xs font-bold text-white">說給{f.who}聽</span>
              {i === 0 && <span className="text-xs font-bold text-teal-dark">推薦先玩這題</span>}
            </span>
            <span className={`${i === 0 ? 'text-lg' : 'text-base'} leading-snug font-black`}>{TOPICS[f.id].title}</span>
            <span className="text-[13px] leading-relaxed text-ink-2">{f.desc}</span>
          </button>
        ))}
      </section>

      <details className="group rounded-2xl">
        <summary className="flex min-h-11 cursor-pointer items-center text-[13px] font-bold text-muted">其他情境</summary>
        <div className="mt-1 flex flex-col gap-1.5">
          {OTHERS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onPick(o.id)}
              className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[14px] border-2 border-line bg-white px-3 py-2 text-left"
            >
              <span className="shrink-0 rounded-full bg-teal-mist px-2 py-0.5 text-xs font-bold text-teal-dark">{o.who}</span>
              <span className="text-[15px] font-bold">{TOPICS[o.id].title}</span>
            </button>
          ))}
        </div>
      </details>

      <footer className="mt-auto flex flex-col gap-1 pt-4 text-center text-xs leading-relaxed text-ink-2">
        <span>{COPY.tips}</span>
        <span>{COPY.privacy}</span>
        <span className="text-faint">聽眾：{AUDIENCES.child.label}、{AUDIENCES.parent.label}、{AUDIENCES.family.label}都可以練</span>
      </footer>
    </main>
  );
}
