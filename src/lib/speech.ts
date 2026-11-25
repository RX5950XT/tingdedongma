// Play "what the listener heard" (SPEC §4.4-3). One shared <audio>; clips cached per text for this page load.
// iOS Safari only lets an element play from a tap, so the tap first plays a silent clip on the same element
// (unlocking it) and the real clip is swapped in once it has downloaded. Demo texts use their pre-recorded clip.
import { postTts } from '../api/client';
import { clipUrl } from './demoSound';

const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
const cache = new Map<string, string>();
let el: HTMLAudioElement | null = null;

function player(): HTMLAudioElement {
  el ??= new Audio();
  return el;
}

export function stopSpeech(): void {
  el?.pause();
}

/** Call from a click handler. Resolves when playback ends; rejects when the clip could not be made or played. */
export async function speak(text: string, onStart?: () => void): Promise<void> {
  const a = player();
  let url = cache.get(text) ?? clipUrl(text);
  if (!url) {
    a.src = SILENT;
    void a.play().catch(() => undefined);
    url = URL.createObjectURL(await postTts(text));
    cache.set(text, url);
  }
  a.src = url;
  await a.play();
  onStart?.();
  await new Promise<void>((done) => {
    const end = () => {
      a.removeEventListener('ended', end);
      a.removeEventListener('pause', end);
      done();
    };
    a.addEventListener('ended', end);
    a.addEventListener('pause', end);
  });
}

/** Join "heard" sentences for one clip, whole sentences only, within the 300-character API limit. */
export function speechText(sentences: string[], max = 300): string {
  let out = '';
  for (const s of sentences) {
    if ([...out].length + [...s].length > max) break;
    out += s;
  }
  return out;
}
