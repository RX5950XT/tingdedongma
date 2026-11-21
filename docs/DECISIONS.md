# DECISIONS

一行一則：日期｜決定｜理由。

- 2026-11-22｜API 用 Web 標準 `export function GET/POST(request: Request)`，不裝 `@vercel/node`｜它只提供型別，卻帶進有漏洞的依賴（busboy/undici/path-to-regexp）。
- 2026-11-22｜伺服器端 import 一律寫 `.js` 副檔名（nodenext）｜Vercel Node ESM 執行期需要副檔名。
- 2026-11-22｜共用資料放 `src/content/topics.ts`（無 import），前後端共用｜聽眾描述與題目只維護一份。
- 2026-11-22｜Gemini TTS 只能 `response_format: "pcm"`（文件註明 mp3 回 400），伺服器包成 WAV 回前端｜SPEC §6.6 寫 mp3，以官方文件為準。
- 2026-11-22｜`X-Title` header 用 percent-encode｜HTTP header 只能 ISO-8859-1，直接放中文會丟錯。
- 2026-11-22｜Phase 0 測試音檔用 TTS 合成（16 kHz WAV）｜還沒有真人錄音；真人錄音評估留到 §13.1。
