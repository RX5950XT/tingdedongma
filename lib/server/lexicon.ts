// Fixed candidate list, added to the generator's proposals before judging (SPEC §8.6: propose loosely,
// judge strictly). Phase 2 found the generator never proposes 「身口意」 once the transcript reads
// 「身、口、意」, so demo-critical words and well-known pressure phrases are matched by program as well.
// Matching ignores 、，and spaces between characters; the judge still decides whether anything is marked.
import type { TopicId } from '../../src/content/topics.js';

export interface LexiconEntry {
  text: string;
  type: 'term' | 'phrase';
  alternatives: string[];
  /** Only for these topics; omitted = any topic. */
  topics?: TopicId[];
}

export const LEXICON: LexiconEntry[] = [
  { text: '身口意', type: 'term', alternatives: ['做的事、說的話、心裡想的'], topics: ['sanhao'] },
  { text: '實踐', type: 'term', alternatives: ['真的去做'] },
  { text: '落實', type: 'term', alternatives: ['真的做到'] },
  { text: '利他', type: 'term', alternatives: ['為別人著想'] },
  { text: '話術', type: 'term', alternatives: ['騙人的說法'], topics: ['scam'] },
  { text: '個資', type: 'term', alternatives: ['你的名字、電話、身分證號碼'], topics: ['scam'] },
  { text: '驗證碼', type: 'term', alternatives: ['手機簡訊收到的那串數字'], topics: ['scam'] },
  { text: '其實很簡單', type: 'phrase', alternatives: ['這個有點難，聽不懂隨時問我'] },
  { text: '這很基本', type: 'phrase', alternatives: ['這個一開始大家都不太懂'] },
  { text: '應該教過吧', type: 'phrase', alternatives: ['如果還沒學過，我們一起看'] },
  { text: '應該知道吧', type: 'phrase', alternatives: ['不知道也沒關係，我說給你聽'] },
  { text: '講過幾百次', type: 'phrase', alternatives: ['我再說一次，因為很重要'] },
  { text: '一看就是假的', type: 'phrase', alternatives: ['這種很容易讓人上當，我們一起確認'] },
  { text: '你也不懂', type: 'phrase', alternatives: ['我換個方式說說看'] },
  { text: '這麼容易被騙', type: 'phrase', alternatives: ['他們很會騙，誰都可能上當'] },
];

const GAP = '[、，,\\s]?';
const escape = (ch: string) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export interface LexiconHit {
  type: 'term' | 'phrase';
  text: string;
  start: number;
  alternatives: string[];
}

/** Every occurrence of every lexicon entry, as the exact transcript substring (e.g. 「身、口、意」). */
export function lexiconHits(transcript: string, topic: TopicId): LexiconHit[] {
  const hits: LexiconHit[] = [];
  for (const e of LEXICON) {
    if (e.topics && !e.topics.includes(topic)) continue;
    const re = new RegExp([...e.text].map(escape).join(GAP), 'gu');
    for (const m of transcript.matchAll(re)) hits.push({ type: e.type, text: m[0], start: m.index, alternatives: e.alternatives });
  }
  return hits.sort((a, b) => a.start - b.start);
}
