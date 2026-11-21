// Generate TTS samples for picking a Taiwan-Mandarin voice by ear.
// Run: npx tsx --env-file=.env.local scripts/tts-voices.ts → eval/phase0/voices/
import { mkdirSync, writeFileSync } from 'node:fs';
import { tts, UpstreamError } from '../lib/server/openrouter.js';
import { pcm16ToWav } from '../lib/server/wav.js';

const OUT = 'eval/phase0/voices';
mkdirSync(OUT, { recursive: true });

const TEXT = '三好四給就是做好事、說好話、存好心。像是幫同學撿起掉在地上的鉛筆，就是做好事喔！';
const STYLE_EN =
  'Speak Taiwanese Mandarin with a natural Taiwan accent (台灣國語), like a friendly teacher in Taipei talking to a 9-year-old. Soft, warm, slightly slow. Do not use a Beijing / mainland accent or erhua.';
const STYLE_ZH = '用台灣人講國語的口音（台灣腔，不要捲舌、不要兒化音），像台北的國小老師跟九歲孩子說話，溫柔、親切、速度稍慢。';

type C = { name: string; model: string; voice?: string; format: 'pcm' | 'mp3'; instructions?: string; input?: string };
const CANDIDATES: C[] = [
  { name: '01_flashlite_kore_en', model: 'google/gemini-3.8-flash-lite-tts', voice: 'Kore', format: 'pcm', instructions: STYLE_EN },
  { name: '02_flashlite_leda_en', model: 'google/gemini-3.8-flash-lite-tts', voice: 'Leda', format: 'pcm', instructions: STYLE_EN },
  { name: '03_flash_kore_en', model: 'google/gemini-3.8-flash-tts', voice: 'Kore', format: 'pcm', instructions: STYLE_EN },
  { name: '04_flash_aoede_zh', model: 'google/gemini-3.8-flash-tts', voice: 'Aoede', format: 'pcm', instructions: STYLE_ZH },
  { name: '05_flash_puck_en', model: 'google/gemini-3.8-flash-tts', voice: 'Puck', format: 'pcm', instructions: STYLE_EN },
  { name: '06_pro25_kore_en', model: 'google/gemini-2.5-pro-tts', voice: 'Kore', format: 'pcm', instructions: STYLE_EN },
  { name: '07_fish_s21pro', model: 'fish-audio/s2.1-pro', format: 'mp3', input: `(台灣口音，溫柔親切) ${TEXT}` },
  { name: '08_seed_audio', model: 'bytedance-seed/seed-audio-1-0', format: 'mp3', instructions: STYLE_ZH },
  { name: '09_eleven_v3_alice', model: 'elevenlabs/eleven-v3', voice: 'alice', format: 'mp3' },
];

for (const c of CANDIDATES) {
  try {
    const r = await tts({
      model: c.model,
      input: c.input ?? TEXT,
      ...(c.voice ? { voice: c.voice } : {}),
      response_format: c.format,
      ...(c.instructions ? { instructions: c.instructions } : {}),
      provider: { data_collection: 'deny' },
    });
    const bytes = new Uint8Array(r.audio);
    const pcm = c.format === 'pcm' || r.contentType.includes('pcm');
    writeFileSync(`${OUT}/${c.name}.${pcm ? 'wav' : 'mp3'}`, pcm ? pcm16ToWav(bytes, 24_000) : bytes);
    console.log(`${c.name}\tOK\t${r.ms} ms\t${r.contentType}`);
  } catch (e) {
    console.log(`${c.name}\t✗\t${e instanceof UpstreamError ? `${e.status} ${e.message.slice(0, 160)}` : String(e)}`);
  }
}
