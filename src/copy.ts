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
  tips: '請用 Chrome 或 Edge 開啟、允許麥克風，在安靜的地方用平常的音量說就可以',
  micDenied: '沒辦法使用麥克風。請按網址列最左邊的小圖示，把「麥克風」改成允許，再按一次開始。',
  micFailed: '麥克風準備到一半停住了，請重新整理頁面再按一次開始。',
  nearlyDone: '差不多了，可以按完成',
  tooBusy: '今天練習的人太多了，等一下再試試好嗎？',
  freeWho: '說給誰聽？',
  freeWhat: '你想跟他講什麼？',
  freeHint: '例如：跟爸媽說明什麼是雲端備份',
  freeGo: '用這題練習',
  freeOwn: '自己寫',
  freeOwnHint: '例如：剛退休、不太用手機的鄰居伯伯',
  freeIdeas: '沒想法？點一個：',
  demoBanner: '這是示範，不是你的聲音',
  demoOffer: '沒關係，先看示範',
  netShaky: '連線好像不太穩。可以先看示範，等一下再自己試。',
  manyFailed: '最近幾句都沒聽清楚，可能是網路不穩。',
  retryNote: '這次換了說法，有些新的詞可能卡住，再看看就好。',
  praiseFallback: '這句你用了很具體的說法，聽的人比較容易跟上。',
  whyFallback: '聽的人可能會覺得不好意思問',
  ttsFailed: '現在沒辦法播放，等一下再試試。',
  cardGuide: '再試一題：提醒爸媽別信 LINE 投資群組的「老師」',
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
