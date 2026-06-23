# ROADMAP — CertManager 完整操作手冊計畫

> 目標：為 `cert-manager-system`（`http://localhost:8888`，CertManager v0.6.0）的整站 9 個頁面/功能
> 產出可執行的 omg flow 腳本與各功能 Markdown 手冊，最終合併為一份完整使用者操作手冊並支援匯出 PDF。
>
> 最後更新：2026-06-23 ｜ workflow: standard ｜ 本檔為人類審閱用計畫，非 autopilot YAML。

---

## 一、為什麼需要先做 omg 核心增強

探測 `localhost:8888` 時，**穩定複現**了一個 omg 既有缺口：

> `click 登入` 觸發 SPA 非同步跳轉；omg 目前沒有「等待跳轉 / 等待元素出現」的步驟，
> 導致 click 後立刻 `goto` 會**時好時壞地被 auth guard 踢回登入頁**（race condition）。

這影響**所有「提交後跳轉」流程**（登入、匯入精靈下一步、新增送出後）。因此整站腳本的前提，是先補
omg 的等待能力。此外「合併手冊」與「PDF 匯出」也是 omg 目前沒有的功能。

→ 三個 omg 核心增強，皆走 ASP 正規 ADR/SPEC 流程：

| SPEC | 功能 | 為什麼需要 | 依賴 |
|------|------|-----------|------|
| **SPEC-003** | `waitFor` 等待步驟 | 解決 SPA 跳轉 race，是多頁腳本的前提 | ✅ 完成 |
| **SPEC-004** | `assert` 驗證 + `upload` 上傳步驟 | 防寫入「假成功」、支援檔案上傳（探測寫入頁時發現） | ✅ 完成 |
| **SPEC-005** | 合併多份 flow 手冊為單一手冊 | 把各頁 manual.md 整合成一本 | 內容產出後 |
| **SPEC-006** | 匯出 PDF | 最終交付格式 | SPEC-005 後 |

---

## 二、整站地圖（已探測，真實 UI）

| # | 頁面 | 路徑 | 主要操作 | 現有資料 | 類型 |
|---|------|------|----------|----------|------|
| 1 | 總覽 | `/` | 看儀表板（憑證/到期/設備/換證卡片） | 2 憑證 | 唯讀 |
| 2 | 憑證管理 | `/certs` | 匯入憑證·續發·刪除 | 2 列 | **寫入** |
| 3 | 設備管理 | `/deployments` | 新增目標設備 | 0 列 | **寫入** |
| 4 | 告警 | `/alerts` | 標已讀·篩選（全部/未讀/嚴重/警告） | — | 輕寫入 |
| 5 | 稽核日誌 | `/audit` | 篩選·匯出 CSV | 200 列 | 唯讀 |
| 6 | 使用者管理 | `/users` | 新增使用者·重設密碼·停用 | 13 列 | **寫入** |
| 7 | DNS 託管設定 | `/settings/dns-zones` | 新增·健康檢查·刪除 | 1 列 | **寫入** |
| 8 | 廠商連線設定 | `/settings/vendor` | 看連線狀態與各憑證 sslStatus | 2 列 | 唯讀 |
| 9 | 授權資訊 | `/license-info` | 看授權·重新整理 | — | 唯讀 |

定位策略註記（探測結論）：登入頁的 Email/密碼欄無有效 label 關聯，須用 CSS 逃生口
（`input[type="email"]` / `input[type="password"]`）；按鈕多可用語意 target（如「登入」「匯入憑證」）。

---

## 三、測試資料策略（寫入型頁面）

決策：**用明顯的假資料**（能跑多少算多少，失敗步驟標註）。範例：

| 頁面 | 假資料 |
|------|--------|
| 設備管理 | 名稱 `test-device-01`、位址 `192.0.2.10`（TEST-NET，RFC 5737） |
| 使用者管理 | email `test-user-01@example.com`、角色 viewer |
| DNS 託管 | 名稱 `test-zone`、apex `example.com`、假 token（健康檢查預期失敗 → 標註） |
| 憑證匯入 | 需要 PEM 檔；無測試 PEM 時此頁標為「需你提供 PEM」 |

> ⚠️ 寫入會改變 dev 系統狀態、留下測試資料。每個寫入腳本執行前會再次確認。

---

## 四、執行階段（依序，每階段回報）

### 階段 0 — 登入腳本（✅ 已完成）
`target/cert-manager/01-login.flow.json` 已可跑、紅框正確、mask 生效。
（登入後跳轉步驟待 SPEC-003 的 waitFor 完成後修正為穩定版。）

### 階段 1 — SPEC-003：waitFor 等待步驟（omg 核心）
- ADR（若需）→ SPEC-003 → TDD → 實作。
- 新增 step：`{ "action": "waitFor", "target"/"selector"/"urlContains": ..., "state": "visible" }`。
- 解決登入/提交後跳轉 race。完成後修正 01-login 的跳轉步驟。

### 階段 2 — 唯讀頁腳本（5 頁，低風險先行）
總覽 / 稽核日誌 / 廠商連線 / 授權資訊 / 告警（篩選為主）。各自產 manual.md。

### 階段 3 — 寫入頁腳本（4 頁，需假資料 + 執行前確認）
設備管理 / 使用者管理 / DNS 託管 / 憑證匯入（PEM 待提供）。

### 階段 4 — SPEC-004：合併手冊
把 `target/cert-manager/*` 各 manual 合併為一本 `CertManager 操作手冊`（章節 = 各功能）。

### 階段 5 — SPEC-005：PDF 匯出
技術選項（待 ADR 決策）：
- **A. Playwright `page.pdf()`**：把合併後的 HTML 渲染成 PDF（已有 Playwright 依賴，零新增）。
- **B. md-to-pdf / markdown-pdf**：Markdown 直轉 PDF（新增依賴）。
- 傾向 A（複用既有 Chromium，控制排版），最終由 ADR 定案。

---

## 五、產出物落點

| 類型 | 位置 | 進版控？ |
|------|------|----------|
| omg 核心新功能（SPEC-003/004/005 程式碼） | `src/` | ✅ 是 |
| ADR/SPEC 文件 | `docs/adr/`、`docs/specs/` | ✅ 是 |
| CertManager 腳本（含真實帳密） | `target/cert-manager/` | ❌ gitignore |
| 產出的手冊與 PDF | `output/` | ❌ gitignore |

---

## 六、待你確認的決策點（執行中會逐一問）

- SPEC-003 是否需要獨立 ADR（waitFor 屬 flow schema 擴充，可能併入 ADR-001 追蹤）。
- SPEC-005 PDF 引擎選 A 還是 B（ADR 決策）。
- 憑證匯入頁是否提供測試 PEM，或先跳過該頁。
