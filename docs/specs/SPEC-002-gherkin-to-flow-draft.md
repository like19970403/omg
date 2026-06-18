# SPEC-002：Gherkin feature 轉 flow 草稿

> 結構完整的規格書讓 AI 零確認直接執行。

| 欄位 | 內容 |
|------|------|
| **規格 ID** | SPEC-002 |
| **關聯 ADR** | ADR-002（Gherkin feature 轉 flow 草稿）、ADR-001（沿用技術棧） |
| **估算複雜度** | 中 |
| **建議模型**（optional） | Sonnet |
| **HITL 等級**（optional） | standard |

---

## 🎯 目標（Goal）

讓使用者用 `omg gen <feature-file>` 把既有的 Gherkin `.feature` 檔自動轉成 omg flow **草稿（JSON）**，
把缺漏欄位標為 TODO 供人工補齊——免去從零手寫整份 flow。

---

## 📥 輸入規格（Inputs）

| 參數 | 型別 | 來源 | 限制 |
|------|------|------|------|
| `<feature-file>` | string | CLI 引數 | 合法 `.feature` 檔路徑；內容須為可解析的 Gherkin |

CLI 旗標：

| 旗標 | 預設 | 說明 |
|------|------|------|
| `--out <file>` | `<feature 同名>.flow.json` | 輸出 flow 草稿路徑 |
| `--name <name>` | feature 名稱 humanize | flow.name |

> MVP 僅取第一個 Scenario（多 Scenario 取首個並警告）；Background 步驟前置併入；
> Scenario Outline 的 Examples 展開為 post-MVP（見 ADR-002 後續追蹤）。

---

## 📤 輸出規格（Expected Output）

**成功情境：** 寫出一份符合 SPEC-001 flow schema 的 JSON 草稿，例如：

輸入 `login.feature`：
```gherkin
Feature: 登入
  Scenario: 使用者登入
    Given 我在登入頁
    When 我在「Email」欄位輸入 "user@example.com"
    And 我點擊「登入」按鈕
    Then 我看到儀表板
```

輸出 `login.flow.json`：
```jsonc
{
  "name": "登入",
  "steps": [
    { "action": "goto", "url": "TODO: 我在登入頁", "note": "我在登入頁" },
    { "action": "fill", "target": "Email", "value": "user@example.com", "note": "我在「Email」欄位輸入" },
    { "action": "click", "target": "登入", "note": "我點擊「登入」按鈕" },
    { "action": "annotate", "text": "預期：我看到儀表板" }
  ]
}
```

stdout 印出輸出路徑 + 警告清單（哪些步驟含 TODO）。結束碼 0。

**失敗情境：**

| 錯誤類型 | 結束碼 | 處理 |
|----------|--------|------|
| feature 檔不存在 | 1 | stderr 印路徑 |
| Gherkin 解析失敗（語法錯誤） | 1 | stderr 印 parser 錯誤（行號） |
| 無任何可轉換步驟 | 1 | stderr 說明 |

---

## 🔗 副作用與連動（Side Effects）

| 副作用 | 觸發 | 影響 | 驗證方式 |
|--------|------|------|---------|
| 寫出 `.flow.json` 草稿檔 | 轉換成功 | 檔案系統 | 測試斷言檔案存在且符合 flow schema（可被 SPEC-001 的 parseFlow 解析） |

> 重要連動：產出的草稿（補齊 TODO 後）必須能被 SPEC-001 的 `parseFlow` 通過驗證——
> 轉換器與既有 schema 的契約由整合測試保證。

---

## ⚠️ 邊界條件（Edge Cases）

- Case 1：`keywordType === 'Outcome'`（Then）→ 轉 `annotate`（語言中立，不分中英文）。
- Case 2：`Given/When/And`（Context/Action/Conjunction）→ 依 text 關鍵字判動作種類。
- Case 3：text 含引號（中文「」或英文 ""）→ 取引號內文字為 target / value；`fill` 取最後一組引號為 value、前者為 target 線索。
- Case 4：無引號、無法判斷 target → 填 `TODO:` 佔位 + 警告（不靜默）。
- Case 5：`goto` 類步驟（「我在登入頁」）無 URL → url 填 `TODO:` + 警告。
- Case 6：text 關鍵字無法對應任何 action → 預設轉 `annotate`（保留為說明步驟，不丟失資訊）+ 警告。
- Case 7：多個 Scenario → 取第一個 + 警告（MVP 限制）。
- Case 8：空 Scenario（無 steps）→ 報錯（無可轉換步驟）。

### 🔄 Rollback Plan

