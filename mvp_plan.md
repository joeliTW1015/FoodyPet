# NutriPet（食光萌寵）— AI 飲食陪伴與協同養成 PWA 專案企劃書（MVP 執行規格書）

> **文件定位**：本文件為提供給開發 AI Agent 直接執行的完整工程與產品規格書（Project Blueprint）。本 MVP 採**純前端本地運行（Local-First PWA）**架構，免架設後端伺服器，直接使用使用者提供的 Google Gemini API Key 進行多模態飲食辨識，快速驗證核心互動體驗。

---

## 1. 產品架構與純前端 PWA 網頁規範

### 1.1 產品核心定位與 MVP 範疇

- **核心理念**：以「療癒陪伴、低門檻記錄、同理心連結」為核心的遊戲化飲食追蹤 PWA。玩家透過拍照記錄飲食，食物轉化為寵物的營養能量——「寵物吃得好不好，就是玩家吃得好不好」。
- **架構原則**：採用 **「通用健康引擎（Account/Shared Pool）＋ 專屬互動外觀（Pet Skins & Buffs）」** 的雙軌架構。
  - **個人帳號層**：保存個人飲食紀錄、經驗值（XP）、等級（Level）、代幣（NutriCoins）、已解鎖寵物圖鑑與房間裝飾。
  - **寵物狀態池層**：支援「單人模式」與「多人協同共養模式（MVP 階段可先以本地模擬隊友或匯出/匯入同步碼驗證體驗）」，共用同一套多維狀態數值（活力值、肌肉值、淨化值）。切換寵物外觀時，個人紀錄與等級完全保留不重置。
- **MVP 排除項目**：本階段為早期快速驗證原型（MVP），**不包含**後端伺服器與資料庫架設、商業付費訂閱內購、醫療合規審計與自建龐大食物營養資料庫（直接依賴 Google Gemini API 多模態辨識與使用者手動營養標示覆寫）。

### 1.2 純前端 PWA 技術棧與桌面安裝規範

- **技術棧建議**：
  - **前端框架**：React + Vite + TypeScript + Tailwind CSS（輕量、啟動快、易於打包成純靜態 PWA）。
  - **狀態管理與本地持久化**：Zustand（搭配 `persist` middleware 存入 `localStorage`）與 IndexedDB（儲存壓縮後的歷史飲食照片）。
  - **AI 串接方式**：前端直接透過 `@google/genai` SDK 呼叫 Google Gemini API。API Key 支援從 `.env.local`（`VITE_GEMINI_API_KEY`）讀取，或於 App 設定頁讓使用者自行貼上並儲存於本地 `localStorage`（僅限 MVP 本地測試使用）。
- **PWA 核心配置（`manifest.json` & Service Worker）**：
  - 使用 `vite-plugin-pwa` 自動生成 Service Worker 與 Manifest。
  - `display: "standalone"`、`orientation: "portrait"`（行動端優先，桌面端置中模擬手機視口，支援「安裝到桌面 / 加入主畫面」）。
  - 支援 **Web App Manifest Shortcuts**（長按圖示直接觸發 `/?action=camera` 一鍵開啟相機拍照）。
  - 支援瀏覽器本地 **Notification API**（當頁面開啟或透過 Service Worker 排程時，依玩家設定的目標打卡頻率發送溫和提醒）。
- **極速首屏與互動動線（Daily Loop）**：
  1. **開屏直達寵物主畫面（0 層級跳轉）**：開啟 App 首屏即為寵物房間畫布，頂部顯示「活力值 / 肌肉值 / 淨化值」三條狀態條與當前代幣餘額，底部中央設置醒目的 **「一鍵拍照餵食（FAB）」** 按鈕。
  2. **新手引導（Goal-Oriented Onboarding）**：
     - 首次開啟僅需 3 步（若未設定 API Key 則先引導輸入）：
       1. 選擇主要飲食目標（多選一或複選：多吃蔬果 / 增肌高蛋白 / 減糖控油）。
       2. 設定預期打卡頻率（低頻：每 2 天 1 次 / 隨緣特定飲食記錄；中頻：每日 1 餐；高頻：每日 3 餐）。
       3. 系統依據目標自動配發初始寵物（例如偏重蔬果配發「蔬果貓」，偏重蛋白質配發「健身狗」），並引導完成首次拍照餵食教學。

