# 「聽得懂嗎？——讓好意被聽懂」開發用完整提示詞

> **使用方式**：把整份文件放在新專案根目錄（存成 `CLAUDE.md` 或 `docs/SPEC.md`），開工時對 AI 程式助理說：「請完整讀過 SPEC，從 Phase 0 開始做，每個 Phase 結束時回報驗收結果再繼續。」
> 更新：2026-11-22｜依據：專案內「方案總整理」「設計迭代紀錄」＋ OpenRouter 官方文件查證
> 畫面原型（Design 畫布，僅供人工對照）：https://claude.ai/artifact/UUD6xw1XMC2rwTQjHDuYLi
> **實作現況**：本文是開工時的規格，實作後改過的地方（模型、瀏覽器支援範圍改為 Chrome／Edge、TTS 格式、字型等）以 `docs/DECISIONS.md` 為準；現況與待辦見 `tasks/todo.md`。

---

## 0. 你的角色與任務

你是這個專案唯一的工程師。要在 **2026-11-30 送件前**做出一個可公開操作、免登入、手機與筆電都能用的網站，參加「2026 三好 AI 創新應用競賽・大專 B 類」。評審只做書面審查：看說明書、3 分鐘影片、自己點開連結操作。**評審第一次打開、不看說明就能用、並在 2 分鐘內有「原來如此」的感覺**，是所有決策的最高準則。

工作方式：
- 依第 15 節的 Phase 順序做。每個 Phase 結束時跑該 Phase 的驗收項目，回報結果與實測數字（延遲、準確率、成本）。
- 遇到本文件沒寫到的細節，選最簡單、最穩定的做法，並在 `docs/DECISIONS.md` 記一行。
- **模型 ID、API 欄位一律以實際查詢結果為準**，不要憑記憶寫死。本文件列的模型 ID 是起點，要用 `GET https://openrouter.ai/api/v1/models` 確認存在，再寫進設定檔。
- 所有介面文字用**臺灣繁體中文、臺灣用語**。程式碼、變數、註解可用英文。

---

## 1. 產品一句話與不可違反的原則

**一句話**：不是教你更會說，而是讓你的好意，真的被對方聽懂。

使用者（評審）先猜「孩子能聽懂幾成」，再對著麥克風講約 30 秒（預設題：跟國小三年級孩子解釋什麼是三好四給）。AI 站在**聽的人**那一邊，標出「他可能聽不懂的詞」和「可能讓他不敢問、或覺得被唸的話」，讓你看見「孩子實際聽到的是什麼」；再陪你換個說法，講第二次，看見自己進步。

**不可違反的設計原則**（每一個畫面、每一段 AI 提示詞都要遵守）：
1. 只標**詞句**，不評**人**。不打分數、不顯示百分比分數、不排名。
2. 介面一律寫「可能卡住」「他可能聽不懂」，**不寫「錯誤」「錯」「不對」「扣分」**。
3. 先肯定、再提醒。報告第一個回饋區塊一定是稱讚。
4. 只用麥克風，**不開鏡頭**。
5. **不存錄音、不存逐字稿**。伺服器不寫任何使用者內容到日誌或資料庫。預測、詞卡只存在瀏覽器。
6. 題目、替代說法用日常語言，**避開宗教用語**（不出現佛法、菩薩、功德、業、修行、法師等詞；三好校園運動本身定位為社會淨化、非宗教活動）。
7. 名稱只用「聽得懂嗎？」與副標「讓好意被聽懂」。**不使用「說人話」**，也不把工具叫「說好話雷達」。
8. 網站、影片、說明書中**不得出現團隊成員姓名、人像、真人聲音、校名**（競賽匿名規定）。頁尾、`<meta>`、OG 圖、GitHub 公開頁都要檢查。

---

## 2. 競賽限制（影響工程決策的部分）

| 項目 | 內容 | 工程影響 |
|---|---|---|
| 送件截止 | 2026-11-30 | 11/29 前功能凍結 |
| 評審期 | 12/01–12/15，12/16 公告，12/23 頒獎 | 網站必須穩定運作到 12/23；評審期間不推新版 |
| 評分 | 三好精神與社會價值 25%、創新 25%、功能完整與可用性 20%、AI 技術應用與整合 20%、使用者體驗 10% | 穩定性與第一次體驗優先於功能數量 |
| 審查 | 只有書面，團隊不到場 | 不能現場救火 → 需要示範模式、健康檢查、回滾 |
| 影片 | 必須有實際操作畫面；不得有人像、真人聲音、校名 | 示範人聲用 TTS；要能錄出乾淨畫面 |
| 登入 | 免登入 | 必須做防濫用 |

---

## 3. 技術棧與專案結構

### 3.1 選型（已定案，不要改）
- **前端**：Vite + React + TypeScript + Tailwind CSS。單頁應用，路由用 `react-router` 或簡單的狀態機切畫面。
- **後端**：Vercel Functions（Node.js runtime），放在 `/api/*.ts`。
- **部署**：Vercel。Functions 區域設東京 `hnd1`。
- **AI**：全部經 OpenRouter API。不自架模型、不在瀏覽器跑 AI 推論、不自訓模型。
- **收音與切段**：`getUserMedia` + Silero VAD（`@ricky0123/vad-web`）。VAD 只負責切段與判斷是否在說話，不是 AI 功能。
- **簡繁保險**：伺服器端用 `opencc-js`（`cn` → `twp`）把逐字稿與替代說法再轉一次臺灣繁體，防止模型偶爾輸出簡體。
- **詞卡存圖**：`html-to-image`。

### 3.2 已評估、**不採用**（不要自己加回來）
Azure 串流辨識、Web Speech API 當主力、瀏覽器端跑 Breeze ASR、自訓 BERT／ONNX 模型、Hugging Face Inference Endpoints、OpenRouter Private Endpoints、OpenRouter Auto Router（每次可能換模型，結果與延遲不穩）。

### 3.3 目錄結構
```
/
├─ api/
│  ├─ segment.ts        # 每段音訊：ASR+候選（Gemini）→ 裁判（Decisions）→ 合併
│  ├─ followup.ts       # 沉默救援：虛擬聽眾追問
│  ├─ report.ts         # 報告：最清楚的一句（Decisions）＋回饋文字（Gemini 4 Hydrogen）
│  ├─ describe.ts       # 模式二：口述影像要素判斷
│  ├─ tts.ts            # 「孩子聽到的」播放
│  ├─ session.ts        # 發放練習 token（防濫用）
│  └─ health.ts         # 健康檢查
├─ lib/server/
│  ├─ openrouter.ts     # chat / decisions / tts 三個呼叫的封裝、逾時、重試、fallback
│  ├─ prompts.ts        # 所有提示詞（第 7、8、9 節）
│  ├─ schemas.ts        # JSON schema 與 zod 驗證
│  ├─ thresholds.ts     # 聽眾門檻（第 8.3 節）
│  ├─ ratelimit.ts
│  └─ opencc.ts
├─ src/
│  ├─ screens/          # Home, Prompt, Live, Report, Retry, WordCard, Describe, DemoMode
│  ├─ components/       # MarkedText, ListenerFace, Waveform, PredictSlider, OpenerHints...
│  ├─ audio/            # vad.ts, wav.ts, segmentQueue.ts
│  ├─ content/          # topics.ts, experts.ts, followups.ts, demoFixtures.ts（第 10 節）
│  ├─ copy.ts           # 所有介面文案（第 11 節）
│  └─ state/            # 練習狀態機
├─ scripts/
│  ├─ eval-asr.ts       # 第 13.1 節
│  └─ eval-decisions.ts # 第 13.2 節
├─ eval/                # 測試錄音與標註資料（不部署）
├─ docs/DECISIONS.md
└─ vercel.json
```

