// "Read one first, then translate" (SPEC §4.8-2, §10.3) and prepared rescue questions (§10.4).
import { presetScenario, type Scenario, type TopicId } from '../content/topics';

export type ExpertId = 'sanhao' | 'tech' | 'edu' | 'health';

export const EXPERTS: { id: ExpertId; label: string; scenario: Scenario; script: string }[] = [
  {
    id: 'sanhao',
    label: '三好',
    scenario: presetScenario('sanhao'),
    script: '三好四給其實很簡單，就是身口意三方面的具體實踐，透過利他的精神落實在日常生活的每個層面。這個你們老師應該教過吧？',
  },
  {
    id: 'tech',
    label: '資訊',
    scenario: presetScenario('scam'),
    script: '這個 App 有開二階段驗證，驗證碼千萬不要外洩，詐騙集團的話術就是要騙你的個資。這種基本常識應該都知道吧。',
  },
  {
    id: 'edu',
    label: '教育',
    scenario: presetScenario('student_report'),
    script: '你這份報告的論述架構不夠嚴謹，缺乏實證支持，建議重新梳理研究脈絡。這個我上次就講過了。',
  },
  {
    id: 'health',
    label: '醫療',
    scenario: { topic: 'free', audience: 'family', title: '跟家人說明健康檢查的結果' },
    script: '你的檢查結果是輕度脂肪肝，屬於代謝症候群的高風險族群，建議調整生活型態。這個不難，照做就好。',
  },
];

const RESCUE: Partial<Record<TopicId, string[]>> = {
  sanhao: ['那你今天有做好事嗎？做了什麼？', '說好話是什麼樣的話？', '給人方便是什麼意思？'],
  scam: ['你怎麼知道他是騙人的？', '那我要怎麼辦？', '可是群組裡大家都說有賺耶？'],
  busy_today: ['那個比賽在比什麼？', '你覺得哪個最厲害？', 'AI 是什麼啊？'],
};
const RESCUE_ANY = ['然後呢？', '可以舉個例子嗎？', '那是什麼意思？'];

/** Prepared questions used when /api/followup fails or is slower than 2 s, in turn. */
export function rescueQuestion(topic: TopicId, n: number): string {
  const list = RESCUE[topic] ?? RESCUE_ANY;
  return list[n % list.length];
}