---

## 2. 核心 AI 多模態影像識別與營養標示覆寫邏輯（Google Gemini API）

### 2.1 Google Gemini API 接入規範

- **模型選用**：使用 `gemini-2.5-flash`（兼顧低延遲、多模態視覺理解與結構化 JSON 輸出穩定性）。
- **輸入組合（Multimodal Input）**：
  1. **食物影像（`image/jpeg` 或 `image/webp`）**：使用者拍攝或相簿選取的餐點照片（前端以 Canvas 壓縮至長邊 $\le 1024\text{px}$ 以加快推論與節省本地空間）。
  2. **文字補充說明（`userNote`，選填）**：例如「去皮雞胸肉、半碗白飯、無糖綠茶」。
  3. **手動營養標示覆寫資料（`nutritionOverride`，選填，最高優先級）**：當使用者購買超商便當、手搖飲或包裝食品時，可直接輸入包裝上的已知數值（熱量 `kcal`、蛋白質 `protein_g`、糖 `sugar_g`、脂肪 `fat_g`、蔬果份數 `veggie_servings`）。

### 2.2 營養標示覆寫優先邏輯（Override Precedence Rule）

當組裝 Prompt 送交 Gemini API 時，必須嚴格執行 **「手動營養標示 ＞ 使用者文字備註 ＞ 影像視覺估算」** 的覆寫規則：

- **模式 A（純影像 / 影像＋文字備註）**：由 Gemini 根據影像內容與備註估算各營養維度。
- **模式 B（存在 `nutritionOverride` 欄位）**：
  - 凡使用者有填寫的數值欄位，**強制鎖定為最終數值**，禁止 LLM 自行修改或重新估算該欄位（且前端收到回應後，程式碼層需再做一次強制覆寫確保 100% 精準）。
  - LLM 僅負責：
    1. 結合「已鎖定的營養標示數值」與「食物照片」（例如判斷食物是否為油炸物、含糖手搖飲或原型食物），完成未填寫欄位的補全（例如包裝未標示蔬菜份數時，依照片估算 `veggieServings`）。
    2. 產出寵物擬人化回饋評語（`petReactionText`）。

### 2.3 Gemini Structured Outputs（JSON Schema 規範）

呼叫 `generateContent` 時必須啟用 `responseMimeType: "application/json"` 與嚴格的 `responseSchema`：

```json
{
  "type": "object",
  "properties": {
    "foodName": { "type": "string", "description": "餐點名稱（繁體中文）" },
    "categoryTags": {
      "type": "array",
      "items": {
        "type": "string",
        "enum": [
          "VEGGIE_FRUIT",
          "HIGH_PROTEIN",
          "WHOLE_GRAIN",
          "HIGH_SUGAR",
          "DEEP_FRIED",
          "ULTRA_PROCESSED",
          "WATER_CLEAN"
        ]
      }
    },
    "nutrition": {
      "type": "object",
      "properties": {
        "caloriesKcal": { "type": "number" },
        "proteinGrams": { "type": "number" },
        "sugarGrams": { "type": "number" },
        "fatGrams": { "type": "number" },
        "veggieServings": { "type": "number", "description": "估算蔬果份數（1份約100g）" },
        "isOverrideApplied": { "type": "boolean" }
      },
      "required": ["caloriesKcal", "proteinGrams", "sugarGrams", "fatGrams", "veggieServings", "isOverrideApplied"]
    },
    "healthAssessment": {
      "type": "object",
      "properties": {
        "junkFoodSeverity": {
          "type": "integer",
          "minimum": 0,
          "maximum": 3,
          "description": "0=健康原型, 1=輕微負擔, 2=高糖/高油, 3=重度垃圾食物"
        },
        "isCleanHydration": { "type": "boolean", "description": "是否為白開水、無糖茶或清淡排毒飲食" }
      },
      "required": ["junkFoodSeverity", "isCleanHydration"]
    },
    "petReactionText": { "type": "string", "description": "寵物吃到這餐時的療癒互動台詞（30字內）" }
  },
  "required": ["foodName", "categoryTags", "nutrition", "healthAssessment", "petReactionText"]
}
```

