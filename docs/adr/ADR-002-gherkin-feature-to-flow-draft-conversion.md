# [ADR-002]: Gherkin feature 檔轉 flow 草稿

| 欄位 | 內容 |
|------|------|
| **狀態** | `Accepted` |
| **日期** | 2026-06-18 |
| **決策者** | ZedTseng（專案擁有者）/ AI 協作 |

> **狀態說明：** `Draft`（初稿，禁止實作）→ `FIRM`（POC 驗證，允許 commit，需附驗證證據）→ `Accepted`（人類審核通過）
>
> ⬆️ 由 `Draft` 升 `Accepted`：使用者 2026-06-18 透過 `/asp:approve-adr ADR-002` 呼叫、看完本指令摘要的決策與 Verification Evidence 後明確同意直升（人類顯式授權，非 AI 自行升級，符合 ADR 狀態變更鐵則）。

---

## 背景（Context）

[SPEC-001](../specs/SPEC-001-mvp-flow-to-markdown-manual.md) 已交付：使用者手寫宣告式 flow 檔即可產生
操作手冊。痛點是**得從零手寫整份 flow**。許多團隊已有描述使用者行為的 **Gherkin `.feature` 檔**
（BDD 場景），其 `When/Then` 本就是 UI 操作意圖（「When 我點擊登入」）。

若能把 `.feature` 自動轉成 flow **草稿**，使用者只需補齊少量缺漏（url、無法從文字推得的 target），
即可大幅省去手寫。這是新增一個**輸入轉換層**的決策——沿用 ADR-001 的技術棧與語意定位策略，
但引入新的外部依賴（Gherkin parser），依 `system_dev.md` 屬「引入新依賴」→ 🔴 需 ADR。

> 範圍邊界：本 ADR 只處理 Gherkin（UI 行為意圖）。OpenAPI → flow 已於規劃對話評估為語意不合
> （API 層無 UI 操作與 selector），明確排除。

---

## 評估選項（Options Considered）

### 選項 A：自寫輕量行導向解析（regex 逐行）

- **優點**：零新依賴；純函式易測；只需支援 MVP 的 5 種 action。
- **缺點**：需自行處理 Gherkin 文法細節（Background、Scenario Outline、DocString、多語言關鍵字、註解）；
  容易在邊角案例出錯；中英文關鍵字判斷需自行維護。
- **風險**：複雜 `.feature`（含 Background/Outline）解析錯誤或漏步驟。

### 選項 B：用 `@cucumber/gherkin` 官方 parser（採用）

- **優點**：業界標準，輸出正規 AST；**內建語言中立的 `keywordType`**（`Context`/`Action`/`Conjunction`/
  `Outcome`），免自行判斷中英文 Given/When/Then；支援 Background/Scenario Outline/DocString/多語言；
  解析正確性由上游維護。轉換邏輯只需聚焦「AST → flow step 對應」。
- **缺點**：新增 2 個依賴（`@cucumber/gherkin` + peer `@cucumber/messages`）。
- **風險**：AST 結構升級可能變動（鎖 major 版本緩解）。

---

## 決策（Decision）

> 我們選擇 **選項 B：`@cucumber/gherkin` 官方 parser**，因為它免去自行實作 Gherkin 文法的成本與風險，
> 且其 `keywordType` 提供語言中立的語意分類，正好契合本專案中英雙語的需求。轉換層只負責
> 「AST step → flow step」的規則式對應（不接 AI）。

**設計要點：**

| 項目 | 決策 |
|------|------|
| 解析 | `@cucumber/gherkin` 的 `Parser + AstBuilder + GherkinClassicTokenMatcher` → `gherkinDocument` |
| 斷言步驟 | `keywordType === 'Outcome'`（Then）→ `annotate` 步驟（語言中立判定） |
| 動作種類 | 由 step `text` 以**中英雙語關鍵字規則**判斷：點擊/click→click；輸入/填入/fill/enter→fill；前往/到/go to→goto；按下/press→press |
| target 抽取 | 取 text 中**引號內文字**（支援中文「」與英文 ""）作為語意 target |
| 補不齊 | 抽不到的欄位（goto 的 url、無引號的 target）填 `TODO:` 佔位並產生警告，輸出為**草稿**供人工補齊 |

