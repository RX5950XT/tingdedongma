// Mode 2 report (SPEC §4.7): "key elements x / 6", which got across and which did not, and pointing words.
// The judge decides coverage; if it is unreachable, a keyword check keeps the page useful.
import { useEffect, useState } from 'react';
import { postDescribe } from '../api/client';
import { Panel, TopBar } from '../components/bits';
import { Picture } from '../components/Picture';
import { DEICTIC_TIP, PICTURE_ELEMENTS } from '../content/picture';
import type { Utterance } from '../lib/utterances';
import type { DescribeResponse } from '../shared/api';

const KEYWORDS: Record<string, string[]> = {
  slide: ['溜滑梯', '滑梯'],
  kid: ['紅'],
  dog: ['狗'],
  elder: ['老', '爺爺', '長椅', '椅子'],
  tree: ['樹'],
  balloon: ['氣球'],
};

function keywordCoverage(text: string): DescribeResponse {
  const covered = PICTURE_ELEMENTS.filter((e) => KEYWORDS[e.id].some((k) => text.includes(k))).map((e) => e.id);
  return { covered, missing: PICTURE_ELEMENTS.map((e) => e.id).filter((id) => !covered.includes(id)) };
}

const pending = new WeakMap<Utterance[], Promise<DescribeResponse>>();

interface Props {
  run: Utterance[];
  previous: number | null;
  onScore: (covered: number) => void;
  onRetry: () => void;
  onHome: () => void;
  onBack: () => void;
}

export function DescribeReport({ run, previous, onScore, onRetry, onHome, onBack }: Props) {
  const text = run.map((u) => u.transcript).join('');
  const [result, setResult] = useState<DescribeResponse | null>(text ? null : keywordCoverage(''));
  const pointing = run.flatMap((u) => u.marks);

  useEffect(() => {
    if (!text) return;
    let p = pending.get(run);
    if (!p) {
      p = postDescribe(text.slice(0, 3000)).catch(() => keywordCoverage(text));
      pending.set(run, p);
    }
    let live = true;
    void p.then((r) => {
      if (!live) return;
      setResult(r);
      onScore(r.covered.length);
    });
    return () => {
      live = false;
    };
  }, [run, text, onScore]);

  const label = (id: string) => PICTURE_ELEMENTS.find((e) => e.id === id)?.label ?? id;
  const actions = (
    <>
      <button type="button" onClick={onRetry} className="flex h-14 w-full cursor-pointer items-center justify-center rounded-[16px] bg-chart text-lg font-bold text-white hover:bg-chart-ink">
        換個說法，再說一次
      </button>
      <button type="button" onClick={onHome} className="min-h-11 w-full cursor-pointer rounded-[12px] text-[15px] font-bold text-chart-ink hover:bg-chart-soft">
        換一題
      </button>
    </>
  );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col">
      <TopBar onBack={onBack} label="回首頁" />
      <header className="flex flex-col gap-1 px-5 pt-2 lg:px-10 lg:pt-4">
        <span className="text-[13px] font-bold text-chart-ink">說給看不見的朋友聽・公園的一張圖</span>
        <h1 className="m-0 font-round text-[28px] leading-snug font-normal lg:text-[40px]">看不見的朋友，腦中有了這張圖嗎？</h1>
      </header>
      <main className="grid flex-1 gap-5 px-5 pt-5 pb-6 lg:grid-cols-2 lg:items-start lg:gap-8 lg:px-10 lg:pt-8">
        <div className="flex flex-col gap-5">
          <Panel title="關鍵要素說到了幾項" tone="chart">
            {result ? (
              <div className="rise flex flex-col gap-1">
                <p className="m-0 font-round text-[44px] leading-tight text-chart-ink">
                  {result.covered.length}
                  <span className="mx-1 text-2xl text-faint">／</span>
                  {PICTURE_ELEMENTS.length}
                  <span className="ml-1.5 text-lg">項</span>
                </p>
                {previous !== null && <span className="text-sm text-muted">上一次說到 {previous}／{PICTURE_ELEMENTS.length} 項</span>}
              </div>
            ) : (
              <p className="m-0 animate-pulse text-[15px] text-muted">朋友想一下……</p>
            )}
          </Panel>
          <figure className="m-0 overflow-hidden rounded-[22px] border-2 border-line bg-paper">
            <Picture />
          </figure>
          <div className="hidden flex-col gap-1 lg:flex">{actions}</div>
        </div>
        <div className="flex flex-col gap-5">
          {result && (
            <Panel title="朋友聽得出來的">
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {result.covered.map((id) => (
                  <li key={id} className="text-[16px] font-bold text-leaf">
                    ✓ {label(id)}
                  </li>
                ))}
                {result.missing.map((id) => (
                  <li key={id} className="text-[16px] text-ink-2">
                    <span className="mr-1 text-faint">○</span>
                    {label(id)}
                    <span className="ml-2 text-xs text-muted">下次可以說說看</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title={`「這邊、那個」這類詞用了 ${pointing.length} 次`}>
            {pointing.length ? (
              <p className="m-0 flex flex-wrap gap-2">
                {pointing.map((m) => (
                  <span key={m.id} className="mark-maybe text-[16px]">
                    {m.text}
                  </span>
                ))}
              </p>
            ) : (
              <p className="m-0 text-[15px]">你沒有用「這邊、那個」，看不見的人也跟得上。</p>
            )}
            <p className="m-0 mt-3 text-sm leading-relaxed text-ink-2">看不見的人沒辦法跟著手指看。{DEICTIC_TIP}。</p>
          </Panel>
        </div>
      </main>
      <div className="sticky bottom-0 z-10 flex flex-col gap-1 border-t-2 border-line bg-ground px-5 pt-3 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden">{actions}</div>
    </div>
  );
}
