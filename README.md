# 聽得懂嗎？

不是教你更會說，而是讓你的好意，真的被對方聽懂。

先猜「對方能聽懂幾成」，再對著麥克風講約 30 秒（例如：跟國小三年級的孩子解釋什麼是三好四給）。AI 站在**聽的人**那一邊，標出「他可能聽不懂的詞」和「可能讓他不敢問、或覺得被唸的話」，讓你看見對方實際聽到的是什麼；再換個說法講第二次，看見自己的進步。

- 正式網址：https://tingdedongma.vercel.app （免登入，手機與筆電都能用；請用 Chrome 或 Edge）
- 規格：`docs/SPEC.md`｜產品定位：`docs/PRODUCT.md`｜決策紀錄：`docs/DECISIONS.md`｜視覺：`DESIGN.md`｜交接：`tasks/todo.md`

## 功能

- **即時雷達**：停頓一下，整句字幕就出現；三種標記（橘色實線＝聽不懂、橘色虛線＝可能聽不懂、紫色波浪＝可能讓人不敢問）用形狀也能分辨。白話說法直接寫在詞的上方。
- **報告**：你的預測 vs 對方的耳朵 → 你講得最清楚的一句 → 對方聽到的（聽不懂的詞變成空格，可以播放聽聽看）→ 可能卡住的詞（「你可能沒想到的」放上面）→ 可能讓他不敢問的話。
- **再說一次**：前後對照件數、空格消失、這次用上的說法、聽的人的一句話。只比件數，不打分數。
- **白話詞卡**：可複製、可存成圖片，只存在這台裝置。
- **保險**：三句開場常駐、先唸一段「專家說法」再翻譯、停太久時聽的人會追問一句、講得很清楚時改成稱讚版報告。
- **自由模式**：自己出題、自己選聽眾。
- **模式二：說給看不見的人聽**：看圖口述，程式標出「這邊、那個」這類看不見的人跟不上的詞，再判斷 6 個關鍵要素說到幾項。
- **示範模式**：沒有麥克風或網路不穩時，整個流程用寫死的資料走完，不呼叫任何 AI。

## 架構

```mermaid
flowchart LR
  subgraph 瀏覽器
    MIC[麥克風] --> VAD[Silero VAD<br/>切段]
    VAD --> Q[段落佇列<br/>依序、最多 2 個同時]
  end
  Q -->|16 kHz WAV| SEG[/api/segment<br/>Vercel 東京/]
  SEG --> ASR[Gemini 3.1 Flash Lite<br/>聽寫＋寬鬆提案＋替代說法]
  ASR --> LEX[固定清單補提案]
  LEX --> DEC[決策模型 bison-1<br/>校準機率裁判]
  DEC --> TH[門檻 → 標記]
  TH --> Q
  REP[/api/report/] --> DEC2[決策模型：最清楚的一句]
  REP --> GEN[Gemini 3.5 Flash Lite：先肯定、再提醒]
  TTS[/api/tts/] --> VOICE[Gemini 3.8 Flash Lite TTS：對方聽到的]
```

全部 AI 都經 OpenRouter；不自架模型、不在瀏覽器跑 AI 推論。VAD 只負責切段，不是 AI 功能。

## 為什麼用兩種模型（生成模型提案、決策模型裁判）

- 決策模型不生成文字，不能聽寫、不能寫替代說法，所以生成模型不可少。
- 決策模型回傳校準過的機率、不取樣，可以設門檻；同一請求打兩次答案完全相同（實測差 0.000），前後對照的數字才可信。
- 生成模型「寬鬆提案」追求不漏，決策模型「嚴格裁判」追求不錯：標錯一個明顯的詞，比漏標一個詞更傷人。
- 決策模型只收輸入費、約 0.5 秒，每一段都能即時裁判。

## 決策模型比較（`eval/results/decisions.md`、`eval/results/decisions-recheck.md`）

第一輪：100 筆標註、3 支模型 × 4 種問法，每組跑兩次：

| 模型（問法 mix） | 聽不懂 AUC | 不敢問 AUC | 兩次最大差 | p50 延遲 |
|---|---|---|---|---|
| baseten/bison-1（採用） | 0.96 | 1.00 | 0.000 | 508 ms |
| baseten/groundhog-1（備援） | 0.95 | 0.97 | 0.000 | 500 ms |
| liquid/d1.2-ultra | 0.92 | 1.00 | 0.068 | 512 ms |

複查：同一份標註再比 10 支決策模型（另有 gemini-decision-1 被帳號隱私設定擋下）（microsoft-decision-1.1、heygen-decision-1-turbo、mammoth-1、liquid/d1.2、pplx-decider-v1.2、jev-1.14 等），沒有一支比它準，維持 bison-1。其他模型「聽不懂」F1 都較低（bison-1 0.93，其他 0.71–0.85），多數同一請求兩次結果會變。

標籤由開發用 AI 助理依聽眾描述擬定，未經多人標註；數字用來比較模型與定門檻。

## 隱私

- 只用麥克風，不開鏡頭。
- 不存錄音、不存逐字稿；伺服器日誌只記路由、段落編號、模型、延遲、狀態碼與費用（`lib/server/log.ts` 在型別上就不收文字）。
- 預測、詞卡只存在瀏覽器；模型請求帶 `data_collection: deny`，不帶任何身分資訊。

## 防濫用與穩定

- 每次練習一個簽章 token（30 分鐘），段數、音訊秒數、報告與播放次數都有上限。
- Vercel Firewall：`/api/*` 每個 IP 每分鐘最多 60 次。
- GitHub Actions 每小時打一次 `/api/health?deep=1`，失敗會寄信。
- 決策模型忙碌時重試一次再換備援；生成模型失敗時該句顯示「這句沒聽清楚」，不擋後面的句子。

## 使用的 AI 工具

- 開發：AI 程式助理。
- 執行時：Gemini 3.1 Flash Lite（聽寫、提案、追問）、OpenRouter 決策模型 bison-1／groundhog-1（裁判、最清楚的一句、模式二要素）、Gemini 3.5 Flash Lite（報告文字）、Gemini 3.8 Flash Lite TTS＋Leda 聲音（播放）、Silero VAD（切段，非生成式）。目前設定可在 `/api/health` 查到。

## 本機開發

```bash
npm install
set -a; . ./.env.local; set +a; vercel dev --listen 3000   # vercel dev 不會自己讀 .env.local
npm run build && npm run lint
```

環境變數見 `.env.example`；金鑰只放 Vercel 環境變數與本機 `.env.local`（不入庫）。
評估腳本：`scripts/eval-decisions.ts`（決策模型比較，會覆寫 `eval/results/decisions.md`）、`scripts/try-rewrite.ts`（前後對照）。