### 3.4 環境變數（全部放 Vercel 環境變數，前端拿不到）
```
OPENROUTER_API_KEY=
MODEL_ASR=google/gemini-3.5-flash-lite        # Phase 0 實測後定案
MODEL_ASR_FALLBACK=google/gemini-3.1-flash-lite  # 以實際存在的 ID 為準
MODEL_DECIDER=baseten/groundhog-1             # Phase 2 實測後定案（候選：groundhog-1 / liquid/d1.2-ultra / Bison 1）
MODEL_REPORT=google/gemini-4-hydrogen
MODEL_TTS=                                    # 用 /api/v1/models?output_modalities=speech 挑支援中文的
TTS_VOICE=                                    # 從該模型的 supported_voices 挑
SESSION_SECRET=                               # HMAC 簽 token 用
MAX_SEGMENTS_PER_SESSION=40
MAX_AUDIO_SECONDS_PER_SESSION=180
APP_URL=                                      # 給 OpenRouter 的 HTTP-Referer
```

### 3.5 `vercel.json`
```json
{
  "regions": ["hnd1"],
  "functions": { "api/*.ts": { "maxDuration": 30 } }
}
```
`maxDuration` 設 30 秒就夠，避免卡住的請求一直燒錢。

---

## 4. 畫面規格（照順序）

共用元件：
- **`MarkedText`**：顯示一句逐字稿並套三種標記（第 4.0 節）。點標記彈出替代說法。
- **`ListenerFace`**：虛擬聽眾的臉（原創 SVG，不用任何現成角色）。狀態：`neutral`、`thinking`（判斷中）、`confused`（疑惑，有聽不懂的詞）、`nervous`（緊張冒汗，有被唸的話）、`smile`（微笑，這句沒卡住）。依「聽眾」切換外觀：孩子、爸媽、家人、國中生、學生。
- **`OpenerHints`**：三句開場提示，說話畫面上一直淡淡顯示。
- **`Waveform`**：說話時的即時音量波形（用 AnalyserNode，不用模型）。

### 4.0 三種標記樣式
| 種類 | `kind` | 樣式 | 意義 | 例 |
|---|---|---|---|---|
| 聽不懂 | `jargon` | 橘色淡底＋橘色實線底線 | 決策模型高把握聽眾聽不懂 | 身口意、布施、話術、驗證碼 |
| 可能聽不懂 | `maybe_jargon` | 橘色虛線底線，無底色 | 把握中等 | 實踐、外洩 |
| 不敢問／被唸 | `pressure` | 紫色波浪底線（`text-decoration: underline wavy`） | 可能讓人不敢發問或覺得被責備 | 其實很簡單、你們老師應該教過吧、我不是講過幾百次了嗎 |

三種要靠**形狀**也能分辨（色盲友善），不能只靠顏色。圖例在出題頁與即時畫面都看得到。

### 4.1 首頁
- 標題「聽得懂嗎？」，副標「讓好意被聽懂」，一句話：「不是教你更會說，而是讓你的好意，真的被對方聽懂。」
- **自動播放範例**（不需要任何操作、不呼叫 API，用寫死的資料播動畫）：句子「三好四給其實很簡單，就是身口意的實踐。」逐字出現 → 「其實很簡單」紫色波浪淡入 → 「身口意」橘底實線淡入 → 「實踐」橘色虛線淡入 → 每個標記旁浮出替代說法 → 虛擬聽眾從疑惑變微笑。循環播放，可按暫停。
- 區塊標題「現在就能用，不用準備」，三張題目卡（第 10.1 節），第一張視覺上最突出。
- 「其他情境」可展開：向國中生介紹你的專業、告訴學生報告哪裡能更好、說給看不見的人聽（模式二）。
- 頁尾：使用建議「用 Chrome 或 Safari、允許麥克風、在安靜的地方小聲說就可以」；隱私一句「不錄影、不保存你的聲音和內容」。

### 4.2 出題頁
- 題目卡＋聽眾說明（例：國小三年級的孩子）。
- 三好題附**小抄**：三好＝做好事、說好話、存好心；四給＝給人信心、給人歡喜、給人希望、給人方便。
- 三句開場（`OpenerHints`）。
- 標記圖例。
- **先猜滑桿**：「開口前先猜：孩子能聽懂幾成？」0～10 成，預設停在 5 但要求使用者拖動過才可開始（拖動過就記錄；沒拖就以「沒猜」處理，報告第一張卡改用不含預測的版本）。預測只存 `sessionStorage`。
- 大按鈕「開始說」→ 要求麥克風權限（必須在使用者點擊時才建立 `AudioContext`，iOS Safari 的限制）。
- 權限被拒或沒有麥克風 → 顯示「沒關係，先看示範」按鈕，進入示範模式（第 12 節）。

### 4.3 即時雷達（說話中）
- 上方：計時器（**偵測到聲音才開始計時**，停頓時暫停；建議長度 30 秒，到 30 秒時溫和提示「差不多了，可以按完成」，最長 90 秒自動結束）。
- 中間：句子列表。每次 VAD 切出一段 → 立刻放一行灰色「…」佔位＋`Waveform` → 收到結果後逐字稿整句出現，旁邊小字「判斷中」→ 標記以 300ms 淡入（逐字稿與標記同一個回應回來，但刻意分兩拍出現，讓人看得出「AI 在聽」與「AI 在判斷」兩步）。
- 下方：最新一個標記的「換句話說」卡片（替代說法），舊的收合。
- 右側或上方：`ListenerFace`，表情跟著最新一句變。
- 底部：`OpenerHints` 淡淡常駐；「完成」按鈕；「先唸一段再翻譯」入口（第 4.8 節）。
- 段落必須**依送出順序顯示**，即使後送的先回來。

### 4.4 報告頁（順序固定）
1. **你的預測 vs 孩子的耳朵**：「你猜孩子能聽懂 8 成」vs「雷達看到 3 個可能卡住的詞、2 句可能讓他不敢問的話」。並列呈現，**不換算成「實際聽懂幾成」**（避免假精確）。下方一句：「講的人常常高估對方聽懂了多少，這很正常。」沒猜的話改成「雷達看到……」單欄版。
2. **你講得最清楚的一句**：引用原句＋一段稱讚（由報告模型寫，說出具體好在哪）。
3. **孩子聽到的是……**：把所有 `jargon` 與 `maybe_jargon` 的詞換成等長的「□」（一個字一格；英文詞一律用「□□」），上下對照原句與「孩子聽到的」。按鈕「▶ 聽聽看」用 TTS 播放，空格處唸成「嗯……」。
4. **可能卡住的詞**，分兩組，**「你可能沒想到的」放上面**：
   - 你可能沒想到的（`unexpected = true`）
   - 常見的專業用語
   每個詞顯示替代說法；每個詞旁有小按鈕「這不是術語」→ 從畫面拿掉（只存在瀏覽器，不送伺服器）。
