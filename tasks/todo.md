# todo（交接用，≤100 行）

規格：`docs/SPEC.md`｜決策：`docs/DECISIONS.md`｜產品：`docs/PRODUCT.md`｜視覺：`DESIGN.md`（教室掛圖風格）｜說明：`README.md`

## 現況（2026-11-22）
- Phase 0–3 完成並上線 https://tingdedongma.vercel.app 。
- 畫面：首頁（分頁「挑一題／自己出題」）→ 出題頁 → 即時雷達 → 報告 → 再說一次 → 前後對照；詞卡；模式二（說給看不見的人聽）；示範模式。
- 返回：每頁 `TopBar`；`App.tsx` 的 `parentOf` 決定上一頁，home 之上固定留一筆 history，Android 返回手勢不會直接離開網站。
- 自由模式：聽眾可選預設或自己寫（audience `custom`＋`audienceText`，伺服器 `whoOf` 清理後放進提示詞，門檻用保守值）。
- 示範：預錄語音 `public/demo/*.ogg`（`scripts/make-demo-audio.ts` 產生 `src/data/demoClips.ts`；改了示範台詞要重跑）；四步導覽（首頁範例下方進入），說話步驟播完自動進報告／對照，橫幅顯示第幾步、「下一步」、聲音開關與「離開示範」。
- 模型（`/api/health` 可查）：聽寫＋追問 Gemini 3.1 Flash Lite｜裁判 bison-1（429 重試一次，再退 groundhog-1；11/22 複查 10 支後維持，`eval/results/decisions-recheck.md`）｜報告 Gemini 3.5 Flash Lite（Gemini 4 Hydrogen 在 BYOK 金鑰上 429）｜TTS Gemini 3.8 Flash Lite TTS＋Leda。
- 程式結構：
  - `lib/server/`：segment（含 carry、模式二指示詞）、report、extras（追問／模式二／TTS）、ratelimit、safety（禁用詞）。
  - `src/state/`：practice（真麥克風）＋ demo（寫死資料），同一個 PracticeLike 介面。
  - `src/lib/`：utterances（強制切段接句）、compare（前後對照，純程式）、card、speech（iOS 播放解鎖）。
  - `src/data/`：demoFixtures、experts（只給瀏覽器用；`src/content/` 會被伺服器一起編譯，不能放這裡）。
- 防濫用：token 內計數＋ Vercel Firewall 規則 `api-per-ip`（/api/* 每 IP 每分鐘 60）。
- 監測：`.github/workflows/health.yml` 每小時 deep 檢查，失敗 GitHub 寄信。
- 支援範圍：Chrome／Edge（桌機與 Android）。Logo＝`BrandMark`＝`public/favicon.svg`＋icon PNG＋manifest。

## 待辦
- [ ] 使用者用 Android Chrome 實測完整流程（含 TTS 播放、存詞卡圖片）。支援範圍只到 Chrome／Edge，不測 Safari
- [ ] 標註資料若要在說明書引用數字：找 2–3 人複核 `eval/labeled.jsonl`
- [ ] 說明書：草稿 `docs/作品說明書-草稿.docx`（官方範本、7 頁、內文約 4200 字、各大題分小標，內文放在表格外（放在儲存格裡部分檢視器只顯示一頁）；黃底【待補】只剩團隊名稱；開發用 AI 工具只有 Claude Code；不放真人前後測（使用者決定），用合成語音實測結果），送件交 PDF（≤10 頁、≤10MB）
- [ ] 影片：草稿 `docs/介紹影片-草稿.mp4`（2:57、1080p、約 19MB）。重做：`node video/rec.cjs <url> demo|describe video/build/<name> [wav]` 錄真實畫面 → `npx tsx --env-file=.env.local video/narrate.ts`（旁白 Gemini TTS＋Kore，台詞在 `video/narration.json`）→ `node video/cards.cjs`（標題卡 `video/cards.html`）→ `python video/compose.py`（時間軸、字幕、混音）。模式二是真的呼叫 AI，每次結果可能不同
- [ ] 12/01–12/23 不推新版（使用者決定不演練 Rollback）

## 本機開發
- `vercel dev` 不會讀 `.env.local`：用 `set -a; . ./.env.local; set +a; vercel dev --listen 3000`。
- 假麥克風 e2e：Playwright `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`（腳本在 scratchpad，未入庫）。
- 評估：`npx tsx --env-file=.env.local scripts/eval-decisions.ts`；`scripts/try-rewrite.ts`（前後對照）；`scripts/try-candidates.ts`。
- 停服務只結束占用 port 的程序（Get-NetTCPConnection -LocalPort 3000）。
- 防火牆：MCP 沒權限改（403），用 `vercel api /v1/security/firewall/config?projectId=…&teamId=… --method PATCH --input <json>`。

## 踩雷
- TypeScript 7.x，`tsc -b` 走 references；伺服器設定在 `tsconfig.server.json`（含 src/content、src/shared）。
- `input_audio.data` 不能加 `data:` 前綴（400）。
- BYOK 時 `usage.cost` = 0，費用在 `usage.cost_details.upstream_inference_cost`。
- Gemini 文字模型都強制推理（effort none 回 400）；Flash（非 Lite）推理會吃光 max_tokens。
- Vercel env 用 stdin 傳：`printf '%s' "$v" | vercel env add NAME production`。
- 靜音／雜訊送進 Gemini 會照抄前文或提示詞範例 → 已加音量閘門與防抄前文。
- 強制切段切在「身、口、」會讓下一段漏掉「意」→ 只在約 0.25 s 的停頓切，並帶 carry。
- 「其實很簡單」壓力機率在門檻附近擺動 → 固定清單內的壓力句門檻放寬 0.15。
- React effect 不要寫成有回傳值的箭頭函式；原生 `<ruby>` 會撐開詞 → 用 `Annotated`。
- bison-1 與 TTS 突發請求會 429。
- tsx 跑 scratchpad 的 .mts 要用 `file:///D:/...` 匯入路徑。
- `eval-decisions.ts` 會覆寫 `eval/results/decisions.md`（門檻的依據）；複查別的模型時先備份，結果另存。
- 不要跑 prettier：專案沒有設定檔，會把整個檔案改成雙引號。
- impeccable 只讀根目錄 `PRODUCT.md`；檔案在 `docs/`，用時要手動指給它。
