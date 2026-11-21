// Run the /api/segment pipeline on the Phase 0 clips (no HTTP). Run: npx tsx --env-file=.env.local scripts/try-segment.ts
import { readFileSync } from 'node:fs';
import { runSegment } from '../lib/server/segment.js';
import type { TopicId, AudienceId } from '../src/content/topics.js';

const clips: [TopicId, AudienceId][] = [['sanhao', 'child'], ['scam', 'parent'], ['busy_today', 'family']];
for (const [i, [topic, audience]] of clips.entries()) {
  const audioBase64 = readFileSync(`eval/phase0/clip${i}.wav`).toString('base64');
  const r = await runSegment({ seq: i, topic, audience, audioBase64, context: [] });
  console.log(JSON.stringify({ ...r, marks: r.marks.map((m) => `${m.kind}${m.unexpected ? '*' : ''}「${m.text}」${m.probability.toFixed(2)}→${m.alternatives[0]}`) }, null, 1));
}