5. **可能讓他不敢問的話**：原句片段＋為什麼聽的人可能會縮回去（一句）＋改說法。
6. 按鈕：「換個說法，再說一次」（主要）、「做成白話詞卡」、「換一題」。

**保底（講太好時）**：若 `jargon + maybe_jargon + pressure` 總數 ≤ 1，報告改成稱讚版：大標「你比自己以為的更會說」，仍保留第 1、2 區塊，第 3 區塊顯示「孩子聽到的和你說的一樣」，並邀請：「挑戰更難的聽眾？」→ 6 歲孩子／剛來臺灣的外籍同學（同題換聽眾）；或「換一題：提醒爸媽別信投資群組」。

### 4.5 再說一次
- 同題同聽眾，畫面同即時雷達，上方小字顯示上一次的替代說法清單當提示。
- 結束後顯示**前後對照**：
  - 「聽不懂 3 → 1」「不敢問 2 → 0」（只顯示件數變化，不打分數）
  - 「孩子聽到的」：第一次有空格、第二次空格不見了（並排兩段）
  - 「這次用得好的說法」：第二次逐字稿中出現了第一次建議的替代說法（程式比對字串，含部分符合）就標綠色並列出
  - 虛擬聽眾一句收尾話（第 11.3 節，依結果挑）
- 次數變多也不能出現責備語氣（例：第二次反而更多，文案寫「這次換了說法，有些新的詞可能卡住，再看看就好」）。

### 4.6 白話詞卡
- 一張卡片：本次所有「原詞 → 白話說法」配對＋「不敢問的話 → 改說法」配對＋小字題目與日期。
- 「複製文字」「存成圖片」（`html-to-image`）。
- 只存在 `localStorage`（最多保留 10 張），不上傳。
- 底部引導：「再試一題：提醒爸媽別信 LINE 投資群組的『老師』」。

### 4.7 模式二：說給看不見的人聽
- 顯示一張**原創**插畫（請自行用 SVG 畫，第 10.5 節列出 6 個要素）。
- 使用者看圖口述給「看不見的朋友」聽。
- 即時畫面同雷達，但標記改為：**指示詞**（這邊、那邊、這個、那個、這樣、那樣、這裡、那裡）用橘色虛線標出，替代建議「說出位置或樣子，例如『左下角』『紅色的』」。指示詞用**程式比對**，不用模型。
- 結束後顯示「關鍵要素說到 3／6 項」，列出說到與沒說到的要素（由決策模型判斷，第 8.5 節）。

### 4.8 保險
1. **三句開場**：常駐顯示（見上）。
2. **先唸一段再翻譯**：選領域（三好／資訊／教育／醫療）→ 顯示一段塞滿術語和壓力句的「專家說法」（第 10.3 節），請使用者先照唸，雷達會標滿；接著「現在用你自己的話，翻給孩子聽」→ 第二段。報告的前後對照就用這兩段。
3. **沉默救援**：VAD 偵測**已開始說話後**停頓約 4 秒 → 呼叫 `/api/followup`，虛擬聽眾用對話泡泡追問（例：「那你今天有做好事嗎？做了什麼？」），同時高亮下一句開場提示。API 失敗或 2 秒內沒回應 → 用預備問題（第 10.4 節）。同一次練習最多救援 3 次。
4. **講得很清楚時**：見 4.4 保底。

---

## 5. 音訊管線

### 5.1 VAD 設定
- 用 `@ricky0123/vad-web` 的 `MicVAD`。先讀該套件**目前版本**的 README，確認參數名稱（新版用毫秒參數，例如 `redemptionMs`、`minSpeechMs`；舊版用 frames），以及 ONNX/WASM 資產路徑設定（要把模型檔放到 `public/` 並設定 base path，不要依賴外部 CDN，評審期間 CDN 掛了會整個不能用）。
- 停頓判定約 600–800 ms 切一段；`minSpeech` 約 300 ms（太短的雜音不送）。
- **強制切段**：單段說話超過 `MAX_SEGMENT_MS`（預設 4000，設成常數方便實測調整到 4000–8000）就強制送出目前累積的音訊，接續的音訊算下一段。實作方式：自己在 `onFrameProcessed` 累積音框，超時就切。強制切的段在逐字稿合併顯示時，若與下一段之間沒有句末標點，視覺上接在同一行。
- VAD 輸出是 16 kHz 單聲道 `Float32Array` → 編成 16-bit PCM WAV（`vad-web` 有 `utils.encodeWAV`，或自己寫 `wav.ts`）→ base64。
- 4 秒 WAV 約 128 KB，base64 約 170 KB，遠低於 Vercel Functions 4.5 MB 請求上限。

### 5.2 段落佇列
- 前端 `segmentQueue`：每段給遞增 `seq`，**同時最多 2 個請求在飛**，結果依 `seq` 排序顯示。
- 每段送出時附上**前兩段的逐字稿**當上下文（純文字，幫助辨識與判斷，不另外儲存）。
- 請求逾時 12 秒 → 該行顯示「這句沒聽清楚」，不阻擋後面的段。

### 5.3 計時與沉默
- `onSpeechStart` → 計時開始／恢復；`onSpeechEnd` → 暫停。
- 「已開始說話」且距離上次 `onSpeechEnd` 超過 4000 ms 且沒有在說話 → 觸發沉默救援。

### 5.4 相容性要求
- 必須在 **iPhone Safari（最新兩版）**、Android Chrome、桌機 Chrome／Safari／Edge 實測。
- 網站必須 HTTPS（Vercel 預設）。
- `AudioContext` 只在使用者點擊後建立；切到背景再回來要能恢復或明確提示「請再按一次開始」。

---

## 6. API 規格

所有回應 JSON，錯誤格式 `{ error: { code: string, message: string } }`，`message` 用臺灣繁中、可直接顯示。

### 6.1 共用型別
```ts
type AudienceId = 'child' | 'child6' | 'foreign_student' | 'parent' | 'family' | 'teen' | 'student' | 'blind_friend';
type TopicId = 'sanhao' | 'scam' | 'busy_today' | 'my_major' | 'student_report' | 'describe_picture' | `expert_${string}`;
type MarkKind = 'jargon' | 'maybe_jargon' | 'pressure';
type ListenerMood = 'neutral' | 'confused' | 'nervous' | 'smile';

interface Mark {
  id: string;
  text: string;          // 逐字稿中的原文片段（必須是 transcript 的子字串）
  start: number;         // 在 transcript 中的字元位置（伺服器用 indexOf 算，不信任模型給的位置）
  end: number;
  kind: MarkKind;
  probability: number;   // 聽不懂的機率或被唸感的機率，0–1
  unexpected: boolean;   // 只對 jargon / maybe_jargon 有意義
  alternatives: string[];// 1–2 個替代說法
  reason?: string;       // 只有 pressure 有：一句話說明聽的人為什麼可能縮回去
}

interface SegmentResult {
  seq: number;
  transcript: string;    // 空字串代表沒聽清楚
  marks: Mark[];
  mood: ListenerMood;
  degraded: boolean;     // 決策模型失敗、只用生成模型結果時為 true
  timing: { asrMs: number; decideMs: number; totalMs: number };
}
```

