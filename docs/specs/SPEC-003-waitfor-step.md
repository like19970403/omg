# SPEC-003：waitFor 等待步驟

> 結構完整的規格書讓 AI 零確認直接執行。

| 欄位 | 內容 |
|------|------|
| **規格 ID** | SPEC-003 |
| **關聯 ADR** | ADR-001（後續追蹤記錄，非新架構決策） |
| **估算複雜度** | 低 |
| **建議模型**（optional） | Sonnet |
| **HITL 等級**（optional） | standard |

---

## 🎯 目標（Goal）

為 flow 新增 `waitFor` 步驟，讓腳本能明確等待「URL 跳轉 / 元素出現 / 元素消失 / 固定時間」，
解決 SPA 提交後非同步跳轉的 race condition（如 click 登入後 token 尚未生效即 goto 被 auth guard 踢回）。

---

## 📥 輸入規格（Inputs）

新增 step 類型 `waitFor`，至少提供一種等待條件：

| 欄位 | 型別 | 說明 |
|------|------|------|
| `action` | `"waitFor"` | 必填 |
| `urlContains` | string | 等 URL 含此子字串 |
| `target` | string | 等語意元素（配 `state`） |
| `selector` | string | 等 CSS 元素（配 `state`） |
| `state` | `"visible"` \| `"hidden"` \| `"attached"` | 元素等待狀態，預設 `visible` |
| `ms` | int > 0 | 等固定毫秒（**不建議**，易 flaky；schema 允許但文件標註） |
| `note` | string | 選填說明 |

> 驗證：`urlContains` / `target` / `selector` / `ms` **至少擇一**（schema 強制）。

---

## 📤 輸出規格（Expected Output）

`waitFor` 是**純控制步驟**：
- **不截圖、不計入手冊步驟編號、不出現在 manual.md**。
- runner 內部等待條件達成後繼續下一步。
- 成功：靜默繼續。失敗（timeout 內條件未達成）：拋 `StepExecutionError` 附 step index 與等待條件。

---

## 🔗 副作用與連動（Side Effects）

| 副作用 | 觸發 | 影響 | 驗證 |
|--------|------|------|------|
| 阻塞執行直到條件達成或 timeout | 每個 waitFor | runner 時序 | 整合測試：等元素出現後才繼續 |

> 連動：`waitFor` 步驟**不產生 CapturedStep**（或產生標記為「不可見」的步驟，由 emitter 略過）。
> 契約：manual.md 的步驟編號只計可見步驟，waitFor 不佔號。

---

## ⚠️ 邊界條件（Edge Cases）

- Case 1：`urlContains` 在 timeout 內未達成 → `StepExecutionError`（附目前 URL）。
- Case 2：元素 `state:visible` 等不到 → `StepExecutionError`（附 target/selector）。
- Case 3：元素 `state:hidden`（等消失）→ 用 Playwright `waitFor({state:'hidden'})`。
- Case 4：`ms` 固定等待 → `page.waitForTimeout(ms)`，文件標註不建議。
- Case 5：多條件同時給（如 urlContains + target）→ 依序皆須滿足（先 URL 後元素）。
- Case 6：waitFor 不影響步驟編號 → 其後可見步驟編號連續（驗證：waitFor 夾在中間時編號不跳號）。

### 🔄 Rollback Plan
純 flow schema 擴充與 runner 行為，無 DB/狀態。回滾 = 移除 waitFor 分支。風險極低。

---

## 🧪 測試矩陣（Test Matrix）

| # | 類型 | 輸入 | 預期 | 場景 |
|---|------|------|------|------|
| P1 | ✅ 正向 | `waitFor urlContains:"/"`（fixture 點擊後跳轉） | 條件達成、繼續、不佔步驟號 | S1 |
| P2 | ✅ 正向 | `waitFor selector + state:visible` | 等到元素出現後繼續 | S1 |
| N1 | ❌ 負向 | waitFor 條件 timeout 未達成 | StepExecutionError 附條件 | S2 |
| N2 | ❌ 負向 | waitFor 無任何條件 | schema 驗證失敗點名 step | S2 |
| B1 | 🔶 邊界 | waitFor 夾在 click 與 goto 間 | 可見步驟編號連續不跳號 | S3 |

## 🎭 驗收場景（Acceptance Scenarios）

```gherkin
Feature: waitFor 等待步驟
  作為 撰寫 SPA 流程腳本的使用者
  我想要 明確等待跳轉或元素
  以便 提交後跳轉不會 race 失敗

  Scenario: S1 - 等待條件達成後繼續
    Given fixture 頁面點擊後會非同步顯示一個區塊
    And flow 含 click 後接 waitFor selector state:visible
    When 執行該 flow
    Then waitFor 等到區塊出現才繼續
    And waitFor 不出現在 manual.md、不佔步驟編號

  Scenario: S2 - 條件 timeout 或缺條件時報錯
    Given 一個 waitFor 等一個永不出現的元素（短 timeout）
    When 執行該 flow
    Then 以 StepExecutionError 結束並附等待條件
    And 另：waitFor 完全不給條件時 schema 驗證即失敗點名 step

  Scenario: S3 - waitFor 不影響步驟編號
    Given flow：goto、click、waitFor、click
    When 執行
    Then manual.md 只有 3 個可見步驟且編號 1/2/3 連續
```

---

## ✅ 驗收標準（Done When）

- [x] `make test` 全綠（56/56，新增 9 個 waitFor 測試）
- [x] `make lint` 無 error（eslint + tsc）
- [x] S1/S2/S3 皆有對應通過測試（單元 + 整合）
- [x] waitFor 不出現在 manual.md、不佔步驟編號（emitter + runner 契約測試）
- [x] 01-login.flow.json 用 waitFor 後，登入後跳轉**穩定**截到儀表板（連跑 3 次皆成功）
- [x] README + CHANGELOG 更新

---

## 🔗 追溯性（Traceability）

<!-- 實作完成後回填 -->

| 實作檔案 | 測試檔案 | 最後驗證日期 |
|----------|----------|-------------|
| `src/flow/flow-schema.ts`（waitFor union + 驗證） | `tests/unit/waitfor.test.ts` | 2026-06-23 |
| `src/runner/runner.ts`（runWaitFor + 不佔編號） | `tests/integration/waitfor.test.ts` | 2026-06-23 |
| `tests/fixtures/login.html`（#reveal/#delayed） | — | 2026-06-23 |

---

## 📊 可觀測性（Observability）

| 面向 | 說明 |
|------|------|
| 日誌 | waitFor 失敗時 ERROR 附條件與目前狀態（URL / 元素） |
| 如何偵測故障 | 非零結束碼 + StepExecutionError 訊息 |

---

## 🚫 禁止事項（Out of Scope）

- 不做複雜條件組合 DSL（AND/OR 表達式）；多條件僅「依序皆須滿足」。
- 不鼓勵 `ms` 固定等待（保留但文件標註）。

---

## 📎 參考資料（References）

- 相關 ADR：ADR-001（後續追蹤）
- 外部：Playwright `page.waitForURL` / `locator.waitFor({state})` / `page.waitForTimeout`
- 現有實作：`runner.ts`（captureStep 新增 waitFor 分支）、`flow-schema.ts`（discriminatedUnion 加 waitFor）
