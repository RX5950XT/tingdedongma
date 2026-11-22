// All interface copy in one place (SPEC §11). Taiwan Traditional Chinese only.
import type { ListenerMood } from './shared/api';

export const COPY = {
  title: '聽得懂嗎？',
  subtitle: '讓好意被聽懂',
  tagline: '不是教你更會說，而是讓你的好意，真的被對方聽懂。',
  closing: '先讓人聽得懂，好意才送得到。',
  gapNote: '講的人常常高估對方聽懂了多少，這很正常。',
  judging: '聽的人想一下……',
  unheard: '這句沒聽清楚，繼續說就好',
  praiseTitle: '你比自己以為的更會說',
  privacy: '不錄影、不保存你的聲音和內容',
  tips: '用 Chrome、Edge 或 Safari、允許麥克風、在安靜的地方小聲說就可以',
  micDenied: '沒辦法使用麥克風。請在瀏覽器網址列旁的設定允許麥克風，再按一次開始。',
  micFailed: '麥克風準備到一半停住了，請重新整理頁面再按一次開始。',
  nearlyDone: '差不多了，可以按完成',
  tooBusy: '今天練習的人太多了，等一下再試試好嗎？',
  freeTitle: '自由模式：你自己出題',
  freeWho: '說給誰聽？',
  freeWhat: '你想跟他講什麼？',
  freeHint: '例如：跟爸媽說明什麼是雲端備份',
  freeGo: '用這題練習',
} as const;

const REACTIONS: Record<Exclude<ListenerMood, 'neutral'>, string[]> = {
  confused: ['嗯？那是什麼意思？', '我好像沒聽懂……'],
  nervous: ['那……我還可以問嗎？', '（不太敢說話）'],
  smile: ['喔～我懂了！', '原來是這樣！'],
};

export function reactionFor(mood: ListenerMood, topic: string, seed: number): string {
  if (mood === 'neutral') return '嗯嗯，我在聽。';
  if (mood === 'nervous' && topic === 'scam') return '又被唸了……';
  const list = REACTIONS[mood];
  return list[seed % list.length];
}