### 6.2 `POST /api/session`
發一個 HMAC 簽章的練習 token（內含 `sessionId`、到期時間 30 分鐘）。前端每次呼叫其他 API 都帶 `Authorization: Bearer <token>`。用於限流計數（第 12.2 節）。

### 6.3 `POST /api/segment`
請求：
```ts
{ seq: number; topic: TopicId; audience: AudienceId; audioBase64: string; context: string[] /* 前兩段逐字稿 */ }
```
處理：
1. 驗證 token、驗證音訊大小（base64 ≤ 400 KB）與 WAV 長度（≤ 10 秒）。
2. 呼叫生成模型（第 7 節）→ `transcript` + `candidates`。
3. `opencc` 轉臺灣繁體；把每個候選的 `text` 在 `transcript` 中定位，找不到就丟掉；去重。
4. 若沒有候選 → 直接回傳，`mood = 'smile'`（transcript 非空時）。
5. 呼叫決策模型（第 8 節），**一個請求問完這段所有候選的所有問題**。
6. 依門檻（第 8.3 節）決定每個候選是否成為 `Mark`、種類、`unexpected`。
7. `mood`：有 `pressure` → `nervous`；否則有 `jargon`/`maybe_jargon` → `confused`；否則 `smile`。
8. 決策模型失敗 → 生成模型的術語候選全部當 `maybe_jargon`、壓力句當 `pressure`，`degraded = true`（畫面照常顯示，不告知使用者）。
9. 生成模型失敗 → 用 OpenRouter 的 `models: [MODEL_ASR, MODEL_ASR_FALLBACK]` 自動 fallback；仍失敗 → `transcript: ""`。

回應：`SegmentResult`。

### 6.4 `POST /api/followup`
請求：`{ topic, audience, recentTranscript: string[] }`。用生成模型（`MODEL_ASR`，純文字）產生一句追問（第 7.3 節）。回應 `{ question: string }`。2 秒逾時由前端處理。

### 6.5 `POST /api/report`
請求：
```ts
{ topic, audience, sentences: string[], marks: Mark[], prediction: number | null, previous?: { sentences: string[]; marks: Mark[] } }
```
處理：
1. 決策模型 `choice` 題：哪一句最容易讓聽的人懂（第 8.4 節）→ `bestSentenceIndex`。句子超過 12 句時只取前 12 句。
2. 報告模型（`MODEL_REPORT`）寫回饋文字（第 9 節）。
3. 「孩子聽到的」、件數統計、前後對照、「用得好的說法」比對 → **全部用程式算**，不交給模型。

回應：
```ts
{
  bestSentenceIndex: number;
  praise: string;                 // 為什麼這句講得好（≤ 60 字）
  pressureNotes: { markId: string; why: string; rewrite: string }[];
  closing: string;                // 一句鼓勵（≤ 30 字）
  counts: { jargon: number; maybe_jargon: number; pressure: number };
  heardText: { original: string; heard: string; ttsText: string }[]; // heard 用 □，ttsText 用「嗯……」
  wellUsed?: string[];            // 再說一次時：用上了的替代說法
}
```

### 6.6 `POST /api/tts`
請求：`{ text: string }`（≤ 300 字）。伺服器呼叫 OpenRouter `POST /api/v1/audio/speech`（OpenAI 相容：`model`、`input`、`voice`、`response_format: "mp3"`），**回應是原始音訊位元組，不是 JSON**，直接串流回前端。同一段文字在瀏覽器端快取（`Map<text, blobUrl>`）。

### 6.7 `POST /api/describe`
請求：`{ transcript: string }`（整段口述合併的文字）。決策模型對 6 個要素各問一題 `noul`（第 8.5 節）。回應 `{ covered: string[]; missing: string[] }`。指示詞標記由前端程式處理。

### 6.8 `GET /api/health`
回 `{ ok: true, models: {...目前設定}, time }`；`?deep=1` 時實際打一次最小的 decisions 請求與一次極短的 chat 請求，回報延遲。用外部免費監測服務每 10 分鐘打一次 `?deep=0`、每小時打一次 `?deep=1`。

---

## 7. 生成模型（Gemini Flash Lite）：聽＋寬鬆提案＋寫替代說法

### 7.1 呼叫方式
`POST https://openrouter.ai/api/v1/chat/completions`
```json
{
  "models": ["<MODEL_ASR>", "<MODEL_ASR_FALLBACK>"],
  "messages": [
    { "role": "system", "content": "<第 7.2 節系統提示詞>" },
    { "role": "user", "content": [
      { "type": "text", "text": "<聽眾、題目、前文>" },
      { "type": "input_audio", "input_audio": { "data": "<base64，不含 data: 前綴>", "format": "wav" } }
    ]}
  ],
  "response_format": { "type": "json_schema", "json_schema": { "name": "segment", "strict": true, "schema": { } } },
  "temperature": 0,
  "max_tokens": 800,
  "provider": { "data_collection": "deny" }
}
```
- Header：`Authorization: Bearer $OPENROUTER_API_KEY`、`HTTP-Referer: $APP_URL`、`X-Title: 聽得懂嗎`。
- 先確認該模型的 `supported_parameters` 有 `response_format`／`structured_outputs`；沒有的話改成在提示詞中要求只輸出 JSON，並用 zod 驗證＋失敗重試一次。
- `data:` 前綴要不要帶：OpenRouter 文件範例兩種寫法都有，Phase 0 實測哪種能用，寫進 `DECISIONS.md`。

### 7.2 系統提示詞（放 `prompts.ts`，可依實測調整，但原則不變）
```
你是「聽的人的耳朵」。你會收到一小段臺灣人說的中文語音（約 2–8 秒，可能夾雜 AI、App、LINE 等英文詞），以及「聽眾是誰」「講者正在講什麼題目」「前面說過的話」。

請做三件事，只輸出符合 schema 的 JSON：

1. transcript：把這段語音逐字聽寫成臺灣繁體中文。
   - 照實寫，不摘要、不潤飾、不修正文法、不補講者沒說的字。
   - 英文詞維持原樣（AI、App、LINE、OTP）。
   - 加上適當的中文標點。
   - 聽不清楚或沒有人聲時，transcript 給空字串，candidates 給空陣列。

2. candidates：從 transcript 中找出「這位聽眾可能卡住」的地方。寧可多列，不要漏列——後面會有另一個模型逐一裁判。
   - type = "term"：這位聽眾可能聽不懂的詞。除了明顯的術語，也要列出大人覺得很普通、但這位聽眾可能不懂的抽象詞（例如對國小孩子：實踐、落實、概念、態度、層面、意義）。
   - type = "phrase"：可能讓聽的人不敢發問、覺得自己笨、或覺得被唸、被責備、被看輕的說法（例如：其實很簡單、這很基本、你應該知道吧、老師應該教過吧、我不是講過很多次了、這種一看就是假的啦、跟你講你也不懂）。
   - text 必須是 transcript 裡一字不差的連續片段。term 只框住詞本身；phrase 框住造成壓力的那幾個字。
   - 不要列出人名、地名、題目本身的名稱（例如「三好四給」本身不列）。

3. 每個 candidate 給 1–2 個 alternatives：
   - term：用這位聽眾聽得懂的日常說法，可以是換一個詞，或用一個短例子說明（≤ 20 字）。
   - phrase：改成讓人敢問、覺得被尊重的說法（≤ 25 字），例如「這個有點難，聽不懂隨時問我」「我們一起打 165 問問看，好不好？」。
   - 不使用任何宗教用語（佛法、菩薩、功德、業、修行等）。
   - 用臺灣用語、臺灣繁體字。
```