### 2.4 送出前確認與一鍵微調 UI 流程

- 拍照或輸入標示後，畫面顯示 **「魔法飼料轉化預覽卡」**：
  - 展示 AI 辨識出的食物名稱、預計轉化出的飼料類型（如「鮮蔬能量粒 ×2」、「高蛋白肉乾 ×1」或「高糖負擔警告」）。
  - 提供「一鍵份量微調（0.5 份 / 1 份 / 1.5 份）」與「手動輸入營養標示」折疊面板，玩家確認後點擊「餵食寵物」才正式寫入本地狀態並觸發動畫。

---

## 3. 寵物照護與獎勵數據規則

### 3.1 吃什麼養什麼：三維狀態指標設計（0 ~ 100 分）

單一寵物同時承載三個獨立維度的健康指標，明確區分「營養攝取不足」與「攝取不健康垃圾食物」兩種截然不同的狀態表現：

| 狀態指標 | 英文鍵名 | 對應飲食行為 | 數值計算公式（單餐餵食增量 $\Delta$） | 低數值負面狀態表現（不採死亡懲罰，改採療癒警示） |
| :--- | :--- | :--- | :--- | :--- |
| **活力值** | `vitality` | 蔬菜、水果、膳食纖維、原型全穀 | $\Delta V = \min(35, \text{veggieServings} \times 12 + \text{hasWholeGrain} \times 5)$ | **$< 40$（營養不足型）**：寵物呈現「無精打采、打哈欠、動作變慢、頭上冒出枯萎小葉子」，需補充蔬果恢復元氣。 |
| **肌肉值** | `muscle` | 優質蛋白質（雞胸、魚、蛋、豆類、乳製品） | $\Delta M = \min(35, \lfloor \text{proteinGrams} / 10 \rfloor \times 8)$ | **$< 40$（營養不足型）**：寵物呈現「軟趴趴、趴在地上沒力氣、體態消瘦」，需補充蛋白質恢復體力。 |
| **淨化值** | `purity` | 減糖、控油、喝水、清淡飲食（反面：含糖飲料、油炸、重鹹加工食品） | ・健康/清淡餐（`junkFoodSeverity == 0`）：$\Delta P = +10$（純水/無糖茶額外 $+8$）<br>・垃圾食物（`junkFoodSeverity >= 1`）：$\Delta P = -(\text{junkFoodSeverity} \times 12)$ | **$< 40$（負擔過載型）**：寵物呈現「腸胃不適、頭暈轉圈、臉頰鼓鼓冒汗珠」，明確區別於餓肚子，需透過喝水或清淡飲食進行「淨化」。 |

- **綜合健康狀態判定（`overallState`）**：
  - **閃耀完美態（`RADIANT`）**：三項指標皆 $\ge 75$。寵物在房間裡快樂跳躍、散發療癒微光。
  - **健康日常態（`HEALTHY`）**：三項指標皆 $\ge 40$，且至少一項 $< 75$。
  - **疲倦缺營養態（`FATIGUED`）**：`purity >= 40`，但 `vitality < 40` 或 `muscle < 40`。
  - **腸胃負擔頭暈態（`BLOATED`）**：`purity < 40`（優先顯示此狀態，提醒玩家減少糖油並多喝水）。

### 3.2 代幣與經驗值獎勵規則（NutriCoins & Account XP）

