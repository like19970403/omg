# SPEC-006：Markdown 手冊匯出 PDF（omg pdf）

> 結構完整的規格書讓 AI 零確認直接執行。

| 欄位 | 內容 |
|------|------|
| **規格 ID** | SPEC-006 |
| **關聯 ADR** | ADR-001（後續追蹤記錄） |
| **估算複雜度** | 中 |
| **建議模型**（optional） | Sonnet |
| **HITL 等級**（optional） | standard |

---

## 🎯 目標（Goal）

新增 `omg pdf <manual.md>` 子命令，把手冊（合併後或單一 run 的 manual.md）轉成 PDF：
Markdown → HTML（`marked`）→ Playwright `page.pdf()` 渲染。截圖以相對路徑內嵌、正確分頁。

---

## 📥 輸入規格（Inputs）

`omg pdf <manual-file>` — 指向 manual.md（其同層須有 screenshots/）。

| 旗標 | 預設 | 說明 |
|------|------|------|
| `--out <file>` | 同名 `.pdf` | 輸出 PDF 路徑 |
| `--format <size>` | `A4` | 紙張大小（A4 / Letter） |

---

## 📤 輸出規格（Expected Output）

- 一個 PDF 檔，內容 = 手冊的渲染結果（標題、TOC、章節、內嵌截圖）。
- 圖片用 manual.md 同層的相對路徑（`screenshots/...`）解析（透過 `file://` base 或 data URI）。
- 成功印出 PDF 路徑，結束碼 0。

失敗：manual.md 不存在 / 非檔案 → 報錯結束碼 1。

---

## 🔗 副作用與連動（Side Effects）

| 副作用 | 觸發 | 影響 | 驗證 |
|--------|------|------|------|
| 啟動 Chromium 渲染 PDF | pdf 執行 | OS 程序 | 整合測試：產出有效 PDF（%PDF 開頭、>0 bytes） |
| 寫出 PDF 檔 | 成功 | 檔案系統 | 測試斷言檔案存在且為 PDF |

> 連動：圖片路徑解析依賴 manual.md 同層的 screenshots/——PDF 渲染前以該目錄為 base URL。

---

## ⚠️ 邊界條件（Edge Cases）

- Case 1：manual.md 不存在 → 報錯。
- Case 2：manual.md 引用的截圖缺失 → PDF 仍產生（缺圖處空白），不中斷（瀏覽器渲染容錯）。
- Case 3：手冊很長（多章）→ 自動分頁（page.pdf 預設）。
- Case 4：中文內容 → 確保 HTML 設 `<meta charset=utf-8>` 與字型 fallback，中文不亂碼。
- Case 5：重跑 → 覆蓋輸出 PDF（冪等）。

### 🔄 Rollback Plan
純產出，回滾 = 刪除 PDF。無 DB。風險低。

---

## 🧪 測試矩陣（Test Matrix）

| # | 類型 | 輸入 | 預期 | 場景 |
|---|------|------|------|------|
| P1 | ✅ 正向 | 含標題+圖的 manual.md | 產出 PDF（%PDF、>0 bytes） | S1 |
| P2 | ✅ 正向 | markdown→HTML 轉換（標題/圖/清單） | HTML 含 h1/img/li（純函式測） | S1 |
| N1 | ❌ 負向 | manual.md 不存在 | 報錯結束碼≠0 | S2 |
| B1 | 🔶 邊界 | 缺圖的 manual | PDF 仍產生不中斷 | S1 |

## 🎭 驗收場景（Acceptance Scenarios）

```gherkin
Feature: Markdown 手冊匯出 PDF
  作為 需要交付 PDF 手冊的使用者
  我想要 把 omg 產出的 manual.md 轉成 PDF
  以便 分發給不看 Markdown 的人

  Scenario: S1 - 手冊轉出有效 PDF
    Given 一份含標題、章節與截圖的 manual.md
    When 我執行 "omg pdf manual.md --out manual.pdf"
    Then 產出 manual.pdf，為有效 PDF（%PDF 開頭、大小 > 0）
    And 內含手冊文字與內嵌截圖

  Scenario: S2 - 檔案不存在報錯
    Given 一個不存在的 manual.md 路徑
    When 我執行 omg pdf
    Then 以非零碼結束並提示檔案不存在
```

---

## ✅ 驗收標準（Done When）

- [x] `make test` 全綠（78/78，新增 5 個 pdf 測試）
- [x] `make lint` 無 error（eslint + tsc）
- [x] S1/S2 皆有對應通過測試
- [x] markdown→HTML 正確（標題/圖片/清單/中文，HTML 層已驗證）
- [x] 用《CertManager 使用者操作手冊》實際匯出 PDF（8 頁、有效 PDF 1.4、圖片內嵌、布局正確）
  ⚠️ 中文內文需執行環境具備 CJK 字型（如 `fonts-noto-cjk`）；缺字型時內文中文顯示為豆腐字，
  截圖內的中文不受影響。此為環境相依、非 omg 缺陷。
- [x] README + CHANGELOG 更新

---

## 🔗 追溯性（Traceability）

<!-- 實作完成後回填 -->

| 實作檔案 | 測試檔案 | 最後驗證日期 |
|----------|----------|-------------|
| `src/pdf/markdown-to-html.ts`、`src/pdf/pdf-export.ts`、`src/cli.ts`（pdf 子命令） | `tests/unit/pdf.test.ts`、`tests/integration/pdf.test.ts` | 2026-06-23 |

---

## 📊 可觀測性（Observability）

| 面向 | 說明 |
|------|------|
| 日誌 | INFO：PDF 路徑；ERROR：檔案不存在 / 渲染失敗 |
| 如何偵測故障 | 非零結束碼 + 錯誤訊息 |

---

## 🚫 禁止事項（Out of Scope）

- 不做自訂 CSS 主題系統（MVP 用內建簡潔樣式）。
- 不做頁首頁尾客製（page.pdf 預設）。
- 不做 Markdown 以外格式輸入。

---

## 📎 參考資料（References）

- 相關 ADR：ADR-001（後續追蹤）
- 外部：Playwright `page.pdf()`（Chromium headless）、`marked`（Markdown→HTML）
- 現有實作：`src/merge/`（產出 manual.md）、`src/runner/`（Chromium 啟動模式）
