# [ADR-001]: 初始技術棧選型

| 欄位 | 內容 |
|------|------|
| **狀態** | `Accepted` |
| **日期** | 2026-06-10 |
| **決策者** | ZedTseng（專案擁有者）/ AI 協作 |

> **狀態說明：** `Draft`（初稿，禁止實作）→ `FIRM`（POC 驗證，允許 commit，需附驗證證據）→ `Accepted`（人類審核通過）

---

## 背景（Context）

> 目前面臨的問題或情境。為什麼需要這個決策？

`omg`（Operation Manual Generator）的目標是打造一個類似 [Scribe](https://scribe.com/) 的工具：
**自動截圖一段操作流程，並產生 Markdown 格式的操作手冊**。

技術調查（已記錄於下方「決策」的事實驗證）顯示，Scribe 的捕捉機制有兩條主流路線：

1. **瀏覽器擴充（content script）** — 在頁面注入腳本，攔截 DOM 的 click / input / navigation 事件，
   每個事件對應一張截圖 + 被點擊元素。最貼近 Scribe 的瀏覽器體驗。
2. **OS 層級桌面 App** — 透過全域滑鼠/鍵盤 hook + 全螢幕截圖，可捕捉瀏覽器以外的任何應用程式
   （Excel、終端機等），但只有座標、無法得知「點到哪個元素」。

本專案需要一個**起步技術棧決策**：選定捕捉模式與對應語言/函式庫，作為後續所有 SPEC 與實作的基礎。
這是新增核心模組的決策，依 `system_dev.md` 屬於 🔴 必須建立 ADR 的情境。

---

## 評估選項（Options Considered）

### 選項 A：瀏覽器擴充（Manifest V3 + content script）

- **優點**：最貼近 Scribe 體驗；能取得被點擊元素的語意（tag/text/role），步驟說明品質高。
- **缺點**：受擴充沙箱限制；content script 與 background 通訊複雜；**難以單元測試**（需模擬瀏覽器擴充環境）；
  無法捕捉瀏覽器以外的應用。
- **風險**：MV3 政策變動頻繁；上架商店審核流程長。

### 選項 B：OS 層級桌面 App（Electron / Tauri + 原生 hook）

- **優點**：可捕捉任意應用程式（最廣的捕捉範圍）。
- **缺點**：需 per-OS 原生程式碼（滑鼠/鍵盤 hook、截圖 API）；跨平台成本最高；
  只能取得座標、無元素語意，步驟說明品質受限；測試需真實桌面環境。
- **風險**：跨平台維護地獄；權限/隱私敏感（全域 hook）。

### 選項 C：Playwright 腳本驅動（採用）

- **優點**：使用者以**宣告式 flow 檔**定義步驟，工具用 Playwright 無頭執行；可決定性、可重複、對 CI 友善；
  能透過 `locator.boundingBox()` 取得精確元素座標以繪製紅框標註；核心邏輯（解析、標註、Markdown 產生）
  皆為**純函式，極易單元測試**（符合 L4 TDD 要求）。
- **缺點**：捕捉的是「自動化腳本」而非真人即時操作；MVP 僅捕捉 viewport（見後果）；需安裝 Chromium。
- **風險**：依賴 CSS selector 穩定性；below-the-fold 元素需後續處理捲動。

---

## 決策（Decision）

> 我們選擇 **選項 C：Playwright 腳本驅動**，因為它在「貼近 Scribe 成品」與「可測試 / 可重複 / 低跨平台成本」
> 之間取得最佳平衡，且最契合本專案 L4 的 TDD 文化。

**技術棧：**

| 層 | 選用 | 用途 |
|----|------|------|
| 語言 / 執行環境 | **TypeScript + Node.js**（ESM） | 型別安全、生態成熟 |
| 瀏覽器自動化 | **Playwright**（Chromium） | 執行 flow、截圖、取得元素座標 |
| 圖片標註 | **sharp** | 將 SVG `<rect>` 合成（composite）到截圖上畫紅框 |
| 輸入驗證 | **zod** | flow 檔 schema 的邊界驗證（discriminated union） |
| CLI | **commander** | 參數解析與 help |
| 測試 | **vitest** | 原生 TS/ESM、mocking、snapshot |

**定位策略（經 PoC 驗證後補充）：**

flow 中的目標元素以**語意 `target`（使用者可見文字）**描述，工具於**執行時在 render 後的活頁面**
解析為元素，**不要求使用者手填 CSS selector、不讀前端原始碼**。

| 依據（PoC 證據，2026-06-11） | 說明 |
|------|------|
| SPA 原始碼無真實 DOM | 目標頁 input 的 id 為 React 自動生成（`_r_2_`、`_r_3_`），每次 build 可能改變 → CSS selector 脆弱、讀原始碼不可行 |
| 語意定位成功率 | `getByRole('textbox',{name:'Email'})`、`getByLabel('Password')`、`getByRole('button',{name:'LOG IN'})` 3/3 命中且 `boundingBox()` 皆有效 |
| 已知限制 | 無文字圖示鈕（如顯示密碼的眼睛鈕 `text=""`）無法用文字定位 → 保留 `selector`（CSS）作為**進階逃生口** |

**外部事實驗證（依鐵則 #4，已查證官方文件與多來源，無 `[UNVERIFIED]`）：**

| 事實點 | 驗證結果 | 來源 |
|--------|----------|------|
| `locator.boundingBox()` 回傳 | `Promise<null \| {x,y,width,height}>`，座標**相對於 viewport** 的像素 | playwright.dev/docs/api/class-locator |
| `page.screenshot()` 回傳 | `Promise<Buffer>`，支援 `fullPage` / `clip` / `path` | playwright.dev/docs/api/class-page |
| `sharp` 繪圖能力 | sharp 無原生繪圖；以 `.composite([{input: svgBuffer}])` 疊上 SVG `<rect>` 達成 | sharp.pixelplumbing.com / npm sharp |
| Scribe 捕捉機制 | 擴充以 content script 攔截 click/type/navigation；桌面 App 以 OS hook | scribe.com / support.scribehow.com |

---

## 後果（Consequences）

**正面影響：**
- 核心邏輯純函式化，可達成 L4 的高測試覆蓋率與快速 red/green 迴圈。
- flow 為宣告式資料檔，可版本控制、可重複執行、可進 CI。
- 元素語意（text/tag）可得，規則式步驟說明品質佳，無需 AI 即可達 MVP。

**負面影響 / 技術債：**
- **MVP 僅捕捉 viewport**：因 `boundingBox()` 相對於 viewport，`fullPage` 截圖會使紅框被捲動量偏移。
  below-the-fold 元素需後續以 `scrollIntoViewIfNeeded()` 處理（post-MVP）。
- 需執行安裝後步驟 `npx playwright install chromium`（文件化於 README + `make setup`）。
- 捕捉的是自動化腳本，非真人即時錄製（與 Scribe 體驗的差異，明確列為設計取捨）。
- 語意定位依賴頁面文字穩定性：UI 文案改字（「登入」→「Sign in」）會使 flow 失效 — 屬可接受取捨，
  報錯訊息會點名 target 協助修正。

**後續追蹤：**
- [ ] post-MVP：自動捲動以支援 below-the-fold 元素並維持座標對齊
- [ ] post-MVP：`--ai` 旗標，以 Claude API 潤稿步驟說明（本 ADR 範圍外）
- [ ] post-MVP：評估 YAML flow 檔輸入（MVP 僅 JSON）
- [x] 2026-06-23：新增 `waitFor` 等待步驟（SPEC-003）— 沿用本 ADR 技術棧（Playwright auto-waiting），
  非架構/技術棧變更，故不另開 ADR。解決 SPA 提交後跳轉的 race condition（click 後 token 尚未生效即 goto
  會被 auth guard 踢回）。詳見 [SPEC-003](../specs/SPEC-003-waitfor-step.md)。
- [x] 2026-06-23：新增 `assert`（驗證操作成果）與 `upload`（檔案上傳）步驟（SPEC-004）— 沿用本 ADR 技術棧
  （Playwright locator 斷言 / `setInputFiles`），非架構變更，不另開 ADR。解決「腳本跑完無報錯但操作未生效
  （假成功）」與「`fill` 無法上傳檔案」兩個寫入流程缺口。詳見 [SPEC-004](../specs/SPEC-004-assert-upload-steps.md)。
- [x] 2026-06-23：新增 `omg merge`（依 manifest 合併多份 run 手冊為單一手冊，複製截圖並重新編號）（SPEC-005）—
  純檔案讀寫、沿用既有 markdown 產出概念，非架構變更，不另開 ADR。詳見 [SPEC-005](../specs/SPEC-005-merge-manuals.md)。
- [x] 2026-06-23：新增 `omg pdf`（Markdown 手冊轉 PDF）（SPEC-006）— 用既有 Playwright 的 `page.pdf()`
  渲染（複用本 ADR 的 Chromium，零新增瀏覽器依賴）；Markdown→HTML 用 `marked`（新增一個輕量、成熟的
  runtime 依賴）。屬功能擴充非架構變更，不另開 ADR。詳見 [SPEC-006](../specs/SPEC-006-pdf-export.md)。
- [x] 2026-06-23：新增 **project 概念**（SPEC-007）— flow/manifest 加 `project` 欄位，使 `run` 輸出至
  `<out>/<project>/runs/<run>/`、`merge` 輸出至 `<out>/<project>/manual/`，讓個別頁面 run 與最終完整手冊
  在輸出結構上明確分層、不混雜。純輸出路徑組織、向後相容（無 project 時維持舊行為），非架構變更，不另開
  ADR。詳見 [SPEC-007](../specs/SPEC-007-project-layout.md)。

---

## 成功指標（Success Metrics）

| 指標 | 目標值 | 驗證方式 | 檢查時間 |
|------|--------|----------|----------|
| 純模組測試覆蓋率 | ≥ 80% | `make test`（vitest coverage） | 實作完成時 |
| 紅框標註位置正確 | 框落在目標元素邊界上 | 範例 flow 端對端 + annotator 像素斷言 | 實作完成時 |
| 無效 flow 早期拒絕 | 啟動瀏覽器前即報錯並點名 step index | 整合測試（負向場景） | 實作完成時 |
| Lint | `make lint` 無 error | 靜態分析 | Code Review |

> 重新評估時機：若 viewport-only 限制嚴重影響實際使用，或使用者更需要「真人即時錄製」體驗，
> 應建立新 ADR 重新評估選項 A（瀏覽器擴充）。

---

## 關聯（Relations）

- 取代：（無）
- 被取代：（無）
- 參考：[SPEC-001](../specs/)（MVP 功能規格，本 ADR 的首個落地）

---

## Verification Evidence（升級至 FIRM 時必填）

> 填寫後由人類將狀態改為 `FIRM`，允許對應生產代碼 commit（audit-health 輸出 YELLOW FLAG）。

| 欄位 | 內容 |
|------|------|
| **POC 分支 / 測試結果** | `/tmp/omg-poc/probe.mjs` 對 `https://console-dev.merak.kunansec.com/auth/login`（Playwright 1.60 headless） |
| **驗證日期** | 2026-06-11 |
| **驗證者** | ZedTseng / AI 協作執行 |
| **驗證摘要** | 語意定位成功解析 Email、Password、LOG IN 三元素，boundingBox 有效可畫紅框；同步確認多命中與無文字鈕兩個邊界 |