user 訊息的文字部分範本：
```
聽眾：{audience.description}
題目：{topic.title}
前面說過的話：{context.join(' ') || '（這是第一句）'}
請聽以下語音。
```

### 7.3 JSON schema（`schemas.ts`）
```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["transcript", "candidates"],
  "properties": {
    "transcript": { "type": "string" },
    "candidates": {
      "type": "array",
      "maxItems": 8,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["type", "text", "alternatives"],
        "properties": {
          "type": { "type": "string", "enum": ["term", "phrase"] },
          "text": { "type": "string" },
          "alternatives": { "type": "array", "minItems": 1, "maxItems": 2, "items": { "type": "string" } }
        }
      }
    }
  }
}
```

### 7.4 沉默救援追問提示詞（`/api/followup`，純文字、`max_tokens: 60`）
```
你是{audience.description}，正在聽大人講「{topic.title}」。大人突然停下來不知道接著說什麼。
根據他剛剛說的話，用這位聽眾的口吻問一個很短、好奇、友善的問題，幫他接著講下去。
- 15 個字以內，只輸出問題本身。
- 不要考他、不要糾正他、不要用宗教用語。
- 臺灣用語、臺灣繁體字。
他剛剛說：{recentTranscript}
```

---

## 8. 決策模型（OpenRouter Decisions）：裁判

### 8.1 API 要點（已查證官方文件）
- 端點：`POST https://openrouter.ai/api/alpha/decisions`（alpha 版；**不是** chat completions，chat SDK 不能用）。
- 請求：`model`、`state`（字串或陣列）、`questions`（物件，key → 問題設定）；可選 `provider`（`order`/`only`/`ignore`/`options`）、`session_id`、`user`。
- 問題型別：`noul`（是非，回 0–1 的「是」的機率）、`choice`（`criteria` 是選項 key → 定義，回 `choice` 與 `probabilities`）、`score`（`criteria` 是由低到高的陣列，回連續分數）、`box`（影像框，本專案不用）。每題都有 `instructions`，回應每題都有 `confidence`。
- 問題 key 只用 1–64 個英數、底線、連字號。
- 回應：`answers[key]`，**先檢查 `type`**；`{"type":"refusal"}`、缺 key、型別不符一律當「沒回答」→ 該候選走降級路徑（當 `maybe_jargon`），不可當成「聽得懂」。
- 輸出不收費，只收輸入費；同一請求多題共用 `state`，所以一定要**批次問**。
- 列出目前可用的決策模型：`GET https://openrouter.ai/api/v1/models?output_modalities=decisions`。
- **待實測**：Decisions 的 `provider` 欄位文件沒列 `data_collection`；Phase 0 試送 `provider: { data_collection: "deny" }`，若回 400 就拿掉，並在說明書改寫成「不保存使用者內容；請求不帶任何身分資訊」。另外確認候選模型的 context 長度（Groundhog 1 為 16K，足夠）。

### 8.2 每段的問題模板
`state`（字串）：
```
聽眾：{audience.description}
情境：講者正在跟這位聽眾講「{topic.title}」。
講者剛剛說的這句話：「{transcript}」
```
對每個候選 `i`：

| key | 型別 | instructions | criteria |
|---|---|---|---|
| `t{i}_understand`（term） | noul | 這位聽眾聽到「{text}」這個詞，能不能自己懂它的意思，不需要別人再解釋？ | `{ "true": "能自己懂", "false": "聽不懂，或只能用猜的" }` |
| `t{i}_adultjargon`（term） | noul | 一般臺灣成年人會不會覺得「{text}」是專業術語或特殊用語？ | `{ "true": "會覺得是專業或特殊用語", "false": "會覺得是日常用語" }` |
| `p{i}_pressure`（phrase） | noul | 聽到「{text}」這幾個字，這位聽眾會不會因此不敢發問，或覺得自己被唸、被責備、被看輕？ | `{ "true": "會", "false": "不會" }` |

**語言實驗**：決策模型的校準多在英文基準驗證。Phase 2 要同時測「中文 instructions」與「英文 instructions（state 仍是中文原句）」兩版，挑準的那版。英文版範本：`Would this listener understand the word "{text}" on their own without further explanation?` 等。

### 8.3 門檻（`thresholds.ts`，Phase 2 用標註資料校準後定案）
```ts
// pNot = 1 - answers[t_understand].noul
export const THRESHOLDS: Record<AudienceId, { solid: number; dashed: number; pressure: number; unexpectedAdultMax: number }> = {
  child:           { solid: 0.75, dashed: 0.50, pressure: 0.60, unexpectedAdultMax: 0.40 },
  child6:          { solid: 0.70, dashed: 0.45, pressure: 0.60, unexpectedAdultMax: 0.40 },
  foreign_student: { solid: 0.75, dashed: 0.50, pressure: 0.60, unexpectedAdultMax: 0.40 },
  parent:          { solid: 0.80, dashed: 0.60, pressure: 0.55, unexpectedAdultMax: 0.40 },
  family:          { solid: 0.80, dashed: 0.60, pressure: 0.60, unexpectedAdultMax: 0.40 },
  teen:            { solid: 0.80, dashed: 0.60, pressure: 0.60, unexpectedAdultMax: 0.40 },
  student:         { solid: 0.80, dashed: 0.60, pressure: 0.55, unexpectedAdultMax: 0.40 },
  blind_friend:    { solid: 0.80, dashed: 0.60, pressure: 0.60, unexpectedAdultMax: 0.40 },
};
```
規則：
- term：`pNot ≥ solid` → `jargon`；`dashed ≤ pNot < solid` → `maybe_jargon`；否則不標。
- term 的 `unexpected = (標記成立) && adultjargon.noul < unexpectedAdultMax`（孩子聽不懂、但大人不覺得是術語 → 「你可能沒想到的」）。
- phrase：`pressure.noul ≥ pressure` → `pressure`；否則不標。
- **門檻寧可保守**：標錯一個明顯的詞（「這工具很笨」）比漏標一個詞傷害大。
- 同一個詞在同一次練習中只在第一次出現時跳出換句話說卡片，之後仍標記但不再彈卡。

