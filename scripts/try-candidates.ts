// Diagnose proposal stability: how often does the generator propose each key candidate? Not deployed.
// Run: npx tsx --env-file=.env.local scripts/try-candidates.ts [runs]
import { readFileSync } from 'node:fs';
import { listen } from '../lib/server/segment.js';
import type { AudienceId, TopicId } from '../src/content/topics.js';

const runs = Number(process.argv[2] ?? 5);
const clips: [TopicId, AudienceId][] = [['sanhao', 'child'], ['scam', 'parent'], ['busy_today', 'family']];
for (const [i, [topic, audience]] of clips.entries()) {
  const audioBase64 = readFileSync(`eval/phase0/clip${i}.wav`).toString('base64');
  const tally = new Map<string, number>();
  let transcript = '';
  for (let r = 0; r < runs; r++) {
    const h = await listen({ seq: r, topic, audience, audioBase64, context: [] });
    transcript = h.transcript;
    for (const c of h.candidates) tally.set(`${c.type[0]}:${c.text}`, (tally.get(`${c.type[0]}:${c.text}`) ?? 0) + 1);
  }
  console.log(`clip${i} ${transcript}`);
  console.log('  ' + [...tally].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}/${runs}`).join('  '));
}
