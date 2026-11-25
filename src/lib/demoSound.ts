// Demo voice (SPEC §12.3): pre-recorded clips from public/demo/, made by scripts/make-demo-audio.ts.
// No API at run time. One sound switch for the whole demo, shown in the demo banner.
import { DEMO_CLIPS } from '../data/demoClips';

let on = true;
const subs = new Set<() => void>();
let el: HTMLAudioElement | null = null;

export const demoSound = {
  get: () => on,
  set(next: boolean) {
    on = next;
    if (!next) stopClip();
    subs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => void subs.delete(f);
  },
};

/** URL of the pre-recorded clip for this exact text, if there is one. */
export function clipUrl(text: string): string | undefined {
  const file = DEMO_CLIPS[text];
  return file ? `/demo/${file}` : undefined;
}

export function stopClip(): void {
  el?.pause();
}

/** Plays the clip for `text`; resolves when it ends or stops. Resolves false at once when muted, missing or blocked. */
export function playClip(text: string): Promise<boolean> {
  const url = clipUrl(text);
  if (!on || !url) return Promise.resolve(false);
  el ??= new Audio();
  const a = el;
  a.src = url;
  return a.play().then(
    () =>
      new Promise<boolean>((done) => {
        const end = () => {
          a.removeEventListener('ended', end);
          a.removeEventListener('pause', end);
          done(true);
        };
        a.addEventListener('ended', end);
        a.addEventListener('pause', end);
      }),
    () => false,
  );
}
