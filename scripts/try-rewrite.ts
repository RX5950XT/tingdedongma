// Before/after check for the retry story (SPEC §4.5): synthesize an "expert" and a "plain" version of each
// demo topic with TTS, run both through the real /api/segment pipeline, and compare mark counts.
// Run: npx tsx --env-file=.env.local scripts/try-rewrite.ts   (clips are cached in eval/phase0/, gitignored)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tts } from '../lib/server/openrouter.js';
import { TTS_STYLE } from '../lib/server/prompts.js';
import { runSegment } from '../lib/server/segment.js';
import { pcm16ToWav } from '../lib/server/wav.js';
import { TOPICS, type TopicId } from '../src/content/topics.js';

const CASES: { topic: TopicId; before: string[]; after: string[] }[] = [
  {
    topic: 'sanhao',
    before: ['三好四給其實很簡單，就是身口意的實踐。', '這個你們老師應該教過吧？'],
    after: ['三好就是做好事、說好話、存好心。', '比如看到同學跌倒，扶他起來，就是做好事。', '聽不懂隨時問我喔。'],
  },
  {
    topic: 'scam',
    before: ['媽，那個 LINE 群組的投資老師是詐騙，', '他們的話術就是要騙你的個資跟驗證碼。', '我不是講過幾百次了嗎？'],
    after: ['媽，群組裡那個投資老師是騙人的。', '他會講好聽的話，騙你說出電話，還有手機收到的那串數字。', '我們一起打 165 問問看，好不好？'],
  },
  {
    topic: 'busy_today',
    before: ['我今天在評審一場 AI 比賽，', '大家用大型語言模型做 App，還有即時語音辨識。'],
    after: ['我今天在幫忙看一個比賽。', '大家做的是會聽人講話的電腦程式，你講什麼，它就能寫成字。'],
  },
];

function resample24to16(pcm: Uint8Array): Uint8Array {
  const src = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
  const n = Math.floor((src.length * 2) / 3);
  const dst = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const x = i * 1.5;
    const j = Math.floor(x);
    const f = x - j;
    dst[i] = Math.round(src[j] * (1 - f) + (src[Math.min(j + 1, src.length - 1)] ?? 0) * f);
  }
  return new Uint8Array(dst.buffer);
}

async function clip(name: string, text: string): Promise<string> {
  const path = `eval/phase0/rewrite/${name}.wav`;
  if (!existsSync(path)) {
    const body = { model: 'google/gemini-3.8-flash-lite-tts', input: text, voice: 'Puck', response_format: 'pcm', instructions: TTS_STYLE };
    let r: Awaited<ReturnType<typeof tts>> | null = null;
    for (let attempt = 0; !r; attempt++) {
      // The TTS provider rate-limits bursts (429); back off and retry a few times.
      r = await tts(body).catch(async (e) => {
        if (attempt >= 4) throw e;
        await new Promise((ok) => setTimeout(ok, 4000 * (attempt + 1)));
        return null;
      });
    }
    writeFileSync(path, pcm16ToWav(resample24to16(new Uint8Array(r.audio)), 16_000));
  }
  return readFileSync(path).toString('base64');
}

async function runAll(topic: TopicId, sentences: string[], tag: string) {
  const audience = TOPICS[topic].audience;
  const out: { transcript: string; marks: string[] }[] = [];
  const context: string[] = [];
  for (const [i, s] of sentences.entries()) {
    const r = await runSegment({ seq: i, topic, audience, audioBase64: await clip(`${topic}-${tag}-${i}`, s), context: context.slice(-2) });
    if (r.transcript) context.push(r.transcript);
    out.push({ transcript: r.transcript, marks: r.marks.map((m) => `${m.kind === 'pressure' ? '壓' : m.kind === 'jargon' ? '詞' : '詞?'}${m.unexpected ? '*' : ''}「${m.text}」`) });
  }
  const marks = out.flatMap((o) => o.marks);
  return { out, words: marks.filter((m) => !m.startsWith('壓')).length, soft: marks.filter((m) => m.startsWith('壓')).length };
}

mkdirSync('eval/phase0/rewrite', { recursive: true });
const md = ['# 再說一次：前後對照（TTS 合成語音，走正式 /api/segment 流程）', '', '| 題目 | 第一次：詞／不敢問 | 第二次：詞／不敢問 |', '|---|---|---|'];
const detail: string[] = [];
for (const c of CASES) {
  const a = await runAll(c.topic, c.before, 'before');
  const b = await runAll(c.topic, c.after, 'after');
  md.push(`| ${c.topic} | ${a.words}／${a.soft} | ${b.words}／${b.soft} |`);
  for (const [tag, r] of [['第一次', a], ['第二次', b]] as const) {
    detail.push(`**${c.topic} ${tag}**`, '');
    for (const o of r.out) detail.push(`- ${o.transcript || '（沒聽到）'} → ${o.marks.join('、') || '無標記'}`);
    detail.push('');
  }
}
const text = [...md, '', ...detail].join('\n');
writeFileSync('eval/results/rewrite.md', text + '\n');
console.log(text);
