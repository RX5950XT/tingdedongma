// Narration for the intro video, read by the app's own TTS model (a different voice from the demo's).
// Run: npx tsx --env-file=.env.local video/narrate.ts → video/build/voice/<id>.wav (existing files are kept)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { config } from '../lib/server/config.js';
import { tts, UpstreamError } from '../lib/server/openrouter.js';
import { pcm16ToWav } from '../lib/server/wav.js';

type Script = { voice: string; style: string; lines: { id: string; text: string }[] };
const script = JSON.parse(readFileSync('video/narration.json', 'utf8')) as Script;
const OUT = 'video/build/voice';

/** TTS bursts hit 429 (see tasks/todo.md); wait and try again a few times. */
async function say(text: string, tries = 4): ReturnType<typeof tts> {
  try {
    return await tts({ model: config.models().tts, input: text, voice: script.voice, response_format: 'pcm', instructions: script.style, provider: { data_collection: 'deny' } }, 60_000);
  } catch (e) {
    if (tries <= 1 || !(e instanceof UpstreamError) || e.status !== 429) throw e;
    await new Promise((r) => setTimeout(r, 8_000));
    return say(text, tries - 1);
  }
}

mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
for (const l of script.lines) {
  const file = `${OUT}/${l.id}.wav`;
  if (only.length ? !only.includes(l.id) : existsSync(file)) continue;
  const r = await say(l.text);
  writeFileSync(file, pcm16ToWav(new Uint8Array(r.audio), 24_000));
  console.log(`${l.id}\t${r.ms} ms\t${(r.audio.byteLength / 48_000).toFixed(2)} s\t${l.text}`);
}
