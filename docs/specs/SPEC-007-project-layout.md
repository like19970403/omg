# SPEC-007：project 概念（輸出分層 runs/ 與 manual/）

> 結構完整的規格書讓 AI 零確認直接執行。

| 欄位 | 內容 |
|------|------|
| **規格 ID** | SPEC-007 |
| **關聯 ADR** | ADR-001（後續追蹤記錄） |
| **估算複雜度** | 低 |
| **建議模型**（optional） | Sonnet |
| **HITL 等級**（optional） | standard |

---

## 🎯 目標（Goal）

為 flow 與 merge manifest 新增 `project` 欄位，使同一 project 的個別頁面 run 與最終合併手冊
在輸出結構上明確分層、不混雜：`run` → `<out>/<project>/runs/<run>/`，`merge` → `<out>/<project>/manual/`。
無 `project` 時維持現狀（向後相容）。

---

## 📥 輸入規格（Inputs）

- flow 檔（SPEC-001）新增選填 `project: string`。
- merge manifest（SPEC-005）新增選填 `project: string`。

| 欄位 | 型別 | 說明 |
|------|------|------|
| `project` | string（選填） | 專案名（如 `cert-manager`）。決定輸出分層。 |

---

## 📤 輸出規格（Expected Output）

| 指令 | 有 project | 無 project（相容） |
|------|-----------|-------------------|
| `omg run` | `<out>/<project>/runs/<run-name>/` | `<out>/<run-name>/`（舊行為） |
| `omg merge` | `<out>/<project>/manual/`（manual.md + screenshots/） | `<out>/<slug(title)>/`（舊行為） |

merge 的 inputDir 解析：有 project 時，chapters 的 run 預設從 `<inputDir>/<project>/runs/` 找
（仍可被 manifest 的 inputDir 明確覆蓋）。

結果結構範例（project = cert-manager）：
```
output/cert-manager/
├── manual/                      # 最終完整手冊（明顯獨立）
│   ├── manual.md
│   └── screenshots/ch01-step-01.png ...
└── runs/                        # 個別頁面 run
    ├── cert-manager-login/
    ├── cert-manager-dashboard/
    └── ...
```

---

## 🔗 副作用與連動（Side Effects）

| 副作用 | 觸發 | 影響 | 驗證 |
|--------|------|------|------|
| run 輸出路徑改變 | flow 有 project | 檔案系統 | 測試：run 寫到 <project>/runs/<run>/ |
| merge 輸出路徑改變 + 來源從 runs/ 找 | manifest 有 project | 檔案系統 | 測試：merge 寫到 <project>/manual/、能讀 <project>/runs/ |

> 連動：merge 預設從 `<project>/runs/` 讀個別 run，與 run 的輸出路徑形成一致契約。

---

## ⚠️ 邊界條件（Edge Cases）

- Case 1：無 project → 完全維持舊路徑行為（向後相容，既有測試不破）。
- Case 2：project 含特殊字元 → 以原樣作目錄名（使用者負責合法性；空字串視為未提供）。
- Case 3：merge 有 project 但 manifest 明確給 inputDir → inputDir 優先（明確覆蓋）。
- Case 4：重跑 → run 目錄 / manual 目錄各自清空重建（冪等，沿用既有）。

### 🔄 Rollback Plan
純輸出路徑組織，無 DB。回滾 = 移除 project 分支邏輯。風險低。

---

## 🧪 測試矩陣（Test Matrix）

| # | 類型 | 輸入 | 預期 | 場景 |
|---|------|------|------|------|
| P1 | ✅ 正向 | flow 有 project | run 寫到 <out>/<project>/runs/<run>/ | S1 |
| P2 | ✅ 正向 | manifest 有 project | merge 寫到 <out>/<project>/manual/、從 <project>/runs/ 讀 | S1 |
| B1 | 🔶 相容 | flow/manifest 無 project | 維持舊路徑（既有測試全綠） | S2 |
| B2 | 🔶 邊界 | manifest 有 project + 明確 inputDir | inputDir 優先 | S1 |

## 🎭 驗收場景（Acceptance Scenarios）

```gherkin
Feature: project 概念（輸出分層）
  作為 管理多頁手冊的使用者
  我想要 同 project 的個別 run 與完整手冊分層存放
  以便 最終手冊明顯獨立、不與個別頁面混雜

  Scenario: S1 - 有 project 時 run 與 merge 分層輸出
    Given flow 與 manifest 都含 "project": "demo"
    When 我 run 多個 flow 再 merge
    Then 各 run 在 output/demo/runs/<run>/
    And 完整手冊在 output/demo/manual/
    And merge 預設從 output/demo/runs/ 讀個別 run

  Scenario: S2 - 無 project 維持舊行為
    Given flow 無 project 欄位
    When 我 run
    Then 輸出維持 output/<run-name>/（向後相容）
```

---

## ✅ 驗收標準（Done When）

- [x] `make test` 全綠（84/84，新增 6 個 project 測試；既有測試不破）
- [x] `make lint` 無 error（eslint + tsc）
- [x] S1/S2 皆有對應通過測試
- [x] cert-manager 腳本 + manifest 加 project 後，重跑得到 output/cert-manager/{runs,manual}/ 分層（已驗證）
- [x] README + CHANGELOG 更新

---

## 🔗 追溯性（Traceability）

<!-- 實作完成後回填 -->

| 實作檔案 | 測試檔案 | 最後驗證日期 |
|----------|----------|-------------|
| `flow-schema.ts`/`merge-manifest.ts`（project 欄位）、`output-writer.ts`/`merge.ts`（分層路徑）、`cli.ts` | `tests/unit/project-layout.test.ts` | 2026-06-23 |

---

## 📊 可觀測性（Observability）

| 面向 | 說明 |
|------|------|
| 日誌 | run/merge 成功訊息印出含 project 的完整輸出路徑 |
| 如何偵測故障 | 路徑錯誤即檔案找不到報錯 |

---

## 🚫 禁止事項（Out of Scope）

- 不做跨 project 的索引 / 儀表板。
- 不強制 project（保持選填，向後相容）。

---

## 📎 參考資料（References）

- 相關 ADR：ADR-001（後續追蹤）
- 現有實作：`src/emit/output-writer.ts`、`src/merge/merge.ts`、`src/runner/runner.ts`、`flow-schema.ts`、`merge-manifest.ts`
