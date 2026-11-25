// SPEC §13.2: compare decision models × instruction language on eval/labeled.jsonl, then calibrate thresholds.
// Run: npx tsx --env-file=.env.local scripts/eval-decisions.ts [model,model...] [zh,en,zh2]
// Writes eval/results/decisions.md and eval/results/decisions-raw.json. Not deployed.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { decisions, noulOf } from '../lib/server/openrouter.js';
import { decisionState, QUESTION_SETS } from '../lib/server/prompts.js';
import { THRESHOLDS } from '../lib/server/thresholds.js';
import { AUDIENCES, TOPICS, type AudienceId, type TopicId } from '../src/content/topics.js';

interface Item {
  audience: AudienceId;
  topic: TopicId;
  sentence: string;
  candidate: string;
  type: 'term' | 'phrase';
  label_not_understand?: number;
  label_adult_jargon?: number;
  label_pressure?: number;
}
type SetId = keyof typeof QUESTION_SETS;
interface Probs {
  pNot?: number | null;
  adult?: number | null;
  pressure?: number | null;
}
interface Group {
  key: string;
  audience: AudienceId;
  topic: TopicId;
  sentence: string;
  items: number[];
}

// google/gemini-decision-1 was also tried: this account's privacy settings ignore its only provider (404).
const DEFAULT_MODELS = ['baseten/groundhog-1', 'liquid/d1.2-ultra', 'baseten/bison-1'];
const models = process.argv[2]?.split(',') ?? DEFAULT_MODELS;
const sets = (process.argv[3]?.split(',') ?? ['zh', 'en', 'zh2', 'mix']) as SetId[];
const items: Item[] = readFileSync('eval/labeled.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l));

const groups: Group[] = [];
items.forEach((it, i) => {
  const key = `${it.audience}|${it.topic}|${it.sentence}`;
  const g = groups.find((x) => x.key === key) ?? groups[groups.push({ key, audience: it.audience, topic: it.topic, sentence: it.sentence, items: [] }) - 1];
  g.items.push(i);
});

async function pool<T>(jobs: (() => Promise<T>)[], n: number): Promise<T[]> {
  const out: T[] = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < jobs.length) {
        const i = next++;
        out[i] = await jobs[i]();
      }
    }),
  );
  return out;
}

interface RunResult {
  probs: Probs[];
  ms: number[];
  cost: number;
  failures: number;
  missing: number;
}

async function runOnce(model: string, set: SetId): Promise<RunResult> {
  const q = QUESTION_SETS[set];
  const probs: Probs[] = items.map(() => ({}));
  const ms: number[] = [];
  let cost = 0;
  let failures = 0;
  let missing = 0;
  await pool(
    groups.map((g) => async () => {
      const questions: Record<string, unknown> = {};
      g.items.forEach((i, k) => {
        const it = items[i];
        if (it.type === 'term') {
          questions[`t${k}_understand`] = q.understand(it.candidate);
          questions[`t${k}_adultjargon`] = q.adultJargon(it.candidate);
        } else questions[`p${k}_pressure`] = q.pressure(it.candidate);
      });
      try {
        const body = { model, state: decisionState(AUDIENCES[g.audience].description, TOPICS[g.topic].title, g.sentence), questions, provider: { data_collection: 'deny' } };
        // Some providers rate-limit bursts (429); retry twice with a pause instead of losing the group.
        const r = await decisions(body, 20_000)
          .catch(() => new Promise((ok) => setTimeout(ok, 2000)).then(() => decisions(body, 20_000)))
          .catch(() => new Promise((ok) => setTimeout(ok, 5000)).then(() => decisions(body, 20_000)));
        ms.push(r.ms);
        cost += r.cost;
        g.items.forEach((i, k) => {
          if (items[i].type === 'term') {
            const u = noulOf(r.answers, `t${k}_understand`);
            probs[i] = { pNot: u === null ? null : 1 - u, adult: noulOf(r.answers, `t${k}_adultjargon`) };
            if (u === null) missing++;
          } else {
            probs[i] = { pressure: noulOf(r.answers, `p${k}_pressure`) };
            if (probs[i].pressure === null) missing++;
          }
        });
      } catch (e) {
        failures++;
        console.error(`  ${model} ${set}: ${e instanceof Error ? e.message.slice(0, 120) : e}`);
      }
    }),
    3,
  );
  return { probs, ms, cost, failures, missing };
}

