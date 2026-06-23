# omg — Operation Manual Generator

類似 [Scribe](https://scribe.com/) 的操作手冊產生器：以宣告式 **flow 檔**描述瀏覽器操作，
`omg` 用 Playwright 無頭執行、對每個動作目標截圖並畫紅框標註，產出 **Markdown 操作手冊**。

- 架構決策：[ADR-001](docs/adr/ADR-001-initial-technology-stack.md)
- MVP 規格：[SPEC-001](docs/specs/SPEC-001-mvp-flow-to-markdown-manual.md)

## 安裝

```bash
make setup        # = npm install + npx playwright install chromium
```

## 使用

```bash
omg run examples/merak-login.json --out ./output
# 開發中： npm run dev -- run examples/merak-login.json
```

| 旗標 | 預設 | 說明 |
|------|------|------|
| `--out <dir>` | `./output` | 輸出根目錄 |
| `--headed` | （headless） | 顯示瀏覽器視窗 |
| `--name <name>` | flow.name | 覆蓋 run 名稱 |
| `--timeout <ms>` | `15000` | 每動作 timeout |

產出：`output/<run-name>/manual.md` + `output/<run-name>/screenshots/step-NN.png`。

## 從 Gherkin 產生 flow 草稿（`omg gen`）

已有 BDD `.feature` 檔時，可自動轉成 flow **草稿**（再補齊 TODO 即可餵給 `omg run`）：

```bash
omg gen login.feature                 # 產出 login.flow.json
omg gen login.feature --out my.json    # 指定輸出路徑
```

- 支援中英文 `.feature`（用 `@cucumber/gherkin` 官方 parser，`keywordType` 語言中立）
- `Then`（斷言）→ `annotate` 步驟；`When/Given/And` 依關鍵字判 `goto`/`fill`/`click`/`press`
- 引號內文字（中文「」或英文 `""`）→ `target`／`value`
- 抽不到的欄位（url、無引號的 target）→ 填 `TODO:` 佔位並列出警告，供人工補齊

## 真實腳本目錄 `target/`（不進版控）

含**真實帳號/憑證**的 flow 與 `.feature` 腳本放在 `target/<domain>/`（如 `target/merak/`）。
此目錄內容由 `.gitignore` 排除，**不會進版控**（只保留資料夾結構與 `.gitkeep`）。

```
target/
└── merak/                      # 以 domain 分子目錄
    ├── login.feature           # 真實腳本（被 gitignore，不提交）
    └── login.flow.json
```

```bash
omg gen target/merak/login.feature --out target/merak/login.flow.json
omg run target/merak/login.flow.json --out ./output
```

> ⚠️ 公開的 `examples/` 一律用 placeholder 帳密；真實憑證只放 `target/`。
> 切勿把憑證寫進 `examples/` 或任何進版控的檔案。

## project 分層輸出

flow 與 manifest 可加 `"project": "<name>"` 欄位，讓同一專案的輸出分層存放、個別頁面與完整手冊不混雜：

```
output/<project>/
├── manual/          # omg merge 的最終完整手冊（manual.md + PDF + screenshots/）
└── runs/            # omg run 的各個別頁面
    ├── <run-1>/
    └── <run-2>/
```

flow 加 `"project": "cert-manager"` → `omg run` 輸出至 `output/cert-manager/runs/<run>/`；
manifest 加同欄位 → `omg merge` 輸出至 `output/cert-manager/manual/`，並預設從 `runs/` 讀各章。
無 `project` 時維持 `output/<run-name>/` 舊行為（向後相容）。

## 合併多份手冊（`omg merge`）

把多個 run 的手冊合併成一本有目錄、分章節的單一手冊（截圖複製到合併夾並重新編號）：

```bash
omg merge book.manifest.json --out ./output/my-manual
```

manifest 格式：

```jsonc
{
  "title": "CertManager 使用者操作手冊",
  "inputDir": "output",                       // 各 run 目錄的根（預設 ./output）
  "chapters": [
    { "run": "cert-manager-login", "title": "登入與授權" },   // run = output 下的 run 目錄名
    { "run": "cert-manager-dashboard" }                       // title 省略則用該 run 手冊的 H1
  ]
}
```

產出：`<out>/manual.md`（含 TOC + 各章節）+ `<out>/screenshots/ch{N}-step-NN.png`。

## 匯出 PDF（`omg pdf`）

把手冊（合併後或單一 run 的 manual.md）轉成 PDF：

```bash
omg pdf output/my-manual/manual.md --out my-manual.pdf --format A4
```

`marked` 轉 HTML → Playwright `page.pdf()` 渲染（複用既有 Chromium）；截圖以相對路徑內嵌。

> ⚠️ **中文 PDF 需系統有 CJK 字型**：若內文中文顯示為方框（豆腐字），請安裝中文字型，例如
> `sudo apt-get install -y fonts-noto-cjk`（截圖內的中文不受影響）。

## Flow 檔格式

```jsonc
{
  "name": "merak-login",                  // 必填：run 名稱（輸出目錄與手冊標題）
  "baseUrl": "https://app.example.com",   // 選填：相對 goto url 的前綴
  "viewport": { "width": 1280, "height": 800 },  // 選填（預設 1280×800）
  "steps": [
    { "action": "goto", "url": "/auth/login" },
    { "action": "fill", "target": "Email", "value": "user@example.com" },
    { "action": "fill", "target": "Password", "value": "secret", "mask": true },
    { "action": "click", "target": "LOG IN" },
    { "action": "annotate", "text": "登入成功後會進入儀表板" }
  ]
}
```

### Step 類型

| action | 必填 | 選填 | 說明 |
|--------|------|------|------|
| `goto` | `url` | `note` | 導航（無紅框） |
| `click` | `target` 或 `selector` | `role`、`note` | 點擊；紅框畫在解析到的元素 |
| `fill` | （`target` 或 `selector`）+ `value` | `role`、`mask`、`note` | 輸入；`mask:true` 在手冊中隱藏 value |
| `press` | `key` | `target`、`selector`、`note` | 按鍵；有 target 才畫框 |
| `annotate` | `text` | — | 純說明步驟（無截圖） |
| `waitFor` | （`urlContains`/`target`/`selector`/`ms` 擇一） | `state`(visible/hidden/attached)、`note` | 等待跳轉或元素；**純控制步驟，不截圖、不佔步驟編號**。用於 SPA 提交後跳轉避免 race |
| `assert` | （`textPresent`/`textAbsent`/`selectorPresent`/`urlContains` 擇一） | `note` | **驗證**頁面狀態確認操作生效（防假成功）；純控制步驟，不截圖、不佔編號。失敗即報錯 |
| `upload` | `selector`（file input）+ `file`（路徑） | `note` | 對 `input[type=file]` 上傳檔案（`fill` 無法上傳）；計入手冊步驟 |

### target 語意定位

`target` 填**使用者看得到的文字**（按鈕字樣、欄位 label/placeholder），執行時於頁面解析：

```
fill  : getByRole('textbox') → getByLabel → getByPlaceholder
click : getByRole('button') → getByRole('link') → getByText(exact)
```

- 命中多個 → 報錯，請加 `role` 消歧義或改用 `selector`
- 找不到 → 報錯並列出嘗試過的策略
- `selector`（CSS）為逃生口：無文字的圖示鈕等情境使用；存在時跳過語意解析
- `note` 覆蓋自動產生的步驟說明

## MVP 限制

- **截圖僅 viewport**：目標元素必須在 viewport 內（below-the-fold 的自動捲動為 post-MVP）
- 步驟說明為規則式產生，不接 AI（`--ai` 為 post-MVP）
- flow 僅支援 JSON（YAML 為 post-MVP）

## 開發

```bash
npm test              # vitest（單元 + 整合；整合測試會啟動 headless Chromium）
npm run test:coverage # 覆蓋率
npm run lint          # eslint + tsc --noEmit
npm run build         # tsup → dist/cli.js
```
