// Original SVG listener face (SPEC §4). Mood changes the expression; audience changes hair / glasses.
import type { AudienceId } from '../content/topics';
import type { ListenerMood } from '../shared/api';

export type FaceMood = ListenerMood | 'thinking';

const LABEL: Record<FaceMood, string> = {
  neutral: '專心在聽',
  thinking: '正在想',
  confused: '一臉疑惑',
  nervous: '有點緊張，不敢發問',
  smile: '聽懂了，在微笑',
};

function Hair({ audience }: { audience: AudienceId }) {
  switch (audience) {
    case 'child':
    case 'child6':
      return <path d="M20 30c4-12 16-18 24-17 9 1 18 7 21 17-6-5-12-7-18-6-3-4-8-5-12-3-5 1-10 4-15 9z" fill="#14202B" />;
    case 'parent':
      return (
        <>
          <path d="M14 38c0-16 12-27 28-27s28 11 28 27c-6-9-16-13-28-13S20 29 14 38z" fill="#9AA5B1" />
          <g stroke="#14202B" strokeWidth="2" fill="none">
            <circle cx="32" cy="43" r="7" />
            <circle cx="53" cy="43" r="7" />
            <path d="M39 43h7" />
          </g>
        </>
      );
    case 'teen':
    case 'student':
      return <path d="M14 36c2-15 14-25 29-25 14 0 25 9 27 23-9-7-20-9-31-7-9 1-17 4-25 9z" fill="#3E4C59" />;
    default:
      return <path d="M15 35c3-14 14-23 27-23s24 9 27 23c-8-6-17-9-27-9s-19 3-27 9z" fill="#52606D" />;
  }
}

function Expression({ mood }: { mood: FaceMood }) {
  const ink = { stroke: '#14202B', strokeWidth: 3, strokeLinecap: 'round' as const, fill: 'none' };
  switch (mood) {
    case 'confused':
      return (
        <>
          <path d="M27 34l9-3M50 31l9 4" {...ink} />
          <circle cx="32" cy="43" r="3.5" fill="#14202B" />
          <circle cx="54" cy="43" r="3.5" fill="#14202B" />
          <path d="M32 59c4-3 7 2 11-1s7 1 10-1" {...ink} />
          <circle cx="71" cy="15" r="12" fill="#EA580C" />
          <path d="M67 11.5a4 4 0 1 1 5.5 3.7c-1 .5-1.5 1.2-1.5 2.3v.8M71 22v.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </>
      );
    case 'nervous':
      return (
        <>
          <path d="M27 36l9 2M57 36l-9 2" {...ink} />
          <circle cx="32" cy="45" r="2.5" fill="#14202B" />
          <circle cx="52" cy="45" r="2.5" fill="#14202B" />
          <path d="M36 59h12" {...ink} />
          <path d="M68 20s-6 8-6 12a6 6 0 0 0 12 0c0-4-6-12-6-12z" fill="#7C3AED" />
        </>
      );
    case 'smile':
      return (
        <>
          <path d="M28 43c2-3 6-3 8 0M48 43c2-3 6-3 8 0" {...ink} />
          <path d="M31 55c6 7 16 7 22 0" {...ink} />
        </>
      );
    case 'thinking':
      return (
        <>
          <circle cx="34" cy="40" r="3.5" fill="#14202B" />
          <circle cx="56" cy="40" r="3.5" fill="#14202B" />
          <path d="M37 58h10" {...ink} />
          <g fill="#0E6B7F">
            <circle cx="64" cy="18" r="2.5" />
            <circle cx="71" cy="14" r="3" />
            <circle cx="78" cy="9" r="3.5" />
          </g>
        </>
      );
    default:
      return (
        <>
          <circle cx="32" cy="43" r="3.5" fill="#14202B" />
          <circle cx="54" cy="43" r="3.5" fill="#14202B" />
          <path d="M34 57c5 3 13 3 18 0" {...ink} />
        </>
      );
  }
}

export function ListenerFace({ mood, audience, size = 76 }: { mood: FaceMood; audience: AudienceId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 84 84" role="img" aria-label={`虛擬聽眾：${LABEL[mood]}`} className="shrink-0">
      <circle cx="42" cy="45" r="31" fill="#D3E9EC" />
      <Hair audience={audience} />
      <Expression mood={mood} />
    </svg>
  );
}
