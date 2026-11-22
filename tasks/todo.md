# todo（交接用，≤100 行）

規格：`docs/SPEC.md`｜決策：`docs/DECISIONS.md`｜產品：`PRODUCT.md`｜視覺：`DESIGN.md`（教室掛圖風格）

## 現況
- Phase 0 完成：ASR 3.1 Flash Lite、TTS Gemini Lite + Leda。
- Phase 1 上線：首頁 → 出題頁 → 即時雷達 → 簡易報告。正式站每段來回 2.3–2.5 s；30 秒練習約 US$0.004。
- 介面改版（2026-11-22）：手機／筆電各自排版、自由模式（自選聽眾＋自填題目）、Logo 重畫、拿掉 Logo 下副標。
  - 替代說法用 `Annotated` 標在詞上方；「聽到的」用田字格空格（`HeardText`）。
  - 字型 Huninn 自架，字型分塊不內嵌（`vite.config.ts`）。
- Phase 2 完成：
  - 決策模型 `baseten/bison-1` ＋ mix 題目（詞用英文、壓力題用聽眾角度中文）；門檻已校準（`thresholds.ts`）。
  - `lib/server/lexicon.ts`：固定候選清單補 Gemini 漏提的詞（如「身、口、意」），仍由裁判決定。
  - 結果：`eval/results/decisions.md`（模型比較＋門檻掃描）、`eval/results/rewrite.md`（前後對照）。
  - 三好預設講稿連跑 3 次結果相同：其實很簡單（壓）、身口意（詞）、實踐（詞，你可能沒想到的）、老師應該教過吧（壓）。
- 金鑰：目前是使用者的舊金鑰（無上限、BYOK）；專用金鑰卡在 OpenRouter 驗證信，已寄信問客服。

## 待辦
- [ ] 使用者用 iPhone Safari 實測（Phase 1 驗收最後一項）
- [ ] 延遲：考慮 `/api/segment` 串流（先回逐字稿、再回標記）
- [ ] 強制切段的句子在字幕上接成同一行（SPEC §5.1，目前會斷在句中）
- [ ] Phase 3：/api/report、TTS、再說一次對照、詞卡、沉默救援、示範模式、限流、模式二
- [ ] 換成有上限的專用金鑰（Vercel env + `.env.local`）

## 本機開發
- `vercel dev` 不會讀 `.env.local`：用 `set -a; . ./.env.local; set +a; vercel dev --listen 3000`。
- 假麥克風 e2e：Playwright `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`（腳本在 scratchpad，未入庫）。
- 評估：`npx tsx --env-file=.env.local scripts/eval-decisions.ts`（`CALIBRATE=baseten/bison-1:mix` 指定校準設定）；`scripts/try-rewrite.ts`（前後對照）；`scripts/try-candidates.ts`（提案穩定度）。
- 停服務只結束占用 port 的程序（Get-NetTCPConnection -LocalPort 3000）。

## 踩雷
- TypeScript 7.x，`tsc -b` 走 references；伺服器設定在 `tsconfig.server.json`（含 src/content、src/shared）。
- `input_audio.data` 不能加 `data:` 前綴（400）。
- BYOK 時 `usage.cost` = 0，費用在 `usage.cost_details.upstream_inference_cost`。
- Vercel env 用 stdin 傳：`printf '%s' "$v" | vercel env add NAME production`。
- `.env.local` 結尾可能沒有換行，用 `>>` 附加會黏到上一行。
- 靜音／雜訊送進 Gemini 會照抄前文或提示詞範例 → 已加音量閘門與防抄前文。
- React effect 不要寫成 `() => window.scrollTo(...)` 這種有回傳值的箭頭函式。
- 原生 `<ruby>` 注解比詞寬時會撐開詞的間距 → 用 `Annotated`。
- bison-1 與 TTS 突發請求會 429：評估腳本已降併發並重試。
- tsx 跑 scratchpad 的 .mts 要用 `file:///D:/...` 匯入路徑。
