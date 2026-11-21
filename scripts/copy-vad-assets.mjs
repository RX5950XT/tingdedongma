// Copy VAD model, worklet and onnxruntime wasm into public/vad/ so nothing loads from a CDN (SPEC §5.1).
import { copyFileSync, mkdirSync } from 'node:fs';

const out = 'public/vad';
mkdirSync(out, { recursive: true });
const files = [
  'node_modules/@ricky0123/vad-web/dist/silero_vad_v5.onnx',
  'node_modules/@ricky0123/vad-web/dist/vad.worklet.bundle.min.js',
];
for (const f of files) copyFileSync(f, `${out}/${f.split('/').pop()}`);
console.log(`copied ${files.length} VAD assets to ${out}`);