1. **拍照記錄即時獎勵（只要拍照就給獎，降低罪惡感）**：
   - 每次完成有效餐點拍照並餵食：基礎獲得 **`+15 NutriCoins`** 與 **`+20 Account XP`**（每日上限 4 次）。
   - 即使拍的是含糖飲料或炸雞，依然發放基礎 `+15 NutriCoins`（獎勵「誠實記錄」的行為），僅影響寵物的 `purity` 淨化值。
   - **營養均衡額外紅利**：單餐同時滿足 `veggieServings >= 1`、`proteinGrams >= 15` 且 `junkFoodSeverity == 0`，額外獲得 **`+10 NutriCoins`**。
   - **寵物專屬代幣加成（Pet Buff）**：若當前出戰寵物與該餐主要營養標籤匹配（例如「蔬果貓」吃到 `VEGGIE_FRUIT` 餐點，或「健身狗」吃到 `HIGH_PROTEIN` 餐點），該餐代幣獲得 **`+20%` 加成**（無條件進位）。
2. **健康狀態維持獎勵（Passive Maintenance Reward）**：
   - 系統於玩家開啟 App 時依據時間戳記補算，每 **6 小時** 結算一次寵物狀態：
     - 當寵物處於 **`RADIANT`（三維皆 $\ge 75$）** 時，每 6 小時自動產出 **`+10 NutriCoins`** 放入房間寶箱。
     - 當寵物處於 **`HEALTHY`（三維皆 $\ge 40$）** 時，每 6 小時自動產出 **`+5 NutriCoins`**。
     - 若處於 `FATIGUED` 或 `BLOATED` 狀態，則暫停產出維持獎勵，直到狀態恢復。
3. **代幣消耗管道（Token Sink — 參考 Pikmin 療癒佈置玩法）**：
   - **解鎖新寵物外觀**：花費 `150 ~ 300 NutriCoins` 解鎖圖鑑中的新角色。
   - **寵物房裝飾（Room Deco）**：花費 `50 ~ 200 NutriCoins` 購買壁紙、地毯、盆栽、窗景。
   - **互動玩具（Interactive Toys）**：花費 `80 ~ 250 NutriCoins` 購買貓跳台、啞鈴、瑜珈墊、飲水噴泉，放置於房間後寵物會定時與玩具觸發專屬動畫。

---

## 4. 單一寵物外觀展示與解鎖/變更機制

### 4.1 單一主寵展示架構

- 主畫面（Dashboard）一次僅展示 **1 隻「當前陪伴主寵（Active Pet）」**，避免多寵同時餓肚子帶來的照護焦慮。
- 寵物資料與三維狀態數值儲存於 `PetRoomState`（狀態池），而寵物品種/造型儲存於 `PetSpeciesCatalog`，兩者完全解耦。

### 4.2 初始與 MVP 寵物圖鑑配置

MVP 階段內建 4 款核心療癒角色（使用 SVG / CSS 動畫或 2D 插畫）：

1. **蔬果貓（Veggie Cat — 初始免費/目標匹配解鎖）**：
   - 外觀特徵：戴著小葉子頭飾的柔和粉彩橘白貓咪。
   - 專屬互動與加成：記錄 `VEGGIE_FRUIT` 餐點時觸發「開心抱胡蘿蔔轉圈」動畫，代幣 `+20%`。
2. **健身狗（Fitness Dog — 初始免費/目標匹配解鎖）**：
   - 外觀特徵：繫著運動頭帶、體態精實健美的柔和粉彩小狗。
   - 專屬互動與加成：記錄 `HIGH_PROTEIN` 餐點時觸發「舉小啞鈴充血歡呼」動畫，代幣 `+20%`。
3. **清泉水豚（Hydration Capybara — 商店解鎖 `150 NutriCoins`）**：
   - 外觀特徵：頭頂橘子、泡在溫泉木桶裡的淡定水豚。
   - 專屬互動與加成：記錄 `WATER_CLEAN` 或無糖飲品時觸發「頭頂橘子冒泡放鬆」動畫，淨化值回復額外 `+3`。
4. **全能熊貓（Balance Panda — 成就解鎖：帳號等級達 Lv.5 或商店解鎖 `250 NutriCoins`）**：
   - 外觀特徵：抱著竹筍與飯糰的圓滾滾熊貓。
   - 專屬互動與加成：任意健康餐（`junkFoodSeverity == 0`）代幣 `+15%`。

### 4.3 隨時切換與傳承機制

