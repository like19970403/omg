# SPEC-004：assert 驗證 + upload 上傳步驟

> 結構完整的規格書讓 AI 零確認直接執行。

| 欄位 | 內容 |
|------|------|
| **規格 ID** | SPEC-004 |
| **關聯 ADR** | ADR-001（後續追蹤記錄） |
| **估算複雜度** | 中 |
| **建議模型**（optional） | Sonnet |
| **HITL 等級**（optional） | standard |

---

## 🎯 目標（Goal）

為 flow 新增兩個步驟：`assert`（驗證頁面狀態以確認操作真的生效，解決「假成功」）、
`upload`（對 `input[type=file]` 上傳檔案，解決 `fill` 無法上傳的限制）。讓寫入型流程腳本可靠且完整。

---

## 📥 輸入規格（Inputs）

### assert 步驟（純驗證、不截圖、不佔步驟號）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `action` | `"assert"` | 必填 |
| `textPresent` | string | 斷言頁面含此文字（如建立後清單出現 "test-user-01"） |
| `textAbsent` | string | 斷言頁面不含此文字 |
| `selectorPresent` | string | 斷言某 CSS 元素存在且可見 |
| `urlContains` | string | 斷言 URL 含此字串 |
| `note` | string | 選填 |

> 至少一個斷言條件。失敗 → `StepExecutionError` 附 step index 與未滿足的條件（這正是「假成功」的防線）。

### upload 步驟（可見步驟、會截圖標註）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `action` | `"upload"` | 必填 |
| `selector` | string | `input[type=file]` 的 CSS（檔案 input 常隱藏，故用 selector） |
| `file` | string | 要上傳的檔案路徑（相對 flow 檔或絕對） |
| `note` | string | 選填 |

---

## 📤 輸出規格（Expected Output）

- **assert**：條件全滿足 → 靜默繼續；任一不滿足 → `StepExecutionError`。不進手冊、不佔編號。
- **upload**：用 `locator.setInputFiles(file)` 上傳；截圖標註該 input（若可見）並計入手冊步驟。
  檔案不存在 → `StepExecutionError`（附路徑）。

---

## 🔗 副作用與連動（Side Effects）

| 副作用 | 觸發 | 影響 | 驗證 |
|--------|------|------|------|
| assert 阻擋「假成功」 | 寫入後驗證 | 提早抓出未生效操作 | 整合測試：建立後 assert 文字出現；未出現則報錯 |
| upload 設定檔案到 file input | upload 步驟 | 表單狀態 | 整合測試：上傳後檔名出現於頁面 |

> 連動：assert 不產生 CapturedStep（同 waitFor，用 visibleIndex 機制）；upload 產生可見步驟。

---

## ⚠️ 邊界條件（Edge Cases）

- Case 1：assert `textPresent` 文字不存在 → StepExecutionError 附該文字。
- Case 2：assert `selectorPresent` 元素不存在/隱藏 → StepExecutionError。
- Case 3：assert 無任何條件 → schema 驗證失敗點名 step。
- Case 4：upload 檔案路徑不存在 → StepExecutionError 附路徑。
- Case 5：upload 的 file input 隱藏（常見）→ setInputFiles 仍可運作（不需可見）；若 boundingBox null 則截圖無框降級。
- Case 6：assert/upload 不影響可見步驟編號的連續性（assert 不佔號）。

### 🔄 Rollback Plan
純 flow schema + runner 行為擴充，無 DB。回滾 = 移除分支。風險低。
（注意：upload + 後續 submit 會在目標系統建立資料 — 那是腳本內容的副作用，非本功能的。）

---

## 🧪 測試矩陣（Test Matrix）

| # | 類型 | 輸入 | 預期 | 場景 |
|---|------|------|------|------|
| P1 | ✅ 正向 | assert textPresent（fixture 含該文字） | 通過、不佔編號 | S1 |
| P2 | ✅ 正向 | upload 一個檔到 file input | setInputFiles 成功、檔名出現 | S2 |
| N1 | ❌ 負向 | assert textPresent 文字不存在 | StepExecutionError 附文字 | S3 |
| N2 | ❌ 負向 | assert 無條件 | schema 驗證失敗點名 step | S3 |
| N3 | ❌ 負向 | upload 不存在的檔 | StepExecutionError 附路徑 | S3 |
| B1 | 🔶 邊界 | assert 夾在步驟中 | 可見步驟編號連續 | S1 |

## 🎭 驗收場景（Acceptance Scenarios）

```gherkin
Feature: assert 驗證 + upload 上傳
  作為 撰寫寫入型流程腳本的使用者
  我想要 驗證操作真的生效、並能上傳檔案
  以便 腳本不會假成功、且能涵蓋檔案上傳流程

  Scenario: S1 - assert 驗證頁面狀態且不佔編號
    Given fixture 頁面含特定文字與元素
    And flow 含 assert textPresent 該文字
    When 執行
    Then assert 通過、繼續
    And assert 不出現在 manual.md、不佔步驟編號

  Scenario: S2 - upload 設定檔案到 file input
    Given fixture 含 input[type=file]
    And flow 含 upload selector + file
    When 執行
    Then 檔案被設定、頁面顯示檔名
    And upload 計入手冊步驟

  Scenario: S3 - 驗證失敗或檔案缺失時報錯
    Given assert 斷言一個不存在的文字（或 upload 不存在的檔）
    When 執行
    Then 以 StepExecutionError 結束並附未滿足條件 / 缺失路徑
    And 另：assert 完全不給條件時 schema 驗證即失敗點名 step
```

---

## ✅ 驗收標準（Done When）

- [x] `make test` 全綠（66/66，新增 10 個 assert/upload 測試）
- [x] `make lint` 無 error（eslint + tsc）
- [x] S1/S2/S3 皆有對應通過測試（單元 + 整合）
- [x] assert 不出現在 manual.md、不佔步驟編號（runner visibleIndex 機制）
- [x] 使用者建立腳本改用「textAbsent 無錯誤 + textPresent」斷言（textPresent 單用對既有資料有假陽性盲點，已記錄）
- [ ] 憑證匯入腳本用 upload 上傳 PEM 走完精靈（階段 3 進行）
- [x] README + CHANGELOG 更新

---

## 🔗 追溯性（Traceability）

<!-- 實作完成後回填 -->

| 實作檔案 | 測試檔案 | 最後驗證日期 |
|----------|----------|-------------|
| `src/flow/flow-schema.ts`（assert/upload union + 驗證） | `tests/unit/assert-upload.test.ts` | 2026-06-23 |
| `src/runner/runner.ts`（runAssert / captureUpload） | `tests/integration/assert-upload.test.ts` | 2026-06-23 |
| `src/types.ts`（CapturedStep.action 加 upload） | `tests/fixtures/login.html`（#upload）、`sample-upload.txt` | 2026-06-23 |

---

## 📊 可觀測性（Observability）

| 面向 | 說明 |
|------|------|
| 日誌 | assert/upload 失敗時 ERROR 附條件/路徑 |
| 如何偵測故障 | 非零結束碼 + StepExecutionError |

---

## 🚫 禁止事項（Out of Scope）

- assert 不做複雜邏輯運算式（只做存在/不存在/URL 字串比對）。
- upload 不做拖放（drag-drop）上傳，只走 input[type=file]。

---

## 📎 參考資料（References）

- 相關 ADR：ADR-001（後續追蹤）
- 外部：Playwright `locator.setInputFiles` / `locator.isVisible` / `page.content`
- 現有實作：`flow-schema.ts`、`runner.ts`（同 waitFor 的 visibleIndex 不佔號機制）