### 8.4 報告：最清楚的一句（`choice`）
`state`：聽眾、題目、所有句子編號列出（`s0: …`、`s1: …`）。
```json
{ "best": { "type": "choice",
  "instructions": "對這位聽眾來說，哪一句最容易聽懂、而且最能幫助他理解題目？",
  "criteria": { "s0": "<句子0>", "s1": "<句子1>" } } }
```
空字串的句子不放進選項。只有一句時直接選它，不呼叫。

### 8.5 模式二：要素是否說到
`state`：「講者正在跟一位看不見的朋友描述一張圖。講者說：『{transcript}』」
每個要素一題 `e{k}_covered`（noul）：「講者有沒有讓對方知道圖裡有『{要素描述}』？說法不必一樣，意思有到就算。」門檻 0.5。

### 8.6 為什麼這樣分工（說明書會用到，請在 `README` 也寫一段）
- 決策模型不生成文字，不能聽寫、不能寫替代說法 → 生成模型不可少。
- 決策模型給校準機率、不取樣 → 可以設門檻；同樣輸入應得同樣結果（Phase 2 實測），所以前後對照的數字可信。
- 生成模型「寬鬆提案」、決策模型「嚴格裁判」：提案追求不漏，裁判追求不錯。
- 只收輸入費、速度快 → 每段都能即時裁判。

---

## 9. 報告模型（Gemini 4 Hydrogen）：寫「先肯定、再提醒」

呼叫 chat completions，`response_format` 用 JSON schema，`temperature: 0.4`，`max_tokens: 700`。

系統提示詞：
```
你是一位溫暖、具體的溝通教練。講者剛剛試著跟{audience.description}講「{topic.title}」。
你會拿到他說的每一句話、他講得最清楚的一句（已選好）、以及被標出「可能卡住」的詞和「可能讓人不敢問」的話。

請輸出 JSON：
- praise：具體說出「最清楚的那一句」好在哪裡（例如用了例子、用了聽眾熟悉的東西、句子短）。≤ 60 字。不要空泛的「很棒」。
- pressureNotes：對每一句「可能讓人不敢問」的話，給 why（從聽的人的感受說，≤ 30 字）和 rewrite（改說法，≤ 25 字）。
- closing：一句鼓勵他再試一次的話，≤ 30 字。

規則：
- 先肯定、再提醒。以鼓勵代替責備。
- 只談句子，不評價這個人。不打分數。
- 不使用「錯誤」「錯」「不對」「扣分」「失敗」這些詞，改用「可能卡住」「可以換個說法」。
- 不使用宗教用語。
- 用「你」稱呼講者。臺灣用語、臺灣繁體字。
```

schema：
```json
{ "type": "object", "additionalProperties": false, "required": ["praise", "pressureNotes", "closing"],
  "properties": {
    "praise": { "type": "string" },
    "pressureNotes": { "type": "array", "items": { "type": "object", "additionalProperties": false,
      "required": ["markId", "why", "rewrite"],
      "properties": { "markId": { "type": "string" }, "why": { "type": "string" }, "rewrite": { "type": "string" } } } },
    "closing": { "type": "string" } } }
```
失敗時的備援：`praise` 用固定文案「這句你用了很具體的說法，聽的人比較容易跟上。」`pressureNotes` 直接用生成模型給的 alternatives，`why` 用「聽的人可能會覺得不好意思問」。

**後處理**：所有模型輸出的文字都過一次禁用詞檢查（錯誤、錯、不對、扣分、失敗、佛、菩薩、功德、業障、修行），命中就換成備援文案。

---

## 10. 內容資料（`src/content/`）

### 10.1 首頁三張題目卡
| 順序 | id | 標題 | 聽眾 | 小抄／說明 |
|---|---|---|---|---|
| 1（預設，最大張） | `sanhao` | 跟孩子解釋：什麼是三好四給？ | 國小三年級的孩子（約 9 歲） | 三好＝做好事、說好話、存好心；四給＝給人信心、給人歡喜、給人希望、給人方便 |
| 2 | `scam` | 提醒爸媽：LINE 投資群組的「老師」是詐騙 | 你的爸媽（70 歲左右，會用 LINE，不熟網路詐騙手法） | 你最近發現爸媽加入了一個「投資老師」的 LINE 群組 |
| 3 | `busy_today` | 跟家人說：你今天在忙什麼？ | 你的家人（不熟科技） | 你今天正在評審一場 AI 比賽 |

其他情境（展開）：`my_major` 向國中生介紹你的專業（聽眾：國中二年級學生）、`student_report` 告訴學生報告哪裡能更好（聽眾：大學一年級學生）、`describe_picture` 說給看不見的人聽（模式二）。

聽眾一律用「孩子／爸媽／家人」，**不用「奶奶」**。

`audience.description` 對照：
```ts
child: '國小三年級的孩子（約 9 歲），沒有特別的背景知識',
child6: '6 歲的幼兒園大班孩子，認得的字很少',
foreign_student: '剛來臺灣半年的外籍同學，日常中文還可以，但不懂成語和專業用語',
parent: '70 歲左右的爸媽，會用 LINE，但不熟網路和詐騙手法',
family: '不熟科技的家人',
teen: '國中二年級的學生',
student: '大學一年級的學生，剛交出第一份報告',
blind_friend: '一位看不見的朋友',
```

### 10.2 三句開場
| 題目 | 三句 |
|---|---|
| sanhao | 「三好四給就是……」「舉個例子，就像……」「這樣做的好處是……」 |
| scam | 「我最近看到……」「我有點擔心，因為……」「我們可以一起……」 |
| busy_today | 「我今天在……」「簡單說，就是……」「我覺得有趣的是……」 |
| my_major | 「我讀的是……」「它在生活裡的例子是……」「如果你喜歡……可能也會喜歡」 |
| student_report | 「你這份報告最好的地方是……」「如果再……會更好」「下次可以試試……」 |
| describe_picture | 「這張圖的中間是……」「左邊／右邊有……」「整體感覺是……」 |

### 10.3 「先唸一段」專家說法（刻意塞滿術語和壓力句）
- **三好**：「三好四給其實很簡單，就是身口意三方面的具體實踐，透過利他的精神落實在日常生活的每個層面。這個你們老師應該教過吧？」
- **資訊**：「這個 App 有開二階段驗證，驗證碼千萬不要外洩，詐騙集團的話術就是要騙你的個資。這種基本常識應該都知道吧。」
- **教育**：「你這份報告的論述架構不夠嚴謹，缺乏實證支持，建議重新梳理研究脈絡。這個我上次就講過了。」
- **醫療**：「你的檢查結果是輕度脂肪肝，屬於代謝症候群的高風險族群，建議調整生活型態。這個不難，照做就好。」

### 10.4 沉默救援預備問題（API 失敗時輪流用）
- sanhao：「那你今天有做好事嗎？做了什麼？」「說好話是什麼樣的話？」「給人方便是什麼意思？」
- scam：「你怎麼知道他是騙人的？」「那我要怎麼辦？」「可是群組裡大家都說有賺耶？」
- busy_today：「那個比賽在比什麼？」「你覺得哪個最厲害？」「AI 是什麼啊？」
- 通用：「然後呢？」「可以舉個例子嗎？」「那是什麼意思？」