**外部事實驗證（鐵則 #4，已以實際安裝套件 PoC 驗證，無 `[UNVERIFIED]`）：**

| 事實點 | 驗證結果 | 來源 |
|--------|----------|------|
| 套件版本 | `@cucumber/gherkin@40.0.0`、`@cucumber/messages@33.0.2`（peer） | 本機 npm install |
| 解析 API | `new Parser(new AstBuilder(IdGenerator.incrementing()), new GherkinClassicTokenMatcher()).parse(text)` | PoC `_poc.mjs` 實測 |
| AST 結構 | `doc.feature.children[].scenario.steps[]`，每 step 有 `keyword`、`keywordType`、`text` | PoC 實測輸出 |
| keywordType 值 | `Context`(Given) / `Action`(When) / `Conjunction`(And) / `Outcome`(Then) — 語言中立 | PoC 實測（中文 feature 亦同） |
| 中文引號 | text 中保留中文「」與英文 "" 原樣（如 `我在「Email」欄位輸入 "user@..."`） | PoC 實測 |

---

## 後果（Consequences）

**正面影響：**
- 大幅降低手寫 flow 成本：使用者從「寫整份 flow」變成「補幾個 TODO」。
- 沿用 SPEC-001 既有 pipeline（runner/annotator/emitter 完全不動），轉換層獨立可測。
- `keywordType` 語言中立，中英雙語場景同一套規則。

**負面影響 / 技術債：**
- 新增 2 個 runtime 依賴。
- 草稿仍需人工補 TODO（Gherkin 無法提供 url 與所有 target）——這是本質限制，非缺陷。
- `And` 步驟的動作種類繼承前一步語境的能力有限（MVP 僅依該行 text 判斷，不做跨行語境推論）。

**後續追蹤：**
- [ ] post-MVP：Scenario Outline 的 Examples 表格展開為多份 flow
- [ ] post-MVP：自訂動詞映射檔（讓使用者擴充關鍵字表）

---

## 成功指標（Success Metrics）

| 指標 | 目標值 | 驗證方式 | 檢查時間 |
|------|--------|----------|----------|
| 轉換模組測試覆蓋率 | ≥ 80% | `make test` | 實作完成時 |
| 雙語 feature 正確轉換 | 中/英 .feature 皆能產出對應 flow 草稿 | 單元測試（中英各 1 fixture） | 實作完成時 |
| 缺漏可見 | 抽不到的欄位明確標 TODO + 警告，不靜默 | 單元測試（負向案例） | 實作完成時 |

> 重新評估時機：若使用者實際的 `.feature` 大量使用 Scenario Outline/DocString 而 MVP 不支援，
> 應評估擴充或調整範圍。

---

## 關聯（Relations）

- 取代：（無）
- 被取代：（無）
- 參考：[ADR-001](ADR-001-initial-technology-stack.md)（沿用技術棧與語意定位）、SPEC-002

---

## Verification Evidence（升級至 FIRM 時必填）

> 填寫後由人類將狀態改為 `FIRM`，允許對應生產代碼 commit。

| 欄位 | 內容 |
|------|------|
| **POC 分支 / 測試結果** | PoC 已驗證 `@cucumber/gherkin@40` 解析雙語 feature、AST 結構與 keywordType（見上方事實驗證表） |
| **驗證日期** | 2026-06-18 |
| **驗證者** | ZedTseng / AI 協作執行 |
| **驗證摘要** | `@cucumber/gherkin` 官方 parser 可正確解析中英文 .feature，AST 提供語言中立 keywordType 供 action 分類 |
