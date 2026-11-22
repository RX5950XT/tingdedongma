// Microphone + Silero VAD (SPEC §5.1). Model + worklet come from /vad/ (copied at build), ort from Vite assets; never a CDN.
// Long utterances are force-cut: after MAX_SEGMENT_MS we cut at the next short pause (QUIET_FRAMES quiet frames
// in a row, ~0.25 s: a clause break, not the short 、 between listed syllables), or at HARD_MAX_MS.
import { MicVAD } from '@ricky0123/vad-web';
import ortMjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import ortWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

export const MAX_SEGMENT_MS = 5000;
const HARD_MAX_MS = 8000;
const QUIET_FRAMES = 8;
const PAD_MS = 400;
const MIN_TAIL_MS = 300;
/** Same floor as the server: quieter chunks are silence/noise and would only make the model guess. */
export const MIN_RMS = 0.008;

function rms(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.max(1, samples.length));
}
const FRAME_SAMPLES = 512; // Silero v5 at 16 kHz
const MS_PER_FRAME = FRAME_SAMPLES / 16;

export interface MicCallbacks {
  onSpeechStart: () => void;
  onSpeechEnd: () => void;
  onSegment: (samples: Float32Array) => void;
}

export interface Mic {
  analyser: AnalyserNode;
  context: AudioContext;
  start: () => Promise<void>;
  /** Flush any speech in progress, then stop listening. */
  stop: () => Promise<void>;
  destroy: () => Promise<void>;
}

function concat(frames: Float32Array[]): Float32Array {
  const out = new Float32Array(frames.reduce((n, f) => n + f.length, 0));
  let o = 0;
  for (const f of frames) {
    out.set(f, o);
    o += f.length;
  }
  return out;
}

/** `context` must be created synchronously inside the click handler (iOS Safari). */
export async function openMic(context: AudioContext, cb: MicCallbacks): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const analyser = context.createAnalyser();
  analyser.fftSize = 256;
  context.createMediaStreamSource(stream).connect(analyser);

  const padFrames = Math.ceil(PAD_MS / MS_PER_FRAME);
  let ring: Float32Array[] = [];
  let acc: Float32Array[] | null = null;
  let sentSamples = 0;
  let quiet = 0;

  const emit = (samples: Float32Array) => {
    if (samples.length >= MIN_TAIL_MS * 16 && rms(samples) >= MIN_RMS) cb.onSegment(samples);
  };

  const vad = await MicVAD.new({
    model: 'v5',
    baseAssetPath: '/vad/',
    onnxWASMBasePath: '/vad/',
    audioContext: context,
    getStream: async () => stream,
    pauseStream: async () => undefined,
    resumeStream: async () => stream,
    startOnLoad: false,
    redemptionMs: 700,
    minSpeechMs: 300,
    preSpeechPadMs: PAD_MS,
    submitUserSpeechOnPause: true,
    ortConfig: (ort) => {
      ort.env.wasm.numThreads = 1;
      // Self-hosted via Vite asset URLs (works in dev pre-bundling and in the build; no CDN).
      ort.env.wasm.wasmPaths = { mjs: ortMjs, wasm: ortWasm };
    },
    onFrameProcessed: (probs, frame) => {
      if (!acc) {
        ring.push(frame);
        if (ring.length > padFrames + 1) ring.shift();
        return;
      }
      acc.push(frame);
      quiet = probs.isSpeech < 0.25 ? quiet + 1 : 0;
      const ms = acc.length * MS_PER_FRAME;
      if (ms >= HARD_MAX_MS || (ms >= MAX_SEGMENT_MS && quiet >= QUIET_FRAMES)) {
        const chunk = concat(acc);
        sentSamples += chunk.length;
        acc = [];
        quiet = 0;
        emit(chunk);
      }
    },
    onSpeechStart: () => {
      acc = ring;
      ring = [];
      sentSamples = 0;
      cb.onSpeechStart();
    },
    onSpeechEnd: (audio) => {
      emit(sentSamples ? audio.subarray(Math.min(sentSamples, audio.length)) : audio);
      acc = null;
      sentSamples = 0;
      cb.onSpeechEnd();
    },
    onVADMisfire: () => {
      acc = null;
      sentSamples = 0;
      cb.onSpeechEnd();
    },
  });

  return {
    analyser,
    context,
    start: async () => {
      if (context.state !== 'running') await context.resume();
      await vad.start();
    },
    stop: () => vad.pause(),
    destroy: async () => {
      await vad.destroy();
      stream.getTracks().forEach((t) => t.stop());
      await context.close().catch(() => undefined);
    },
  };
}