### 10.5 模式二插畫要素（自行畫原創 SVG：公園一景）
1. 中間一座黃色的溜滑梯
2. 溜滑梯上一個穿紅衣服的小孩
3. 左下角一隻咖啡色的狗
4. 右邊長椅上坐著一位老人
5. 背景一棵大樹
6. 天空中一顆藍色氣球

### 10.6 首頁自動播放範例資料（寫死）
```ts
{
  sentence: '三好四給其實很簡單，就是身口意的實踐。',
  marks: [
    { text: '其實很簡單', kind: 'pressure', alternatives: ['這個有點難，聽不懂隨時問我'] },
    { text: '身口意', kind: 'jargon', alternatives: ['做的事、說的話、心裡想的'] },
    { text: '實踐', kind: 'maybe_jargon', unexpected: true, alternatives: ['真的去做'] },
  ],
  rewrite: '三好就是做好事、說好話、存好心。比如看到同學跌倒，扶他起來，就是做好事。聽不懂隨時問我喔。',
}
```

### 10.7 示範模式資料（`demoFixtures.ts`）
為三題各準備一組**寫死的完整練習結果**（第一次＋再說一次的逐字稿、標記、報告），不需要麥克風、不呼叫任何 AI。內容要符合方案中的示範數字：三好題第一次「3 個詞、2 句」，第二次「1 個詞、0 句」。防詐題要包含「我不是講過幾百次了嗎」「這種一看就是假的啦」（pressure）與「話術、App、驗證碼、個資」（jargon），替代說法「我們一起打 165 問問看，好不好？」，虛擬聽眾第一次的話「又被唸了……下次收到這種訊息，還是別跟他說好了。」AI 題要包含「AI、大型語言模型、App、即時語音辨識」。

---

## 11. 介面文案（`src/copy.ts`，集中管理）

### 11.1 固定文案
- 主標：聽得懂嗎？
- 副標：讓好意被聽懂
- 定位句：不是教你更會說，而是讓你的好意，真的被對方聽懂。
- 結語（報告頁與詞卡底部）：先讓人聽得懂，好意才送得到。
- 預測落差說明：講的人常常高估對方聽懂了多少，這很正常。
- 判斷中：聽的人想一下……
- 沒聽清楚：這句沒聽清楚，繼續說就好
- 保底大標：你比自己以為的更會說
- 隱私：不錄影、不保存你的聲音和內容

### 11.2 虛擬聽眾即時反應（依 mood，隨機挑一句）
- confused：「嗯？那是什麼意思？」「我好像沒聽懂……」
- nervous：「那……我還可以問嗎？」「（不太敢說話）」
- smile：「喔～我懂了！」「原來是這樣！」
- 防詐題 nervous 專用：「又被唸了……」

### 11.3 再說一次收尾話
- pressure 從 >0 變 0：「你說可以問，我就敢問了。」
- jargon 明顯減少：「這次我聽得懂耶！」
- 都沒變：「換個說法真的不容易，我們再試一次？」
- 防詐題改善：「好，那我們一起打 165 問問看。」

---

## 12. 穩定性、隱私、防濫用、成本

### 12.1 隱私
- chat completions 請求一律帶 `provider: { "data_collection": "deny" }`；Decisions 依第 8.1 節實測結果處理。
- 伺服器日誌只記：路由、`seq`、模型 ID、延遲、HTTP 狀態、OpenRouter 回報的 `cost`。**禁止記錄 transcript、候選、音訊**。寫一個 `log()` 包裝，型別上就不允許傳字串內容。
- 不使用任何第三方分析工具（不放 GA）。若需要用量數字，只用 Vercel 內建 Analytics 的頁面瀏覽數。

### 12.2 防濫用（網站公開、免登入）
1. OpenRouter 金鑰設**消費上限**（例如 20 美元）＋用量警示 email。
2. Vercel Firewall 規則：`/api/*` 依 IP 限流（例如每分鐘 60 次、`/api/tts` 每分鐘 20 次）。
3. 函式內：每個 session token 最多 `MAX_SEGMENTS_PER_SESSION` 段、`MAX_AUDIO_SECONDS_PER_SESSION` 秒。計數要跨函式實例，請用 Vercel Marketplace 的 Upstash Redis（免費額度足夠）；若不想多一個服務，退而求其次只靠第 2 點並在 `DECISIONS.md` 記下取捨。
4. 驗證音訊大小、長度、`text` 長度；超過就回 413。
5. 超過額度時前端顯示：「今天練習的人太多了，先看示範好嗎？」→ 示範模式。

### 12.3 示範模式（麥克風失敗、API 失敗、額度用完時的保底）
- 入口：出題頁權限被拒、`/api/health` 失敗、連續 3 段都失敗、額度用完。
- 播放 `demoFixtures` 的完整流程，畫面與真的一樣，頂端小字「這是示範，不是你的聲音」。
- 報告頁、再說一次、詞卡都要能在示範模式走完。

### 12.4 部署與凍結
- `main` 分支 = 正式環境；其他分支 = 預覽。
- 11/30 送件前設定好正式網址，**12/01–12/23 不推新版**；出問題用 Vercel 的 Instant Rollback 回到前一個部署。
- 外部監測打 `/api/health`，失敗時寄信。
- Vercel 方案：Hobby 限非商業個人使用；本作品為學生參賽、無營收。若有疑慮，評審期間改用 Pro。

### 12.5 成本（參考，以 OpenRouter 頁面為準）
- Gemini 3.5 Flash Lite 音訊輸入約每百萬 token 0.30 美元。
- Groundhog 1 每百萬輸入 token 0.035 美元、輸出 0 元。
- 每次練習成本應遠低於 1 美分；Phase 1 結束時實測並回報「一次練習平均花多少錢」。

---

## 13. 評估工具（不部署，給說明書數據用）

### 13.1 `scripts/eval-asr.ts`：比較兩支 Flash Lite
- 輸入：`eval/asr/*.wav`＋對應的 `*.txt` 人工逐字稿（三題示範講稿的真實錄音，每題至少 10 段，含中英夾雜）。錄音者自己的聲音只用於測試、不放進影片或網站。
- 指標：字元錯誤率（CER，先把標點去掉）、簡體字比例（opencc 轉換前後差異字數）、英文詞保留率（AI、App、LINE 等）、延遲 p50／p95、每段成本。
- 輸出 Markdown 表格到 `eval/results/asr.md`。

### 13.2 `scripts/eval-decisions.ts`：比較 2–3 支決策模型
- 輸入：`eval/labeled.jsonl`，100 筆人工標註：
  ```json
  {"audience":"child","topic":"sanhao","sentence":"……","candidate":"實踐","type":"term","label_not_understand":1,"label_adult_jargon":0}
  {"audience":"parent","topic":"scam","sentence":"……","candidate":"我不是講過幾百次了嗎","type":"phrase","label_pressure":1}
  ```
  （請先幫忙產生 100 筆候選句子的草稿，標籤欄留空，由人工填；term 與 phrase 約 7:3，涵蓋 child／parent／family 三種聽眾，正負例都要有。）