- 玩家可隨時進入 **「寵物圖鑑（Pet Wardrobe）」**，點擊任一已解鎖寵物並按下「切換陪伴」。
- **無損繼承**：當前房間的 `vitality`、`muscle`、`purity` 三維數值、房間裝飾擺設、個人帳號 `Level` 與 `XP` **100% 完整保留，絕不歸零**。

---

## 5. 協同共養的貢獻份額制與狀態相對衰減處理

### 5.1 目標相對衰減機制（Goal-Relative Decay）

將每個玩家的 **個人打卡目標頻率（`targetMealsPerDay`）** 轉化為其專屬的衰減時間常數：

- **玩家目標頻率檔位（`FrequencyTier`）**：
  - `HIGH`（三餐自律型）：`targetMealsPerDay = 3`（基準週期 $T_{\text{base}} = 8\text{ 小時}$）
  - `MEDIUM`（每日一餐型）：`targetMealsPerDay = 1`（基準週期 $T_{\text{base}} = 24\text{ 小時}$）
  - `LOW`（隨緣/特定飲食型）：`targetMealsPerDay = 0.5`（每 2 天 1 次，基準週期 $T_{\text{base}} = 48\text{ 小時}$）

- **個人狀態衰減公式（每小時衰減率 $D_i$）**：
  $$D_i = \frac{18}{T_{\text{base}, i}} \quad (\text{點/小時})$$
  - `HIGH`：每小時衰減 $2.25$ 點。
  - `MEDIUM`：每小時衰減 $0.75$ 點。
  - `LOW`：每小時衰減 $0.375$ 點。
- **休眠保護下限（Anti-Death Floor）**：單純因時間流逝造成的衰減**最低只會將數值降至 `25 分`**（進入低電量待機/無精打采狀態），**永遠不會導致寵物死亡或清空進度**。

### 5.2 多人協同共養：貢獻份額制（Contribution Share Pool）

> **純前端 MVP 實作說明**：由於本階段無後端伺服器，請在介面提供「**模擬共養房間（Co-op Simulator）**」模式，允許玩家新增 1~2 位不同頻率的模擬隊友（或透過匯出/匯入 JSON 狀態碼與朋友交換進度），用來實際測試與驗證以下份額制公式的體驗。

1. **份額權重計算（平方根平滑權重）**：
   $$W_i = \frac{\sqrt{\text{targetMealsPerDay}_i}}{\sum_{j=1}^{N} \sqrt{\text{targetMealsPerDay}_j}}$$
2. **個人子能量池（Sub-Pool）與總池彙整**：
   - 每個維度皆為各成員獨立維護一組子數值 $(V_i, M_i, P_i) \in [0, 100]$，各自套用自己的衰減速率 $D_i$。
   - **寵物最終顯示狀態（Room Total Score）** 為加權總和：
     $$V_{\text{total}} = \sum_{i=1}^{N} W_i \cdot V_i, \quad M_{\text{total}} = \sum_{i=1}^{N} W_i \cdot M_i, \quad P_{\text{total}} = \sum_{i=1}^{N} W_i \cdot P_i$$
   - **團隊加油溢出（Team Synergy +3）**：任一成員餵食健康餐點或淨化飲品時，除了提升自己的子能量池，額外幫全體隊友的對應數值回復 $+3$ 點。
   - **無損退出**：退出共養回到單人模式時，直接將玩家當前的個人子能量池 $(V_i, M_i, P_i)$ 還原為單人房間數值，個人等級、代幣與寵物圖鑑完全不受影響。

---

## 6. 給 AI Agent 的實作步驟、API 呼叫指引與驗收標準

### 6.1 核心資料模型（TypeScript Interfaces）

