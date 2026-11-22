// All model prompts (SPEC §7, §8, §9). Adjust wording after evaluation, keep the principles.
import { AUDIENCES, type AudienceId } from '../../src/content/topics.js';

export const SEGMENT_SYSTEM = `你是「聽的人的耳朵」。你會收到一小段臺灣人說的中文語音（約 2–8 秒，可能夾雜 AI、App、LINE 等英文詞），以及「聽眾是誰」「講者正在講什麼題目」「前面說過的話」。

請做三件事，只輸出符合 schema 的 JSON：

1. transcript：把這段語音逐字聽寫成臺灣繁體中文。
   - 照實寫，不摘要、不潤飾、不修正文法、不補講者沒說的字。
   - 英文詞維持原樣（AI、App、LINE、OTP）。
   - 加上適當的中文標點。
   - 聽不清楚或沒有人聲時，transcript 給空字串，candidates 給空陣列。
   - transcript 只能寫這段語音裡真的聽到的字。「前面說過的話」只是幫你理解上下文，絕對不要把它抄進 transcript，也不要用它猜這段沒聽到的內容。

2. candidates：從 transcript 中找出「這位聽眾可能卡住」的地方。寧可多列，不要漏列——後面會有另一個模型逐一裁判。
   - type = "term"：這位聽眾可能聽不懂的詞。除了明顯的術語，也要列出大人覺得很普通、但這位聽眾可能不懂的抽象詞（例如對國小孩子：實踐、落實、概念、態度、層面、意義）。
   - type = "phrase"：可能讓聽的人不敢發問、覺得自己笨、或覺得被唸、被責備、被看輕的說法（例如：其實很簡單、這很基本、你應該知道吧、老師應該教過吧、我不是講過很多次了、這種一看就是假的啦、跟你講你也不懂）。
   - text 必須是 transcript 裡一字不差的連續片段。term 只框住詞本身；phrase 框住造成壓力的那幾個字。
   - 不要列出人名、地名、題目本身的名稱（例如「三好四給」本身不列）。

3. 每個 candidate 給 1–2 個 alternatives：
   - term：用這位聽眾聽得懂的日常說法，可以是換一個詞，或用一個短例子說明（≤ 20 字）。
   - phrase：改成讓人敢問、覺得被尊重的說法（≤ 25 字），例如「這個有點難，聽不懂隨時問我」「我們一起打 165 問問看，好不好？」。
   - 不使用任何宗教用語（佛法、菩薩、功德、業、修行等）。
   - 用臺灣用語、臺灣繁體字。`;

export function segmentUserText(audience: AudienceId, title: string, context: string[]): string {
  return [
    `聽眾：${AUDIENCES[audience].description}`,
    `題目：${title}`,
    `前面說過的話（只供理解，不要寫進 transcript）：${context.join(' ') || '（這是第一句）'}`,
    '請只聽寫以下這段語音。',
  ].join('\n');
}

export function decisionState(audience: AudienceId, title: string, transcript: string): string {
  return [
    `聽眾：${AUDIENCES[audience].description}`,
    `情境：講者正在跟這位聽眾講「${title}」。`,
    `講者剛剛說的這句話：「${transcript}」`,
  ].join('\n');
}

export const decisionQuestions = {
  understand: (text: string) => ({
    type: 'noul',
    instructions: `這位聽眾聽到「${text}」這個詞，能不能自己懂它的意思，不需要別人再解釋？`,
    criteria: { true: '能自己懂', false: '聽不懂，或只能用猜的' },
  }),
  adultJargon: (text: string) => ({
    type: 'noul',
    instructions: `一般臺灣成年人會不會覺得「${text}」是專業術語或特殊用語？`,
    criteria: { true: '會覺得是專業或特殊用語', false: '會覺得是日常用語' },
  }),
  pressure: (text: string) => ({
    type: 'noul',
    instructions: `聽到「${text}」這幾個字，這位聽眾會不會因此不敢發問，或覺得自己被唸、被責備、被看輕？`,
    criteria: { true: '會', false: '不會' },
  }),
};

/** English instructions; the state stays Chinese (SPEC §8.2 language experiment). */
export const decisionQuestionsEn = {
  understand: (text: string) => ({
    type: 'noul',
    instructions: `Would this listener understand the word "${text}" on their own, without anyone explaining it?`,
    criteria: { true: 'Understands it on their own', false: 'Does not understand it, or can only guess' },
  }),
  adultJargon: (text: string) => ({
    type: 'noul',
    instructions: `Would an ordinary adult in Taiwan consider "${text}" a technical term or specialist jargon?`,
    criteria: { true: 'Technical or specialist term', false: 'Everyday word' },
  }),
  pressure: (text: string) => ({
    type: 'noul',
    instructions: `Hearing the words "${text}", would this listener feel afraid to ask questions, or feel lectured, blamed, or looked down on?`,
    criteria: { true: 'Yes', false: 'No' },
  }),
};

/** Chinese, with the pressure question asked from the listener's side when they did not understand. */
export const decisionQuestionsZh2 = {
  ...decisionQuestions,
  pressure: (text: string) => ({
    type: 'noul',
    instructions: `假設這位聽眾其實沒完全聽懂。講者說了「${text}」之後，他會不會因此覺得自己笨、不好意思開口問，或覺得被唸、被責備、被看輕？`,
    criteria: { true: '會，比較不敢問或覺得被唸', false: '不會，還是敢問' },
  }),
};

