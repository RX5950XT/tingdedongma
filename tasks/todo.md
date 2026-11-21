# todo（交接用，≤100 行）

規格：`docs/SPEC.md`（完整需求）｜決策：`docs/DECISIONS.md`

## 現況
- Phase 0 進行中：骨架（Vite+React+TS+Tailwind v4、`api/health.ts`、`lib/server/*`）已建、build 通過。
- 實測腳本：`npx tsx --env-file=.env.local scripts/phase0.ts` → `eval/results/phase0.md`。

## 待辦
- [ ] 取得 OPENROUTER_API_KEY（放 `.env.local` 與 Vercel env）→ 跑 phase0.ts
- [ ] 依實測結果定 ASR 模型、data: 前綴、Decisions 隱私設定、TTS 模型與聲音 → 寫 DECISIONS
- [ ] Phase 1 主流程

## 踩雷
- TypeScript 是 7.x（原生版），`tsc -b` 走 references；伺服器設定在 `tsconfig.server.json`。