```typescript
export type FrequencyTier = 'HIGH' | 'MEDIUM' | 'LOW';
export type PetSpeciesId = 'veggie_cat' | 'fitness_dog' | 'hydration_capybara' | 'balance_panda';
export type OverallPetState = 'RADIANT' | 'HEALTHY' | 'FATIGUED' | 'BLOATED';

export interface UserProfile {
  uid: string;
  displayName: string;
  level: number;
  xp: number;
  coins: number;
  frequencyTier: FrequencyTier; // HIGH=3, MEDIUM=1, LOW=0.5
  dietaryGoals: ('VEGGIE' | 'PROTEIN' | 'LOW_SUGAR')[];
  unlockedPets: PetSpeciesId[];
  unlockedDecos: string[];
  dailyFeedCount: number;
  lastFeedDate: string; // YYYY-MM-DD
}

export interface MemberSubPool {
  uid: string;
  displayName: string;
  frequencyTier: FrequencyTier;
  weight: number; // 平方根平滑權重，總和為 1
  vitality: number; // 0-100
  muscle: number;   // 0-100
  purity: number;   // 0-100
  lastUpdatedAt: number; // Unix timestamp (ms)
}

export interface PetRoomState {
  roomId: string;
  mode: 'SOLO' | 'COOP';
  activePetSpecies: PetSpeciesId;
  petName: string;
  equippedDecos: { slot: 'WALL' | 'FLOOR' | 'TOY'; decoId: string }[];
  members: Record<string, MemberSubPool>;
  aggregatedStats: {
    vitality: number;
    muscle: number;
    purity: number;
    overallState: OverallPetState;
  };
  lastRewardSettledAt: number;
}

export interface NutritionOverrideInput {
  caloriesKcal?: number;
  proteinGrams?: number;
  sugarGrams?: number;
  fatGrams?: number;
  veggieServings?: number;
}
```

### 6.2 Google Gemini API 前端呼叫指引（`@google/genai`）

```typescript
import { GoogleGenAI, Type } from '@google/genai';

export async function analyzeMealWithGemini(params: {
  apiKey: string;
  imageBase64: string;
  mimeType: string;
  userNote?: string;
  nutritionOverride?: NutritionOverrideInput;
}) {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });

  const overridePrompt = params.nutritionOverride
    ? `【最高優先級：手動營養標示覆寫】
使用者已提供包裝上的精準營養標示如下：
${JSON.stringify(params.nutritionOverride)}
嚴格規則：上述有提供的數值欄位必須原封不動採用，絕對不可自行修改！請結合食物圖片判斷餐點名稱、食物分類標籤（是否油炸/含糖）、補齊未填寫的欄位（如蔬果份數），並生成寵物療癒回饋台詞。`
    : `請根據食物圖片${params.userNote ? `與使用者備註：「${params.userNote}」` : ''}，合理估算餐點營養成分與分類標籤，並生成寵物療癒回饋台詞。`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [
      {
        inlineData: {
          data: params.imageBase64,
          mimeType: params.mimeType,
        },
      },
      `你是一個療癒飲食養成遊戲「NutriPet」的營養分析引擎。
${overridePrompt}
請輸出繁體中文 JSON，語氣溫暖可愛、不帶說教與責備。`,
    ],
    config: {
      responseMimeType: 'application/json',
      temperature: 0.2,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          foodName: { type: Type.STRING },
          categoryTags: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING,
              enum: [
                'VEGGIE_FRUIT',
                'HIGH_PROTEIN',
                'WHOLE_GRAIN',
                'HIGH_SUGAR',
                'DEEP_FRIED',
                'ULTRA_PROCESSED',
                'WATER_CLEAN',
              ],
            },
          },
          nutrition: {
            type: Type.OBJECT,
            properties: {
              caloriesKcal: { type: Type.NUMBER },
              proteinGrams: { type: Type.NUMBER },
              sugarGrams: { type: Type.NUMBER },
              fatGrams: { type: Type.NUMBER },
              veggieServings: { type: Type.NUMBER },
              isOverrideApplied: { type: Type.BOOLEAN },
            },
            required: ['caloriesKcal', 'proteinGrams', 'sugarGrams', 'fatGrams', 'veggieServings', 'isOverrideApplied'],
          },
          healthAssessment: {
            type: Type.OBJECT,
            properties: {
              junkFoodSeverity: { type: Type.INTEGER },
              isCleanHydration: { type: Type.BOOLEAN },
            },
            required: ['junkFoodSeverity', 'isCleanHydration'],
          },
          petReactionText: { type: Type.STRING },
        },
        required: ['foodName', 'categoryTags', 'nutrition', 'healthAssessment', 'petReactionText'],
      },
    },
  });

  const parsed = JSON.parse(response.text!);
  // 程式層雙重保險：強制覆寫確保 100% 精準
  if (params.nutritionOverride) {
    parsed.nutrition = {
      ...parsed.nutrition,
      ...Object.fromEntries(
        Object.entries(params.nutritionOverride).filter(([_, v]) => v !== undefined && v !== null)
      ),
      isOverrideApplied: true,
    };
  }
  return parsed;
}
```