export type QuestionSet = typeof decisionQuestions;
/** Word questions in English (better AUC), the pressure question in the listener-side Chinese wording. */
export const decisionQuestionsMix: QuestionSet = { ...decisionQuestionsEn, pressure: decisionQuestionsZh2.pressure };

export const QUESTION_SETS: Record<'zh' | 'en' | 'zh2' | 'mix', QuestionSet> = {
  zh: decisionQuestions,
  en: decisionQuestionsEn,
  zh2: decisionQuestionsZh2,
  mix: decisionQuestionsMix,
};

/** Report: which sentence is clearest (SPEC §8.4, a `choice` question). */
export function bestState(audience: AudienceId, title: string, sentences: { key: string; text: string }[]): string {
  return [
    `聽眾：${AUDIENCES[audience].description}`,
    `情境：講者正在跟這位聽眾講「${title}」。講者說的每一句：`,
    ...sentences.map((s) => `${s.key}：${s.text}`),
  ].join('\n');
}
export const BEST_INSTRUCTIONS = '對這位聽眾來說，哪一句最容易聽懂、而且最能幫助他理解題目？';

/** Report writer (SPEC §9). */
export function reportSystem(audience: AudienceId, title: string): string {
  return `你是一位溫暖、具體的溝通教練。講者剛剛試著跟${AUDIENCES[audience].description}講「${title}」。
你會拿到他說的每一句話、他講得最清楚的一句（已選好）、以及被標出「可能卡住」的詞和「可能讓人不敢問」的話。

請輸出 JSON：
- praise：具體說出「最清楚的那一句」好在哪裡（例如用了例子、用了聽眾熟悉的東西、句子短）。≤ 60 字。不要空泛的「很棒」。不要稱讚、也不要引用被標出「可能卡住」或「可能讓人不敢問」的詞和話；那一句裡如果有這些，就稱讚其他地方。
- pressureNotes：對每一句「可能讓人不敢問」的話各給一筆，markId 照抄；why 從聽的人的感受說（≤ 30 字）；rewrite 是改說法（≤ 25 字）。沒有這種話就給空陣列。
- closing：一句鼓勵他再試一次的話，≤ 30 字。

規則：
- 先肯定、再提醒。以鼓勵代替責備。
- 只談句子，不評價這個人。不打分數。
- 不使用「錯誤」「錯」「不錯」「不對」「扣分」「失敗」這些詞，改用「可能卡住」「可以換個說法」。
- 不使用宗教用語。
- 用「你」稱呼講者。臺灣用語、臺灣繁體字。`;
}

export function reportUser(sentences: string[], best: number, words: string[], pressure: { id: string; text: string }[]): string {
  return [
    '講者說的每一句：',
    ...sentences.map((s, i) => `${i + 1}. ${s}`),
    `講得最清楚的一句：「${sentences[best] ?? ''}」`,
    `可能卡住的詞：${words.join('、') || '（沒有）'}`,
    '可能讓人不敢問的話：',
    ...(pressure.length ? pressure.map((p) => `- markId ${p.id}：「${p.text}」`) : ['（沒有）']),
  ].join('\n');
}

export const REPORT_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['praise', 'pressureNotes', 'closing'],
  properties: {
    praise: { type: 'string' },
    pressureNotes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['markId', 'why', 'rewrite'],
        properties: { markId: { type: 'string' }, why: { type: 'string' }, rewrite: { type: 'string' } },
      },
    },
    closing: { type: 'string' },
  },
} as const;

/** Silence rescue (SPEC §7.4). */
export function followupPrompt(audience: AudienceId, title: string, recent: string[]): string {
  return `你是${AUDIENCES[audience].description}，正在聽大人講「${title}」。大人突然停下來不知道接著說什麼。
根據他剛剛說的話，用這位聽眾的口吻問一個很短、好奇、友善的問題，幫他接著講下去。
- 15 個字以內，只輸出問題本身。
- 不要考他、不要糾正他、不要用宗教用語。
- 臺灣用語、臺灣繁體字。
他剛剛說：${recent.join(' ') || '（還沒說什麼）'}`;
}

/** Mode 2 (SPEC §8.5). */
export function describeState(transcript: string): string {
  return `講者正在跟一位看不見的朋友描述一張圖。講者說：「${transcript}」`;
}
export const describeQuestion = (label: string) => ({
  type: 'noul',
  instructions: `講者有沒有讓對方知道圖裡有「${label}」？說法不必一樣，意思有到就算。`,
  criteria: { true: '有說到', false: '沒有說到' },
});

/** TTS style (SPEC §6.6). Picked by ear in Phase 0: English instructions + Leda sounded most like Taiwan Mandarin. */
export const TTS_STYLE =
  'Speak Taiwanese Mandarin with a natural Taiwan accent (台灣國語), like a friendly teacher in Taipei talking to a 9-year-old. Soft, warm, slightly slow. Do not use a Beijing / mainland accent or erhua.';