| 項目 | 說明 |
|------|------|
| 回滾 | 純檔案產出工具，無 DB/狀態；回滾 = 刪除產出的 `.flow.json`。無遷移。 |
| 回滾已測試 | ☐ 否（無架構/Schema 變更，產出可重新產生，風險極低） |

---

## 🧪 測試矩陣（Test Matrix）

| # | 類型 | 輸入 | 預期 | 場景 |
|---|------|------|------|------|
| P1 | ✅ 正向 | 英文 feature（goto/fill/click/Then） | 產出對應 4 步 flow 草稿，annotate 來自 Then | S1 |
| P2 | ✅ 正向 | 中文 feature（同結構） | 同 P1（驗證 keywordType 語言中立 + 中文「」引號抽取） | S1 |
| N1 | ❌ 負向 | 語法錯誤的 feature | 結束碼≠0、stderr 印 parser 行號錯誤 | S2 |
| B1 | 🔶 邊界 | 「我在登入頁」無 URL | goto.url 填 TODO + 警告 | S3 |
| B2 | 🔶 邊界 | 無法對應 action 的步驟 | 轉 annotate + 警告，不丟失 | S3 |

## 🎭 驗收場景（Acceptance Scenarios）

```gherkin
Feature: Gherkin feature 轉 flow 草稿
  作為 已有 BDD 場景的使用者
  我想要 把 .feature 自動轉成 flow 草稿
  以便 不必從零手寫整份 flow

  Scenario: S1 - 雙語 feature 轉出對應 flow 草稿
    Given 一個含 goto/fill/click/Then 步驟的 .feature（中文或英文）
    When 我執行 "omg gen login.feature"
    Then 產出 login.flow.json，含 4 個步驟
    And When 含引號的步驟正確抽出 target/value
    And Then 步驟轉為 annotate
    And 產出可被 SPEC-001 的 flow schema 驗證（補齊 TODO 後）

  Scenario: S2 - 語法錯誤的 feature 報錯
    Given 一個 Gherkin 語法錯誤的 .feature
    When 我執行 "omg gen bad.feature"
    Then 指令以非零碼結束
    And stderr 印出 parser 的行號錯誤

  Scenario: S3 - 缺漏欄位標 TODO 且不靜默
    Given 一個含「我在登入頁」（無 URL）與無法對應 action 步驟的 .feature
    When 我執行轉換
    Then goto 步驟的 url 為 TODO 佔位
    And 無法對應的步驟轉為 annotate
    And stdout 列出所有含 TODO/降級步驟的警告
```

---

## ✅ 驗收標準（Done When）

- [x] `make test` 全數通過（47/47，含轉換器 8 個測試）
- [x] `make lint` 無 error（eslint + tsc）
- [x] S1/S2/S3 三場景皆有對應通過測試（中英 fixture 各一：login-en/zh.feature）
- [x] 產出草稿補齊 TODO 後可被 SPEC-001 `parseFlow` 驗證通過（契約測試）
- [x] 所有 TODO/降級步驟皆產生明確警告（無靜默丟失）
- [x] 已更新 README（`omg gen` 用法）與 CHANGELOG

---

## 🔗 追溯性（Traceability）

<!-- 實作完成後回填 -->

| 實作檔案 | 測試檔案 | 最後驗證日期 |
|----------|----------|-------------|
| `src/gherkin/gherkin-to-flow.ts` | `tests/unit/gherkin-to-flow.test.ts`、fixtures `login-en.feature`/`login-zh.feature` | 2026-06-18 |
| `src/cli.ts`（`gen` 子命令） | （端對端：`omg gen tests/fixtures/login-zh.feature`） | 2026-06-18 |

---

## 📊 可觀測性（Observability）

| 面向 | 說明 |
|------|------|
| 關鍵指標 | N/A（一次性 CLI） |
| 日誌 | INFO：輸出路徑；WARN：每個含 TODO/降級的步驟；ERROR：解析失敗附行號 |
| 如何偵測故障 | 非零結束碼 + stderr |

---

## 🚫 禁止事項（Out of Scope）

- 不接 AI 補 selector/url（維持規則式；草稿由人工補齊）。
- 不支援 Scenario Outline 的 Examples 展開（post-MVP）。
- 不做跨行語境推論（`And` 的動作僅依該行 text 判斷）。
- 不處理 OpenAPI（語意不合，見 ADR-002 範圍邊界）。

---

## 📎 參考資料（References）

- 相關 ADR：ADR-002、ADR-001
- 外部文件：`@cucumber/gherkin`（v40 AST、keywordType）
- 現有實作：SPEC-001 的 `flow-schema` / `flow-parser`（產出草稿須符合其 schema）
