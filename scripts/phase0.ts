// Phase 0 probe (SPEC §15): TTS voices, ASR format/schema/latency, Decisions privacy flag.
// Run: npx tsx --env-file=.env.local scripts/phase0.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { chat, decisions, tts, UpstreamError } from '../lib/server/openrouter.js';
import { toTaiwan } from '../lib/server/opencc.js';
import { decisionQuestions, decisionState, SEGMENT_SYSTEM, segmentUserText } from '../lib/server/prompts.js';
import { SEGMENT_JSON_SCHEMA, SegmentOutput, parseJson } from '../lib/server/schemas.js';
import { pcm16ToWav } from '../lib/server/wav.js';
import { AUDIENCES, TOPICS, type TopicId } from '../src/content/topics.js';

const OUT = 'eval/phase0';
mkdirSync(OUT, { recursive: true });
const md: string[] = ['# Phase 0 實測結果', '', `時間：${new Date().toISOString()}`, ''];

const CLIPS: { topic: TopicId; text: string }[] = [
  { topic: 'sanhao', text: '三好四給其實很簡單，就是身口意的實踐。這個你們老師應該教過吧？' },
  { topic: 'scam', text: '媽，那個 LINE 群組的投資老師是詐騙，他們的話術就是要騙你的個資跟驗證碼。' },
  { topic: 'busy_today', text: '我今天在評審一場 AI 比賽，大家用大型語言模型做 App，還有即時語音辨識。' },
];

const errMsg = (e: unknown) => (e instanceof UpstreamError ? `${e.status} ${e.message.slice(0, 120)}` : String(e));

/** 24 kHz → 16 kHz linear resample of s16le mono PCM (test clips should match production format). */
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

// ---------- 1. TTS ----------
const TTS_CANDIDATES = [
  { model: 'google/gemini-3.8-flash-lite-tts', voice: 'Kore', format: 'pcm' },
  { model: 'google/gemini-3.8-flash-lite-tts', voice: 'Kore', format: 'mp3' },
  { model: 'microsoft/mai-voice-2.1-flash', voice: 'zh-CN-Mei:MAI-Voice-2.1-Flash', format: 'mp3' },
  { model: 'qwen/qwen-audio-3.0-tts-flash', voice: 'longanhuan_v3.6', format: 'mp3' },
];
const TTS_STYLE = '用臺灣口音的國語，語氣自然、溫和，速度稍慢。';

async function probeTts() {
  md.push('## 1. TTS', '', '| 模型 | voice | 格式 | 結果 | 延遲 ms | bytes | content-type |', '|---|---|---|---|---|---|---|');
  for (const c of TTS_CANDIDATES) {
    try {
      const r = await tts({
        model: c.model,
        input: '三好四給其實很簡單，就是嗯……的嗯……。',
        voice: c.voice,
        response_format: c.format,
        instructions: TTS_STYLE,
        provider: { data_collection: 'deny' },
      });
      const bytes = new Uint8Array(r.audio);
      const name = `${OUT}/tts_${c.model.replace(/\W+/g, '_')}.${c.format === 'pcm' ? 'wav' : 'mp3'}`;
      writeFileSync(name, c.format === 'pcm' ? pcm16ToWav(bytes, 24_000) : bytes);
      md.push(`| ${c.model} | ${c.voice} | ${c.format} | OK | ${r.ms} | ${bytes.length} | ${r.contentType} |`);
    } catch (e) {
      md.push(`| ${c.model} | ${c.voice} | ${c.format} | ✗ ${errMsg(e)} | | | |`);
    }
  }
  md.push('');
}

// ---------- 2. Test clips (synthetic speech; real recordings come in §13.1) ----------
async function makeClips(): Promise<string[]> {
  const out: string[] = [];
  for (const [i, c] of CLIPS.entries()) {
    const r = await tts({ model: 'google/gemini-3.8-flash-lite-tts', input: c.text, voice: 'Puck', response_format: 'pcm', instructions: TTS_STYLE });
    const wav = pcm16ToWav(resample24to16(new Uint8Array(r.audio)), 16_000);
    writeFileSync(`${OUT}/clip${i}.wav`, wav);
    out.push(Buffer.from(wav).toString('base64'));
    console.log(`clip${i}: ${(wav.length / 32_000).toFixed(1)} s, ${wav.length} bytes`);
  }
  return out;
}

// ---------- 3. ASR ----------
async function asrOnce(model: string, b64: string, clipIdx: number, dataUrl: boolean) {
  const clip = CLIPS[clipIdx];
  const r = await chat({
    model,
    messages: [
      { role: 'system', content: SEGMENT_SYSTEM },
      {
        role: 'user',
        content: [
          { type: 'text', text: segmentUserText(AUDIENCES[clip.topic === 'sanhao' ? 'child' : clip.topic === 'scam' ? 'parent' : 'family'].description, TOPICS[clip.topic].title, []) },
          { type: 'input_audio', input_audio: { data: dataUrl ? `data:audio/wav;base64,${b64}` : b64, format: 'wav' } },
        ],
      },
    ],
    response_format: { type: 'json_schema', json_schema: { name: 'segment', strict: true, schema: SEGMENT_JSON_SCHEMA } },
    temperature: 0,
    max_tokens: 800,
    provider: { data_collection: 'deny' },
  });
  const parsed = SegmentOutput.safeParse(parseJson(r.content));
  if (!parsed.success) throw new Error(`schema mismatch: ${r.content.slice(0, 120)}`);
  const t = parsed.data.transcript;
  const tw = toTaiwan(t);
  const diff = [...t].filter((ch, i) => ch !== [...tw][i]).length;
  return { ...r, out: parsed.data, simplifiedDiff: diff };
}

