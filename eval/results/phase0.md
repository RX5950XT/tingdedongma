# Phase 0 實測結果

時間：2026-11-21T20:16:34.592Z

## 1. TTS

| 模型 | voice | 格式 | 結果 | 延遲 ms | bytes | content-type |
|---|---|---|---|---|---|---|
| google/gemini-3.8-flash-lite-tts | Kore | pcm | OK | 2837 | 501120 | audio/pcm;rate=24000;channels=1 |
| google/gemini-3.8-flash-lite-tts | Kore | mp3 | ✗ 400 {"error":{"message":"Gemini TTS only supports response_format=\"pcm\". Got \"mp3\".","code":400}} | | | |
| microsoft/mai-voice-2.1-flash | zh-CN-Mei:MAI-Voice-2.1-Flash | mp3 | OK | 1648 | 145920 | audio/mpeg |
| qwen/qwen-audio-3.0-tts-flash | longanhuan_v3.6 | mp3 | ✗ 404 {"error":{"message":"All providers have been ignored. To change your default ignored providers, visit: https://openroute | | | |

## 2. ASR + 候選（json_schema strict）

| 模型 | data: 前綴 | 片段 | 結果 | 延遲 ms | 成本 USD | opencc 改字數 | 候選數 | 逐字稿 |
|---|---|---|---|---|---|---|---|---|
| google/gemini-3.5-flash-lite | 無 | 0 | OK | 2220 | 0.000860 | 0 | 3 | 三好四給，其實很簡單，就是身口意得實踐。欸，這個你們老師應該教過吧？ |
| google/gemini-3.5-flash-lite | 無 | 1 | OK | 3383 | 0.001171 | 0 | 5 | 媽，那個 LINE 投資群組的「老師」是詐騙，他們的話術就是要騙你的個資跟驗證碼嘛！ |
| google/gemini-3.5-flash-lite | 無 | 2 | OK | 2071 | 0.000997 | 0 | 5 | 我今天在平審 AI 比賽，大家用大型語言模型做 App，還有即時語音辨識。 |
| google/gemini-3.5-flash-lite | 有 | 0 | ✗ 400 {"error":{"message":"Provider returned error","code":400,"metadata":{"raw":"{\n  \"error\": {\n    \"code\": 400,\n    \ | | | | | |
| google/gemini-3.5-flash-lite | 有 | 1 | ✗ 400 {"error":{"message":"Provider returned error","code":400,"metadata":{"raw":"{\n  \"error\": {\n    \"code\": 400,\n    \ | | | | | |
| google/gemini-3.5-flash-lite | 有 | 2 | ✗ 400 {"error":{"message":"Provider returned error","code":400,"metadata":{"raw":"{\n  \"error\": {\n    \"code\": 400,\n    \ | | | | | |
| google/gemini-3.1-flash-lite | 無 | 0 | OK | 2444 | 0.000745 | 0 | 4 | 三好四給，其實很簡單，就是身口意的實踐。欸，這個你們老師應該教過吧？ |
| google/gemini-3.1-flash-lite | 無 | 1 | OK | 2290 | 0.000641 | 0 | 3 | 媽，那個 LINE 群組的投資老師是詐騙，他們的話術就是要騙你的個資跟驗證碼。 |
| google/gemini-3.1-flash-lite | 無 | 2 | OK | 2466 | 0.000723 | 0 | 4 | 我今天在評審一場 AI 比賽，大家用大型語言模型做 App，還有即時語音辨識。 |
| google/gemini-3.1-flash-lite | 有 | 0 | ✗ 400 {"error":{"message":"Provider returned error","code":400,"metadata":{"raw":"{\n  \"error\": {\n    \"code\": 400,\n    \ | | | | | |
| google/gemini-3.1-flash-lite | 有 | 1 | ✗ 400 {"error":{"message":"Provider returned error","code":400,"metadata":{"raw":"{\n  \"error\": {\n    \"code\": 400,\n    \ | | | | | |
| google/gemini-3.1-flash-lite | 有 | 2 | ✗ 400 {"error":{"message":"Provider returned error","code":400,"metadata":{"raw":"{\n  \"error\": {\n    \"code\": 400,\n    \ | | | | | |

### 候選明細（無前綴）

- **google/gemini-3.5-flash-lite / clip0**：term「實踐」→真的去做好、去做到／把想的變成實際的行動；phrase「其實很簡單」→我們先一起來聽聽看是什麼意思／這個稍微需要想一下沒關係；phrase「這個你們老師應該教過吧？」→我們現在一起重新聽看看喔／沒關係，我們一起來了解看看
- **google/gemini-3.5-flash-lite / clip1**：term「投資群組」→大家一起討論買股票的 LINE 群組／別人拉你進去看怎麼賺錢的群組；term「話術」→騙人的說詞／故意講好聽的話來騙人；term「個資」→個人資料，像是身分證號碼跟銀行帳號／你的私密資料；term「驗證碼」→手機簡訊收到的那一串數字／登入時要輸入的確認密碼；phrase「就是要騙你的個資跟驗證碼嘛！」→他們這樣做是為了要拿我們的資料，千萬不要給他們喔！
- **google/gemini-3.5-flash-lite / clip2**：term「平審」→當評審，幫忙看看大家做的好不好；term「AI」→人工智慧，也就是會模仿人類思考的電腦；term「大型語言模型」→很會講話跟寫文章的電腦系統；term「App」→手機裡的應用程式；term「即時語音辨識」→馬上把講的話變成文字的技術
- **google/gemini-3.1-flash-lite / clip0**：term「身口意」→身體的動作、說的話和心裡的想法／做出來的行為、說出的話和心裡的念頭；term「實踐」→實際去做／真的把它做出來；phrase「其實很簡單」→這部分比較深一點，我們慢慢來了解／這有點難，聽不懂隨時問我喔；phrase「這個你們老師應該教過吧」→如果之前沒聽過也沒關係，我們現在一起來認識／我們一起來看看這是什麼意思
- **google/gemini-3.1-flash-lite / clip1**：term「個資」→個人資料，像是身分證字號、銀行帳號／你的名字、電話、身分證字號這些私人的資料；term「話術」→騙人的技巧／故意講好聽的話來騙人；term「驗證碼」→手機收到的簡訊密碼／手機簡訊裡的那串數字
- **google/gemini-3.1-flash-lite / clip2**：term「AI」→人工智慧，就是電腦會自己思考／像機器人一樣聰明的電腦程式；term「大型語言模型」→很聰明的電腦系統，可以跟人對話／像 ChatGPT 那樣，可以回答問題的程式；term「App」→手機上的應用程式／手機裡的小軟體；term「即時語音辨識」→電腦馬上聽懂我們說的話／把說的話直接變成文字

- `models` fallback 陣列：OK（實際用 google/gemini-3.5-flash-lite，685 ms）

## 3. Decisions

| 模型 | data_collection:deny | 結果 | 延遲 ms | 成本 USD | 實踐 pNot | 身口意 pNot | 身口意 adult | 其實很簡單 pressure | 老師應該教過吧 pressure | 喜歡 pNot（負例） |
|---|---|---|---|---|---|---|---|---|---|---|
| baseten/groundhog-1 | 有 | OK | 504 | 0.0000384 | 0.731 | 0.958 | 0.835 | 0.321 | 0.755 | 0.005 |
| baseten/groundhog-1 | 無 | OK | 507 | 0.0000384 | 0.731 | 0.958 | 0.835 | 0.321 | 0.755 | 0.005 |
| liquid/d1.2-ultra | 有 | OK | 1037 | 0.0000422 | 0.690 | 0.897 | 0.788 | 0.385 | 0.991 | 0.009 |
| liquid/d1.2-ultra | 無 | OK | 524 | 0.0000422 | 0.690 | 0.897 | 0.788 | 0.385 | 0.991 | 0.009 |
| baseten/bison-1 | 有 | OK | 513 | 0.0001096 | 0.706 | 0.963 | 0.777 | 0.321 | 0.593 | 0.003 |
| baseten/bison-1 | 無 | OK | 509 | 0.0001096 | 0.706 | 0.963 | 0.777 | 0.321 | 0.593 | 0.003 |