// ---------- metrics ----------
function auc(scores: number[], labels: number[]): number {
  const pos = scores.filter((_, i) => labels[i] === 1);
  const neg = scores.filter((_, i) => labels[i] === 0);
  if (!pos.length || !neg.length) return NaN;
  let s = 0;
  for (const p of pos) for (const n of neg) s += p > n ? 1 : p === n ? 0.5 : 0;
  return s / (pos.length * neg.length);
}
const brier = (s: number[], l: number[]) => s.reduce((a, x, i) => a + (x - l[i]) ** 2, 0) / s.length;
function prf(pred: boolean[], l: number[]) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  pred.forEach((p, i) => (p ? (l[i] ? tp++ : fp++) : l[i] ? fn++ : tn++));
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  return { precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0, acc: (tp + tn) / pred.length, fp, fn };
}
const pct = (xs: number[], q: number) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))] : NaN);
const f = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');

type Task = 'understand' | 'adult' | 'pressure';
function series(probs: Probs[], task: Task) {
  const idx = items.map((_, i) => i).filter((i) => (task === 'pressure' ? items[i].type === 'phrase' : items[i].type === 'term'));
  const s: number[] = [], l: number[] = [], th: number[] = [], at: number[] = [];
  for (const i of idx) {
    const p = task === 'understand' ? probs[i].pNot : task === 'adult' ? probs[i].adult : probs[i].pressure;
    if (p === null || p === undefined) continue;
    s.push(p);
    l.push((task === 'understand' ? items[i].label_not_understand : task === 'adult' ? items[i].label_adult_jargon : items[i].label_pressure)!);
    const t = THRESHOLDS[items[i].audience];
    th.push(task === 'understand' ? t.dashed : task === 'adult' ? 0.5 : t.pressure);
    at.push(i);
  }
  return { s, l, th, at };
}

function maxDiff(a: Probs[], b: Probs[]): number {
  let m = 0;
  a.forEach((x, i) => {
    for (const k of ['pNot', 'adult', 'pressure'] as const) {
      const u = x[k], v = b[i][k];
      if (typeof u === 'number' && typeof v === 'number') m = Math.max(m, Math.abs(u - v));
    }
  });
  return m;
}

// ---------- main ----------
interface ConfigResult {
  model: string;
  set: SetId;
  run1: RunResult;
  run2: RunResult;
}
const results: ConfigResult[] = [];
for (const model of models) {
  for (const set of sets) {
    process.stdout.write(`${model} × ${set} … `);
    const run1 = await runOnce(model, set);
    const run2 = await runOnce(model, set);
    results.push({ model, set, run1, run2 });
    console.log(`fail ${run1.failures + run2.failures}, missing ${run1.missing}, p50 ${pct(run1.ms, 0.5)} ms`);
  }
}

const lines: string[] = [];
lines.push('# Decisions 模型比較（SPEC §13.2）', '');
lines.push(`資料：\`eval/labeled.jsonl\` ${items.length} 筆（term ${items.filter((i) => i.type === 'term').length}、phrase ${items.filter((i) => i.type === 'phrase').length}），${groups.length} 個句子，每句一個請求問完所有題目（同正式環境）。每組設定跑兩次算決定性。`);
lines.push('標籤由開發用 AI 助理依 SPEC 的聽眾描述擬定，未經多人標註；數字用來比較模型與定門檻，不是絕對準確率。', '');
lines.push('門檻：term 用該聽眾 `dashed`（是否標記）；pressure 用該聽眾 `pressure`；adult 用 0.5。', '');
lines.push('| 模型 | 指示語言 | 聽不懂 AUC | 聽不懂 F1 | 聽不懂 Brier | 不敢問 AUC | 不敢問 F1 | 不敢問 Brier | 大人術語 AUC | 缺答 | 兩次最大差 | p50 / p95 ms | 每 100 筆 US$ |');
lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
const summary: { model: string; set: SetId; score: number }[] = [];
for (const r of results) {
  const u = series(r.run1.probs, 'understand');
  const p = series(r.run1.probs, 'pressure');
  const a = series(r.run1.probs, 'adult');
  const uf = prf(u.s.map((x, i) => x >= u.th[i]), u.l);
  const pf = prf(p.s.map((x, i) => x >= p.th[i]), p.l);
  const uAuc = auc(u.s, u.l), pAuc = auc(p.s, p.l);
  summary.push({ model: r.model, set: r.set, score: (uAuc + pAuc) / 2 });
  const ms = [...r.run1.ms, ...r.run2.ms];
  lines.push(
    `| ${r.model} | ${r.set} | ${f(uAuc)} | ${f(uf.f1)} | ${f(brier(u.s, u.l))} | ${f(pAuc)} | ${f(pf.f1)} | ${f(brier(p.s, p.l))} | ${f(auc(a.s, a.l))} | ${r.run1.missing + r.run1.failures * 3} | ${f(maxDiff(r.run1.probs, r.run2.probs), 3)} | ${pct(ms, 0.5)} / ${pct(ms, 0.95)} | ${f((r.run1.cost / items.length) * 100, 5)} |`,
  );
}

