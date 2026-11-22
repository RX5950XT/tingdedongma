// Per-practice-token budget (SPEC §12.2-3). Counted in function memory: Vercel reuses warm instances, so this
// stops a script hammering one token, but it is not shared across instances. The hard limits are the per-IP
// Vercel Firewall rule and the OpenRouter spend cap; this is the cheap first line (see docs/DECISIONS.md).
type Kind = 'segment' | 'report' | 'tts' | 'followup' | 'describe';

const LIMITS: Record<Kind, number> = {
  segment: Number(process.env.MAX_SEGMENTS_PER_SESSION) || 40,
  report: 8,
  tts: 12,
  followup: 12,
  describe: 8,
};
const MAX_AUDIO_SECONDS = Number(process.env.MAX_AUDIO_SECONDS_PER_SESSION) || 180;
const TTL_MS = 31 * 60 * 1000;
const MAX_TRACKED = 5000;

interface Usage {
  counts: Record<Kind, number>;
  seconds: number;
  until: number;
}
const usage = new Map<string, Usage>();

function prune(now: number): void {
  if (usage.size < MAX_TRACKED) return;
  for (const [id, u] of usage) if (u.until < now) usage.delete(id);
}

/** Record one call; false when this token has used up its budget for `kind` (or its audio seconds). */
export function spend(sessionId: string, kind: Kind, audioSeconds = 0, now = Date.now()): boolean {
  prune(now);
  const u = usage.get(sessionId) ?? { counts: { segment: 0, report: 0, tts: 0, followup: 0, describe: 0 }, seconds: 0, until: now + TTL_MS };
  if (u.counts[kind] >= LIMITS[kind] || u.seconds + audioSeconds > MAX_AUDIO_SECONDS) return false;
  usage.set(sessionId, { counts: { ...u.counts, [kind]: u.counts[kind] + 1 }, seconds: u.seconds + audioSeconds, until: u.until });
  return true;
}
