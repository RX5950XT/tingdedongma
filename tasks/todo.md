# todo（交接用，≤100 行）

規格：`docs/SPEC.md`（完整需求）｜決策：`docs/DECISIONS.md`

## 現況
- Phase 0 完成（2026-11-22）：模型定案寫在 DECISIONS；實測表 `eval/results/phase0.md`；正式站 `/api/health?deep=1` 200。
- 目前 `OPENROUTER_API_KEY` 是使用者的舊金鑰（無消費上限、走 BYOK）；專用金鑰「聽得懂嗎」卡在 OpenRouter 驗證信收不到，已寄信問客服，等回覆後換掉。

## 待辦
- [ ] Phase 1 主流程（出題頁 → VAD → `/api/segment` → 即時雷達 → 簡易報告），動 UI 前先跑 ui-craft / motion-craft
- [ ] Phase 2 校準：「其實很簡單」pressure 只有 0.32–0.39（門檻 0.60）
- [ ] 換成有上限的專用金鑰（Vercel env + `.env.local`）

## 踩雷
- TypeScript 是 7.x（原生版），`tsc -b` 走 references；伺服器設定在 `tsconfig.server.json`。
- `input_audio.data` 不能加 `data:` 前綴（400）。
- BYOK 時 `usage.cost` = 0，費用在 `usage.cost_details.upstream_inference_cost`。
- Vercel env 用 stdin 傳：`printf '%s' "$v" | vercel env add NAME production`。
