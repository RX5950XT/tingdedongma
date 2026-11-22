# DECISIONS

一行一則：日期｜決定｜理由。

- 2026-11-22｜API 用 Web 標準 `export function GET/POST(request: Request)`，不裝 `@vercel/node`｜它只提供型別，卻帶進有漏洞的依賴（busboy/undici/path-to-regexp）。
- 2026-11-22｜伺服器端 import 一律寫 `.js` 副檔名（nodenext）｜Vercel Node ESM 執行期需要副檔名。
- 2026-11-22｜共用資料放 `src/content/topics.ts`（無 import），前後端共用｜聽眾描述與題目只維護一份。
- 2026-11-22｜Gemini TTS 只能 `response_format: "pcm"`（文件註明 mp3 回 400），伺服器包成 WAV 回前端｜SPEC §6.6 寫 mp3，以官方文件為準。
- 2026-11-22｜`X-Title` header 用 percent-encode｜HTTP header 只能 ISO-8859-1，直接放中文會丟錯。
- 2026-11-22｜Phase 0 測試音檔用 TTS 合成（16 kHz WAV）｜還沒有真人錄音；真人錄音評估留到 §13.1。
- 2026-11-22｜ASR 主力改用 `google/gemini-3.1-flash-lite`，`gemini-3.5-flash-lite` 降為備援｜Phase 0 兩輪共 6 段：3.1 逐字稿 6/6 全對；3.5 錯 3 處，其中兩處正是要標的詞（實踐→使用、實踐→得實踐、評審→平審）。延遲兩者都約 2.1–3.4 s，3.1 第二輪 2.3–2.5 s。
- 2026-11-22｜音訊用 `input_audio: { data: <純 base64>, format: "wav" }`，**不加** `data:audio/wav;base64,` 前綴｜加前綴兩支模型都回 400。
- 2026-11-22｜`response_format` json_schema strict 可用；輸出已是臺灣繁體（opencc 改字數 0），opencc 仍保留當保險｜實測 12 次全數通過 schema。
- 2026-11-22｜`models` fallback 陣列被接受｜實測回 200。
- 2026-11-22｜Decisions 用 `baseten/groundhog-1`，帶 `provider: { data_collection: "deny" }`｜deny 被接受且延遲不變（約 0.5 s）；每次 5 題約 US$0.00004。liquid/d1.2-ultra 帶 deny 時延遲變 2 倍。
- 2026-11-22｜「其實很簡單」三支決策模型 pressure 都只有 0.32–0.39，低於門檻 0.60｜留到 Phase 2 用標註資料校準（調門檻或改 instructions）；「你們老師應該教過吧」0.59–0.99 正常。
- 2026-11-22｜TTS 用 `google/gemini-3.8-flash-lite-tts`、聲音 `Leda`、`pcm` 包 WAV，`instructions` 用英文寫臺灣口音（`prompts.ts` 的 `TTS_STYLE`）｜OpenRouter 沒有 zh-TW 聲音；8 個樣本（Gemini Lite/Flash、Fish、Seed、ElevenLabs）由使用者試聽選定，Kore 口音偏怪；約 2.8 s。
- 2026-11-22｜成本用 `usage.cost + usage.cost_details.upstream_inference_cost`｜目前金鑰走 BYOK，`usage.cost` 是 0，實際費用在 upstream 欄位。
- 2026-11-22｜中文字用系統字型（PingFang TC／微軟正黑體），只自架 Space Grotesk 給數字｜不從 CDN 載字型（SPEC §16），手機不用下載數 MB 的中文字型；配色與版面照 SPEC 開頭的設計原型。
- 2026-11-22｜VAD 用 Silero v5；模型與 worklet 由 `scripts/copy-vad-assets.mjs` 在 build 前複製到 `public/vad/`，onnxruntime 的 `.mjs/.wasm` 用 Vite `?url` 打包｜Vite 開發模式不准 import `public/` 的 JS，pre-bundle 後相對路徑也會壞。
- 2026-11-22｜強制切段：超過 4 s 後在下一個安靜音框切，最晚 6 s 硬切；`redemptionMs` 700、`minSpeechMs` 300、`preSpeechPadMs` 400｜SPEC §5.1。
- 2026-11-22｜音量閘門 RMS < 0.008 的段：前端不送、後端不呼叫模型；逐字稿若只是重複前文就當沒聽到；提示詞註明前文不可抄進 transcript｜實測靜音／雜訊會讓 Gemini 把「前面說過的話」或提示詞範例（其實很簡單、你應該知道吧）當成逐字稿，憑空多出壓力句。
- 2026-11-22｜沒聽到內容的段不顯示；只有連線失敗才顯示「這句沒聽清楚」｜強制切段後的尾巴常是靜音，顯示出來只會讓字幕變亂。
- 2026-11-22｜Phase 1 報告先全用前端計算（件數、□、分組）；最清楚的一句、為什麼會縮回去、TTS 留到 Phase 3 的 `/api/report`｜Phase 1 驗收只要求簡易報告。
- 2026-11-22｜介面改版為「教室掛圖」風格（`DESIGN.md`）：鈷藍掛圖色帶＋粉圓字型（自架 `@fontsource/huninn`，OFL），橘／紫只留給三種標記；手機與筆電各自排版｜使用者要求整體重新設計並分開設計手機與 PC 版面；字型不走 CDN（SPEC §16），Space Grotesk 移除。
- 2026-11-22｜替代說法改用自訂定位的小字標在詞的上方（`Annotated`），不用原生 `<ruby>`｜`<ruby>` 在注解比詞寬時會把詞本身撐開，標記底色和底線跟著變形。
- 2026-11-22｜字型分塊不內嵌成 data URI（`vite.config.ts` 的 `assetsInlineLimit`）｜內嵌後 CSS 從 48 KB 漲到 98 KB（gzip），拖慢手機首屏。
- 2026-11-22｜自由模式：`topic: 'free'` ＋使用者自填 `title`（≤ 40 字、去控制字元、單行），聽眾從 7 種預設聽眾選；門檻沿用該聽眾｜預設題目以外也能練；聽眾仍限定已知清單，門檻與描述才有依據。
- 2026-11-22｜Logo 底下的副標「讓好意被聽懂」拿掉，Logo 改成「問號＝耳朵」的鈷藍掛圖卡｜使用者要求。
- 2026-11-22｜決策模型改用 `baseten/bison-1`，題目用「mix」：詞的兩題用英文、壓力題用聽眾角度的中文（`decisionQuestionsMix`）｜Phase 2 100 筆標註、3 模型 × 4 種指示：bison-1 × mix 聽不懂 AUC 0.96、不敢問 AUC 1.00，同一請求兩次結果完全相同；groundhog-1 次之；d1.2-ultra 不敢問最準但兩次結果最多差 0.15（前後對照會不可信）。延遲都約 0.5 s；bison 每段約 US$0.0001，仍可忽略。詳見 `eval/results/decisions.md`。
- 2026-11-22｜壓力題改問法：「假設這位聽眾其實沒完全聽懂，講者說了「X」之後，他會不會覺得自己笨、不好意思開口問……」｜原問法「其實很簡單」三支模型都只有 0.05–0.24；新問法 0.50–0.80。
- 2026-11-22｜`google/gemini-decision-1` 未納入比較｜此帳號的 OpenRouter 隱私設定擋掉它唯一的供應商（404）。
- 2026-11-22｜門檻（`thresholds.ts`）：child 標記 0.72、parent 0.55、family 0.60，壓力 child 0.50／parent 0.65／其他 0.55；資料少的聽眾用保守的全體值｜依各聽眾掃描取 F1 最高且偏保守；child 拉到 0.72 讓小抄用語（給人信心、給人方便 0.68–0.71）不被標，照小抄講第二次標記才會消失。
- 2026-11-22｜家人描述改成「不熟科技的家人：會用手機打電話、傳訊息、看影片，但沒學過電腦，不懂科技和網路用語」｜原描述太空泛，模型把 AI、即時語音辨識判成五五波。
- 2026-11-22｜加固定候選清單 `lib/server/lexicon.ts`（程式比對，忽略字間的 、，），併入 Gemini 的候選再交給裁判｜Gemini 把語音寫成「身、口、意」時 5/5 次都沒提這個詞；清單只負責「提案」，標不標仍由決策模型決定。
- 2026-11-22｜標註資料 `eval/labeled.jsonl` 由開發用 AI 助理依聽眾描述擬定，未經多人標註｜使用者要求自行完成測試；說明書引用數字時要註明。