### 6.3 AI Agent 分階段執行步驟（Execution Roadmap）

- **Step 1：專案初始化與 PWA 基礎建設**
  - 使用 Vite 建立 React + TypeScript + Tailwind CSS 專案，配置 `vite-plugin-pwa` 與 `manifest.json`，確保可安裝至桌面/手機主畫面。
  - 實作 API Key 設定彈窗（讀取 `.env.local` 或 `localStorage`）與 3 步驟新手引導（飲食目標 → 打卡頻率 → 領取初始寵物）。
- **Step 2：核心數值引擎（`PetEngine` 純函數模組與單元測試）**
  - 實作 `calculateMealDelta()`、`applyRelativeDecay()`（目標相對衰減與 `25 分` 休眠下限）與 `recalculateRoomPool()`（平方根平滑權重彙整與 `overallState` 判定）。
  - 撰寫 Vitest 單元測試覆蓋所有數值邊界條件。
- **Step 3：Google Gemini 多模態辨識與標示覆寫模組**
  - 實作前端圖片 Canvas 壓縮與 `analyzeMealWithGemini()` 呼叫，並支援「魔法飼料轉化預覽卡」UI（含 0.5x / 1x / 1.5x 份量微調與手動營養標示折疊輸入表單）。
- **Step 4：寵物房間視覺互動、圖鑑切換與商店系統**
  - 建置療癒粉彩風格的主畫布，依據 `overallState` 呈現對應寵物表情/狀態提示（區分缺營養疲倦 vs. 垃圾食物頭暈）。
  - 實作寵物圖鑑無損切換與代幣商店（購買寵物、房間裝飾與互動玩具）。
- **Step 5：本地協同共養模擬器（Co-op Simulator）與時間快轉除錯面板**
  - 實作可切換單人/共養模式的模擬房間，並於開發者面板提供「時間快轉（+6h / +24h / +48h）」按鈕，方便快速驗證衰減機制與被動維持獎勵。

### 6.4 驗收標準（Acceptance Criteria）

1. **PWA 安裝與極速動線**：可成功安裝至桌面/手機主畫面；開啟 App 首屏可直接點擊拍照，從選圖到完成餵食不超過 3 次點擊。
2. **營養標示覆寫精準度**：上傳炸雞照片並手動輸入 `{ proteinGrams: 35, sugarGrams: 0, caloriesKcal: 280 }`，最終寫入數值必須 100% 鎖定為使用者輸入值，且 `isOverrideApplied === true`。
3. **狀態區分明確性**：`vitality < 40` 時顯示「疲倦/缺蔬果」狀態；`purity < 40` 時顯示「腸胃負擔/需淨化」狀態，兩者視覺與文案有明確區隔。
4. **獎勵閉環完整性**：拍高糖飲料仍獲得基礎 `+15 NutriCoins`；三維皆 $\ge 75$ 時快轉 6 小時可領取 `+10 NutriCoins` 維持獎勵，並可在商店購買裝飾即時顯示於房間。
5. **單寵無損切換**：從「蔬果貓」切換為「健身狗」時，帳號 `Level`、`XP`、`Coins` 與房間三維數值完全不變，且餵食高蛋白餐點時正確觸發 `+20%` 代幣加成。
6. **協同共養與相對衰減公平性**：在 3 人共養模擬（`HIGH` / `MEDIUM` / `LOW`）中，`LOW` 頻率成員 48 小時未打卡時寵物最低僅降至 `25 分` 不會死亡；退出共養後個人紀錄與等級完整保留。