// Plain-words card (SPEC §4.6): copy as text, save as an image (html-to-image, loaded on demand).
// Kept in localStorage only (≤ 10), never uploaded.
import { useEffect, useRef, useState } from 'react';
import { BackIcon, BrandMark, DemoBanner } from '../components/bits';
import { presetScenario, type Scenario } from '../content/topics';
import { COPY } from '../copy';
import { cardText, saveCard, savedCards, type CardData } from '../lib/card';

interface Props {
  card: CardData;
  demo: boolean;
  onBack: () => void;
  onPick: (s: Scenario) => void;
}

function Card({ card }: { card: CardData }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-[22px] border-[3px] border-chart bg-paper">
      <div className="flex items-center gap-2.5 bg-chart px-5 py-3 text-white">
        <BrandMark size={28} />
        <span className="font-round text-[19px]">白話詞卡</span>
      </div>
      <div className="flex flex-col gap-4 px-5 py-4">
        <span className="text-[13px] text-muted">
          說給{card.who}聽：{card.title}・{card.date}
        </span>
        {card.words.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {card.words.map(([a, b]) => (
              <li key={a} className="flex flex-wrap items-baseline gap-x-2 text-[17px]">
                <span className="mark-jargon">{a}</span>
                <span className="text-faint" aria-hidden="true">
                  →
                </span>
                <span className="font-bold">{b}</span>
              </li>
            ))}
          </ul>
        )}
        {card.phrases.length > 0 && (
          <div className="flex flex-col gap-2 border-t-2 border-dashed border-chart-mist pt-3">
            <span className="text-xs font-bold text-soft-ink">可以換個說法的話</span>
            {card.phrases.map(([a, b]) => (
              <p key={a} className="m-0 flex flex-col gap-1.5 text-[16px] leading-relaxed">
                <span className="mark-pressure w-fit">「{a}」</span>
                <span className="font-bold">→「{b}」</span>
              </p>
            ))}
          </div>
        )}
        {card.words.length + card.phrases.length === 0 && <p className="m-0 text-[15px]">這次沒有可能卡住的詞，你講得很清楚。</p>}
        <p className="m-0 font-round text-[14px] text-chart-ink">{COPY.closing}</p>
      </div>
    </div>
  );
}

export function WordCard({ card, demo, onBack, onPick }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState('');
  const [older] = useState(() => savedCards().filter((c) => c.id !== card.id));
  useEffect(() => {
    saveCard(card);
  }, [card]);

  const copy = () =>
    navigator.clipboard
      .writeText(cardText(card))
      .then(() => setNote('已複製，可以貼到 LINE 或筆記裡。'))
      .catch(() => setNote('這個瀏覽器不讓網頁複製，請長按文字自己複製。'));

  const save = async () => {
    if (!ref.current) return;
    setNote('正在做圖……');
    try {
      const { toPng } = await import('html-to-image');
      const url = await toPng(ref.current, { pixelRatio: 2, backgroundColor: '#F4F7FB' });
      const a = document.createElement('a');
      a.href = url;
      a.download = `白話詞卡-${card.date.replaceAll('/', '')}.png`;
      a.click();
      setNote('圖片已存好。手機上如果沒有下載，請長按卡片截圖。');
    } catch {
      setNote('這次沒辦法做成圖片，可以先用「複製文字」。');
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      {demo && <DemoBanner />}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-5 pt-3 pb-8 lg:pt-7">
        <button type="button" onClick={onBack} className="-ml-2 flex min-h-11 w-fit cursor-pointer items-center gap-1 rounded-full px-2 text-[15px] font-bold text-chart-ink hover:bg-chart-soft">
          <BackIcon />
          回報告
        </button>
        <h1 className="m-0 font-round text-[26px] font-normal lg:text-[34px]">這次的白話詞卡</h1>
        <div ref={ref} className="bg-ground p-1">
          <Card card={card} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void copy()} className="min-h-12 cursor-pointer rounded-[14px] border-2 border-ink bg-paper text-base font-bold hover:bg-well">
            複製文字
          </button>
          <button type="button" onClick={() => void save()} className="min-h-12 cursor-pointer rounded-[14px] bg-chart text-base font-bold text-white hover:bg-chart-ink">
            存成圖片
          </button>
        </div>
        <p className="m-0 min-h-5 text-sm text-muted" aria-live="polite">
          {note || '詞卡只存在這台裝置，不會上傳。'}
        </p>
        <button
          type="button"
          onClick={() => onPick(presetScenario('scam'))}
          className="min-h-12 cursor-pointer rounded-[14px] border-2 border-dashed border-chart-mist bg-paper px-4 text-left text-[15px] font-bold text-chart-ink hover:border-chart"
        >
          {COPY.cardGuide} →
        </button>
        {older.length > 0 && (
          <details className="group">
            <summary className="min-h-11 cursor-pointer text-sm font-bold text-muted">之前的詞卡（{older.length} 張，只在這台裝置）</summary>
            <div className="mt-2 flex flex-col gap-3">
              {older.map((c) => (
                <Card key={c.id} card={c} />
              ))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