summary.sort((a, b) => b.score - a.score);
// CALIBRATE=model:set pins the configuration used for the threshold scan (default: best average AUC).
const [calModel, calSet] = (process.env.CALIBRATE ?? `${summary[0].model}:${summary[0].set}`).split(':');
const best = results.find((r) => r.model === calModel && r.set === calSet) ?? results.find((r) => r.model === summary[0].model && r.set === summary[0].set)!;
lines.push('', `## 校準用設定：${best.model} × ${best.set}（AUC 平均最高：${summary[0].model} × ${summary[0].set}，${f(summary[0].score, 3)}）`, '');

function scan(task: Task) {
  const { s, l } = series(best.run1.probs, task);
  const rows: string[] = [];
  let pick = { t: 0, f1: -1, precision: 0 };
  for (let t = 0.3; t <= 0.91; t += 0.05) {
    const m = prf(s.map((x) => x >= t), l);
    rows.push(`| ${t.toFixed(2)} | ${f(m.precision)} | ${f(m.recall)} | ${f(m.f1)} | ${m.fp} | ${m.fn} |`);
    // Conservative tie-break (SPEC §8.3): prefer the higher threshold within 0.02 F1.
    if (m.f1 > pick.f1 + 0.02 || (Math.abs(m.f1 - pick.f1) <= 0.02 && m.precision >= pick.precision)) pick = { t, f1: m.f1, precision: m.precision };
  }
  return { rows, pick };
}
for (const [task, name] of [['understand', '聽不懂（pNot，是否標記）'], ['pressure', '不敢問／被唸']] as const) {
  const { rows, pick } = scan(task);
  lines.push(`### ${name}`, '', '| 門檻 | precision | recall | F1 | 誤標 | 漏標 |', '|---|---|---|---|---|---|', ...rows, '', `建議門檻：**${pick.t.toFixed(2)}**（F1 ${f(pick.f1)}）`, '');
}

// Per-item disagreements of the best config, for reading.
lines.push('### 此設定在目前門檻下與標籤不一致的項目', '', '| 聽眾 | 候選 | 類型 | 標籤 | 機率 |', '|---|---|---|---|---|');
items.forEach((it, i) => {
  const pr = best.run1.probs[i];
  const v = it.type === 'term' ? pr.pNot : pr.pressure;
  const lab = it.type === 'term' ? it.label_not_understand : it.label_pressure;
  const th = it.type === 'term' ? THRESHOLDS[it.audience].dashed : THRESHOLDS[it.audience].pressure;
  if (typeof v === 'number' && (v >= th ? 1 : 0) !== lab) lines.push(`| ${it.audience} | ${it.candidate} | ${it.type} | ${lab} | ${v.toFixed(2)} |`);
});

mkdirSync('eval/results', { recursive: true });
writeFileSync('eval/results/decisions.md', lines.join('\n') + '\n');
writeFileSync('eval/results/decisions-raw.json', JSON.stringify(results.map((r) => ({ model: r.model, set: r.set, probs: r.run1.probs, probs2: r.run2.probs, ms: r.run1.ms.concat(r.run2.ms), cost: r.run1.cost })), null, 0));
console.log(lines.join('\n'));