- 對每支模型 × 中文／英文 instructions 兩版：
  - 準確率、F1（用預設門檻）、AUC、Brier score（校準程度）
  - 決定性：同一請求打兩次，答案機率差異的最大值
  - 延遲 p50／p95、每 100 筆成本
- 依結果建議最佳模型、語言版本與門檻，輸出 `eval/results/decisions.md`。

### 13.3 前後測紀錄表（給人工測試用）
產生 `eval/pretest-form.md`：受測者代號、預測幾成、第一次標記件數（三類）、第二次件數、主觀感受一句、有沒有「原來如此」的時刻（有／沒有＋在哪一步）。8–10 人。

---

## 14. 驗收清單（送件前全部要過）

**體驗**
- [ ] 打開首頁 3 秒內看到自動播放範例在動，不需要任何操作。
- [ ] 從首頁到開始說話 ≤ 3 次點擊（題目卡 → 拖滑桿 → 開始說）。
- [ ] 停頓後 ≤ 2.5 秒（p50）出現逐字稿；標記在逐字稿之後淡入。
- [ ] 三好題用預設講稿「三好四給其實很簡單，就是身口意的實踐」講，能穩定標出「其實很簡單」「身口意」，「實踐」出現在「你可能沒想到的」。
- [ ] 報告頁五個區塊順序正確；「孩子聽到的」能播放且空格唸成「嗯……」。
- [ ] 再說一次後有前後對照、空格消失對照、用得好的說法、收尾話。
- [ ] 講得很好時出現保底報告。
- [ ] 沉默 4 秒出現追問；API 斷線時用預備問題。
- [ ] 模式二能走完並顯示 x／6。
- [ ] 詞卡能複製、能存成圖片。
- [ ] 麥克風權限被拒 → 示範模式能完整走完。

**原則**
- [ ] 全站搜尋不到「錯誤」「說人話」「奶奶」、宗教用語、分數顯示。
- [ ] 全站與原始碼公開部分沒有成員姓名、校名。
- [ ] 不開鏡頭；Network 面板確認沒有把音訊或逐字稿送到 OpenRouter 以外的地方。
- [ ] 伺服器日誌抽查沒有任何使用者內容。

**裝置**
- [ ] iPhone Safari、Android Chrome、桌機 Chrome／Safari／Edge 都能完成一次完整練習。
- [ ] 手機直式與筆電寬螢幕版面都正常（筆電版：句子列表與虛擬聽眾左右並排）。

**穩定**
- [ ] OpenRouter 消費上限已設、Vercel 限流規則已啟用、`/api/health` 監測已設。
- [ ] 正式部署 ID 已記錄，回滾流程演練過一次。

---

## 15. 開發順序與里程碑

| Phase | 日期 | 內容 | 驗收 |
|---|---|---|---|
| 0 | 11/22 | 建 Vercel 專案、環境變數、`/api/health`；用 3 段測試錄音實測 Gemini 3.5／3.1 Flash Lite（`data:` 前綴、JSON schema、繁體、延遲）；實測一次 Decisions 請求（含 `data_collection` 是否被接受）；確認 TTS 模型與中文聲音 | `DECISIONS.md` 寫下 ASR 模型、音訊格式寫法、Decisions 隱私設定、TTS 模型與聲音 |
| 1 | 11/23–24 | 主流程最小可用版：出題頁 → VAD 切段 → `/api/segment`（生成＋裁判）→ 即時雷達畫面三種標記、虛擬聽眾表情 → 簡易報告；iPhone Safari 與筆電實測 | 能用手機完整講完三好題並看到標記；回報延遲與每次練習成本 |
| 2 | 11/25 | 產生 100 筆標註草稿 → 人工標註 → `eval-decisions.ts` 比較 2–3 支決策模型與中英 instructions → 定模型與門檻（含「意外難詞」） | `eval/results/decisions.md`；門檻寫入 `thresholds.ts` |
| 3 | 11/26–27 | 先猜滑桿、完整報告（預測對照、最清楚的一句、孩子聽到的＋TTS、意外／常見分組、不敢問的話）、再說一次與前後對照、詞卡、三道保險、保底報告、模式二、三張題目卡與其他情境；示範模式、限流、消費上限、健康監測 | 第 14 節「體驗」全部打勾 |
| 4 | 11/28 | 修前後測發現的問題；跑第 14 節全部項目；準備錄影用的乾淨畫面（可加 `?demo=video` 參數隱藏開發資訊） | 第 14 節全部打勾 |
| 5 | 11/29 | 只修 bug，不加功能；產出說明書需要的資料：架構圖（Mermaid）、雙模型分工說明、模型比較表、前後測統計 | 交付說明書素材 |
| 6 | 11/30 | 正式部署、記錄部署 ID、凍結 | 送件 |

---

## 16. 不要做的事

- 不要加登入、帳號、資料庫存使用者內容。
- 不要開鏡頭、不要做人臉或表情偵測。
- 不要顯示任何分數、百分比、等級、排行榜。
- 不要把「實際聽懂幾成」算出來和預測對比（假精確）。
- 不要用 OpenRouter Auto Router，也不要讓模型每次自動換。
- 不要從外部 CDN 載入 VAD 模型或字型（評審期間外部服務掛掉會連帶失效）；字型用系統字或自帶 Noto Sans TC 子集。
- 不要使用任何既有卡通角色、商標、名人照片當虛擬聽眾或插畫。
- 不要在評審期間（12/01–12/23）推新版。

---

## 附錄 A：說明書會用到的技術重點（請在 README 維護）
1. 架構圖：瀏覽器（VAD 切段）→ Vercel Function（東京）→ OpenRouter：Gemini Flash Lite（聽寫＋提案＋替代說法）→ 決策模型（校準機率裁判）→ 合併 → 畫面；報告另用 Gemini 4 Hydrogen；播放用 OpenRouter TTS。
2. 「生成模型提案、決策模型裁判」的分工與理由（第 8.6 節）。
3. 決策模型比較結果表（第 13.2 節）。
4. 隱私做法：不錄影、不存音訊與逐字稿、預測與詞卡只在瀏覽器、請求拒絕資料收集。
5. 開發時使用的 AI 工具揭露：AI 程式助理（開發）；執行時的 Gemini 3.5 Flash Lite、Gemini 4 Hydrogen、決策模型、Silero VAD、OpenRouter TTS。

## 附錄 B：官方文件連結（實作時以這些為準）
- OpenRouter 音訊輸入：https://openrouter.ai/docs/guides/overview/multimodal/audio
- OpenRouter Decisions API：https://openrouter.ai/docs/guides/features/decisions
- OpenRouter TTS：https://openrouter.ai/docs/guides/overview/multimodal/tts
- OpenRouter STT（備援）：https://openrouter.ai/docs/guides/overview/multimodal/stt
- OpenRouter 隱私與資料保留：https://openrouter.ai/docs/guides/privacy/zero-data-retention
- Silero VAD 瀏覽器套件：https://github.com/ricky0123/vad
- Vercel Functions 限制：https://vercel.com/docs/functions/limitations
- Vercel 合理使用規範：https://vercel.com/docs/limits/fair-use-guidelines
- 競賽官網：https://3goodai.fgu.edu.tw/
