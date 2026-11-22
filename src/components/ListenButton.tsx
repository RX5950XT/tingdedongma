// "▶ 聽聽看": reads "what the listener heard" aloud, gaps spoken as 嗯…… (SPEC §4.4-3).
import { useEffect, useState } from 'react';
import { COPY } from '../copy';
import { speak, stopSpeech } from '../lib/speech';

type State = 'idle' | 'loading' | 'playing' | 'failed';

export function ListenButton({ text, who }: { text: string; who: string }) {
  const [state, setState] = useState<State>('idle');
  useEffect(() => stopSpeech, []);
  const click = () => {
    if (state === 'playing' || state === 'loading') {
      stopSpeech();
      setState('idle');
      return;
    }
    setState('loading');
    speak(text, () => setState('playing'))
      .then(() => setState('idle'))
      .catch(() => setState('failed'));
  };
  const label = state === 'loading' ? '準備聲音中……' : state === 'playing' ? '播放中，按一下停止' : `▶ 聽聽看${who}聽到的`;
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={click}
        aria-pressed={state === 'playing'}
        className="flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-full border-2 border-chart bg-paper px-4 text-[15px] font-bold text-chart-ink transition-colors hover:bg-chart-soft"
      >
        {state === 'playing' && <span className="size-2.5 animate-pulse rounded-full bg-chart" aria-hidden="true" />}
        {label}
      </button>
      {state === 'failed' && <span className="text-xs text-muted">{COPY.ttsFailed}</span>}
    </div>
  );
}
