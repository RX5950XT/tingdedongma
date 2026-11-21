# todo（交接用，≤100 行）

規格：`docs/SPEC.md`（完整需求）｜決策：`docs/DECISIONS.md`｜設計原型：SPEC 開頭的 Design 畫布連結

## 現況
- Phase 0 完成：模型定案（ASR 3.1 Flash Lite、Decisions groundhog-1、TTS Gemini Lite + Leda）。
- Phase 1 已上線（2026-11-22，commit 70dba4b）：首頁 → 出題頁 → 即時雷達 → 簡易報告。
  - 後端：`api/session.ts`（HMAC token）、`api/segment.ts` → `lib/server/segment.ts`（音量閘門 → Gemini 聽寫＋候選 → Decisions 裁判 → 標記）。
  - 前端：`src/state/practice.ts`（麥克風＋VAD＋佇列的 store）、`src/audio/*`、`src/screens/*`。
  - 正式站實測（Playwright 假麥克風，手機尺寸）：每段來回 2.3–2.5 s（冷啟動第一段 4.1 s）；每段約 US$0.0005，30 秒練習約 US$0.004。
- 金鑰：目前是使用者的舊金鑰（無上限、走 BYOK）；專用金鑰卡在 OpenRouter 驗證信，已寄信問客服。

## 待辦
- [ ] 使用者用 iPhone Safari 實測三好題（Phase 1 驗收最後一項）
- [ ] Phase 2：標記不穩定——「身口意」有時沒被提為候選；「其實很簡單」pressure 0.32–0.39、「老師應該教過吧」0.59–0.75 卡在門檻 0.60 附近；做標註集＋eval-decisions.ts 定門檻與中英 instructions
- [ ] 延遲：考慮 `/api/segment` 串流（先回逐字稿、再回標記），對應 SPEC「標記在逐字稿之後淡入」
- [ ] Phase 3：/api/report、TTS、再說一次對照、詞卡、沉默救援、示範模式、限流、模式二
- [ ] 換成有上限的專用金鑰（Vercel env + `.env.local`）

## 本機開發
- `vercel dev` 不會讀 `.env.local`：用 `set -a; . ./.env.local; set +a; vercel dev --listen 3000`。
- 假麥克風測試：Playwright `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`（腳本在 scratchpad，未入庫）。
- 停服務只結束占用 port 的程序（Get-NetTCPConnection -LocalPort 3000）。

## 踩雷
- TypeScript 7.x，`tsc -b` 走 references；伺服器設定在 `tsconfig.server.json`（含 src/content、src/shared）。
- `input_audio.data` 不能加 `data:` 前綴（400）。
- BYOK 時 `usage.cost` = 0，費用在 `usage.cost_details.upstream_inference_cost`。
- Vercel env 用 stdin 傳：`printf '%s' "$v" | vercel env add NAME production`。
- `.env.local` 結尾可能沒有換行，用 `>>` 附加會黏到上一行。
- 靜音／雜訊送進 Gemini 會照抄前文或提示詞範例 → 已加音量閘門與防抄前文。
- React effect 不要寫成 `() => window.scrollTo(...)` 這種有回傳值的箭頭函式（擴充套件可能讓它回傳值 → destroy is not a function）。
