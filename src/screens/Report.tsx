// Simple report (Phase 1 of SPEC §4.4): prediction vs radar, what the listener heard, words, pressure phrases.
// Best-sentence praise, TTS and retry comparison arrive in Phase 3 with /api/report.
import { useState } from 'react';
import { MARK_CLASS } from '../lib/marks';
import { AUDIENCES, TOPICS, type TopicId } from '../content/topics';
import { COPY } from '../copy';
import { heardOf } from '../lib/heard';
import type { Mark, SegmentResult } from '../shared/api';

interface Props {
  topic: TopicId;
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
    <li
      className={`flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5 ${
        off ? 'border border-dashed border-line-2 bg-well opacity-60' : 'border border-line bg-white'
      }`}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`${MARK_CLASS[m.kind]} text-[15px]`}>{m.text}</span>
          <span aria-hidden="true" className="text-muted">
            →
          </span>
          <span className="text-[15px] font-bold">{m.alternatives[0]}</span>
        </div>
        <span className="text-xs text-muted">{off ? '已拿掉，這次不算這個詞' : m.kind === 'jargon' ? '很可能卡住' : '可能卡住'}</span>
      </div>
      <button type="button" onClick={onToggle} className="min-h-[34px] shrink-0 cursor-pointer rounded-full border border-line-2 px-2.5 text-xs text-ink-2">
        {off ? '復原' : '這不是術語'}
      </button>
    </li>
  );
}

export function Report({ topic, prediction, results, onRetry, onHome }: Props) {
  const t = TOPICS[topic];
  const who = AUDIENCES[t.audience].label;
  const [off, setOff] = useState<Record<string, boolean>>({});
  const spoken = results.filter((r) => r.transcript);
  const all = spoken.flatMap((r) => r.marks);
  const words = uniqueByText(all.filter((m) => m.kind !== 'pressure'));
  const soft = uniqueByText(all.filter((m) => m.kind === 'pressure'));
  const wordCount = words.filter((m) => !off[m.text]).length;
  const heard = spoken
    .map((r) => ({ ...heardOf(r.transcript, r.marks.filter((m) => !off[m.text])), seq: r.seq }))
    .filter((h) => h.heard !== h.original);
  const allClear = wordCount + soft.length <= 1;
  const toggle = (text: string) => setOff((o) => ({ ...o, [text]: !o[text] }));

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-[18px] px-5 pt-6 pb-7">
      <span className="text-[13px] font-bold text-muted">說給{who}聽</span>
      {allClear && <h1 className="m-0 text-2xl font-black">{COPY.praiseTitle}</h1>}

      <section className="flex flex-col gap-3 rounded-[22px] border-2 border-ink bg-white px-5 py-[18px]">
        <h2 className="m-0 text-[13px] font-bold text-muted">{prediction === null ? `${who}的耳朵` : `你的預測 vs ${who}的耳朵`}</h2>
        <div className={`grid gap-3 ${prediction === null ? '' : 'grid-cols-2'}`}>
          {prediction !== null && (
            <div className="flex flex-col gap-0.5 rounded-[14px] bg-ground p-3">
              <span className="text-xs text-muted">你猜{who}能聽懂</span>
              <span className="text-[15px]">
                <span className="font-num text-[34px] font-bold">{prediction}</span> 成
              </span>
            </div>
          )}
          <div className="flex flex-col gap-0.5 rounded-[14px] bg-[#FFF4EC] p-3">
            <span className="text-xs text-muted">雷達看到</span>
            <span className="text-sm leading-normal">
              <b className="font-num text-[22px] text-[#C2410C]">{wordCount}</b> 個詞可能卡住
              <br />
              <b className="font-num text-[22px] text-[#6D28D9]">{soft.length}</b> 句可能讓他不敢問
            </span>
          </div>
        </div>
        {prediction !== null && <p className="m-0 text-sm leading-[1.7] text-ink-2">{COPY.gapNote}</p>}
      </section>

      <section className="flex flex-col gap-3 rounded-[22px] border border-line bg-white px-5 py-[18px]">
        <h2 className="m-0 text-[13px] font-bold text-muted">{who}聽到的是……</h2>
        {heard.length === 0 ? (
          <p className="m-0 text-[15px] leading-[1.7]">{who}聽到的和你說的一樣。</p>
        ) : (
          heard.map((h) => (
            <div key={h.seq} className="flex flex-col gap-1 border-b border-well pb-3 last:border-0 last:pb-0">
              <span className="text-[13px] text-muted">你說的</span>
              <p className="m-0 text-[15px] leading-[1.7]">{h.original}</p>
              <span className="mt-1.5 text-[13px] text-muted">{who}聽到的</span>
              <p className="m-0 text-[17px] leading-[1.7] font-bold [&]:tracking-normal">{h.heard}</p>
            </div>
          ))
        )}
      </section>

      {words.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="m-0 text-[19px] font-black">
            {who}可能在這 <span className="font-num text-[#C2410C]">{wordCount}</span> 個詞卡住
          </h2>
          <p className="m-0 text-[13px] leading-relaxed text-muted">只看詞，不評人。覺得不是術語，按一下就拿掉。</p>
          {[
            { label: '你可能沒想到的', list: words.filter((m) => m.unexpected) },
            { label: '常見的專業用語', list: words.filter((m) => !m.unexpected) },
          ]
            .filter((g) => g.list.length)
            .map((g) => (
              <div key={g.label} className="flex flex-col gap-2">
                <h3 className="m-0 mt-1 text-[13px] font-bold text-[#C2410C]">{g.label}</h3>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {g.list.map((m) => (
                    <WordRow key={m.id} m={m} off={!!off[m.text]} onToggle={() => toggle(m.text)} />
                  ))}
                </ul>
              </div>
            ))}
        </section>
      )}

      {soft.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="m-0 text-[19px] font-black">
            這 <span className="font-num text-[#6D28D9]">{soft.length}</span> 句，可能讓他不敢問
          </h2>
          {soft.map((m) => (
            <div key={m.id} className="flex flex-col gap-1.5 rounded-2xl border border-line bg-white px-3.5 py-3">
              <span className="mark-pressure w-fit text-[15px]">「{m.text}」</span>
              <span className="text-[15px] font-bold">改說：「{m.alternatives[0]}」</span>
            </div>
          ))}
        </section>
      )}

      <p className="m-0 text-center text-sm text-muted">{COPY.closing}</p>

      <div className="mt-auto flex flex-col gap-2.5">
        <button type="button" onClick={onRetry} className="flex h-[58px] cursor-pointer items-center justify-center gap-2.5 rounded-[18px] bg-teal text-lg font-bold text-white">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M4 10a6 6 0 1 0 2-4.5M4 3v3h3" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          換個說法，再說一次
        </button>
        <button type="button" onClick={onHome} className="min-h-11 cursor-pointer text-[15px] font-medium text-teal">
          換一題
        </button>
      </div>
    </main>
  );
}