async function probeAsr(clips: string[]) {
  md.push('## 2. ASR + 候選（json_schema strict）', '', '| 模型 | data: 前綴 | 片段 | 結果 | 延遲 ms | 成本 USD | opencc 改字數 | 候選數 | 逐字稿 |', '|---|---|---|---|---|---|---|---|---|');
  const detail: string[] = [];
  for (const model of ['google/gemini-3.5-flash-lite', 'google/gemini-3.1-flash-lite']) {
    for (const dataUrl of [false, true]) {
      for (let i = 0; i < clips.length; i++) {
        try {
          const r = await asrOnce(model, clips[i], i, dataUrl);
          md.push(`| ${model} | ${dataUrl ? '有' : '無'} | ${i} | OK | ${r.ms} | ${r.cost.toFixed(6)} | ${r.simplifiedDiff} | ${r.out.candidates.length} | ${r.out.transcript} |`);
          if (!dataUrl) detail.push(`- **${model} / clip${i}**：${r.out.candidates.map((c) => `${c.type}「${c.text}」→${c.alternatives.join('／')}`).join('；')}`);
        } catch (e) {
          md.push(`| ${model} | ${dataUrl ? '有' : '無'} | ${i} | ✗ ${errMsg(e)} | | | | | |`);
        }
      }
    }
  }
  md.push('', '### 候選明細（無前綴）', '', ...detail, '');

  // models[] fallback array accepted?
  try {
    const r = await chat({
      models: ['google/gemini-3.5-flash-lite', 'google/gemini-3.1-flash-lite'],
      messages: [{ role: 'user', content: '回答「好」' }],
      max_tokens: 5,
      provider: { data_collection: 'deny' },
    });
    md.push(`- \`models\` fallback 陣列：OK（實際用 ${r.model}，${r.ms} ms）`, '');
  } catch (e) {
    md.push(`- \`models\` fallback 陣列：✗ ${errMsg(e)}`, '');
  }
}

// ---------- 4. Decisions ----------
async function probeDecisions() {
  md.push('## 3. Decisions', '', '| 模型 | data_collection:deny | 結果 | 延遲 ms | 成本 USD | 實踐 pNot | 身口意 pNot | 身口意 adult | 其實很簡單 pressure | 老師應該教過吧 pressure | 喜歡 pNot（負例） |', '|---|---|---|---|---|---|---|---|---|---|---|');
  const body = (model: string, privacy: boolean) => ({
    model,
    state: decisionState(AUDIENCES.child.description, TOPICS.sanhao.title, '三好四給其實很簡單，就是身口意的實踐。這個你們老師應該教過吧？我很喜歡幫助別人。'),
    questions: {
      t0_understand: decisionQuestions.understand('實踐'),
      t1_understand: decisionQuestions.understand('身口意'),
      t1_adultjargon: decisionQuestions.adultJargon('身口意'),
      p0_pressure: decisionQuestions.pressure('其實很簡單'),
      p1_pressure: decisionQuestions.pressure('你們老師應該教過吧'),
      t2_understand: decisionQuestions.understand('喜歡'),
    },
    ...(privacy ? { provider: { data_collection: 'deny' } } : {}),
  });
  const n = (a: Record<string, unknown>, k: string, inv = false) => {
    const v = a[k] as { type?: string; noul?: number } | undefined;
    return v?.type === 'noul' && typeof v.noul === 'number' ? (inv ? 1 - v.noul : v.noul).toFixed(3) : `(${v?.type ?? '缺'})`;
  };
  for (const model of ['baseten/groundhog-1', 'liquid/d1.2-ultra', 'baseten/bison-1']) {
    for (const privacy of [true, false]) {
      try {
        const r = await decisions(body(model, privacy), 15_000);
        const a = r.answers as Record<string, unknown>;
        md.push(`| ${model} | ${privacy ? '有' : '無'} | OK | ${r.ms} | ${r.cost.toFixed(7)} | ${n(a, 't0_understand', true)} | ${n(a, 't1_understand', true)} | ${n(a, 't1_adultjargon')} | ${n(a, 'p0_pressure')} | ${n(a, 'p1_pressure')} | ${n(a, 't2_understand', true)} |`);
      } catch (e) {
        md.push(`| ${model} | ${privacy ? '有' : '無'} | ✗ ${errMsg(e)} | | | | | | | | |`);
      }
    }
  }
  md.push('');
}

await probeTts();
const clips = await makeClips();
await probeAsr(clips);
await probeDecisions();
mkdirSync('eval/results', { recursive: true });
writeFileSync('eval/results/phase0.md', md.join('\n'));
console.log(md.join('\n'));
