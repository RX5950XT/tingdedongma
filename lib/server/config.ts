// Server-only config. Values come from Vercel env vars; never shipped to the browser.
function env(name: string, fallback = ''): string {
  return process.env[name]?.trim() || fallback;
}

export const config = {
  apiKey: () => env('OPENROUTER_API_KEY'),
  appUrl: () => env('APP_URL', 'http://localhost:5173'),
  models: () => ({
    asr: env('MODEL_ASR', 'google/gemini-3.1-flash-lite'),
    asrFallback: env('MODEL_ASR_FALLBACK', 'google/gemini-3.5-flash-lite'),
    decider: env('MODEL_DECIDER', 'baseten/bison-1'),
    deciderFallback: env('MODEL_DECIDER_FALLBACK', 'baseten/groundhog-1'),
    report: env('MODEL_REPORT', 'google/gemini-3.5-flash-lite'),
    reportFallback: env('MODEL_REPORT_FALLBACK', 'google/gemini-3.1-flash-lite'),
    tts: env('MODEL_TTS', 'google/gemini-3.8-flash-lite-tts'),
    ttsVoice: env('TTS_VOICE', 'Leda'),
  }),
};
