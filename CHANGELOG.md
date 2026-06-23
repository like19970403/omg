# Changelog

格式依循 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)。

## [Unreleased]

### Added
- **project 概念（SPEC-007）**：flow / merge manifest 可加 `project` 欄位，使輸出分層為
  `<out>/<project>/runs/<run>/`（個別頁面）與 `<out>/<project>/manual/`（最終完整手冊），
  讓個別 run 與完整手冊明確區分、不混雜。無 project 時維持舊路徑（向後相容）。
- **`omg pdf <manual.md>`（SPEC-006）**：把手冊 Markdown 轉 PDF（`marked` → HTML →
  Playwright `page.pdf()`，複用既有 Chromium）。圖片以相對路徑內嵌、自動分頁。
  中文內文需執行環境具備 CJK 字型（如 `fonts-noto-cjk`）。
- **`omg merge <manifest>`（SPEC-005）**：依 manifest 設定檔把多份 run 手冊合併為單一手冊，
  自動生成目錄(TOC)、分章節，並把各 run 截圖複製到合併夾、重新編號為 `ch{N}-step-NN.png`
  （自包含、可攜，供後續轉 PDF）。
- **`assert` 驗證 + `upload` 上傳步驟（SPEC-004）**：
  - `assert`（純驗證、不佔步驟編號）：`textPresent` / `textAbsent` / `selectorPresent` / `urlContains`
    斷言頁面狀態，確認操作真的生效——解決「腳本跑完無報錯但操作未生效」的假成功。
  - `upload`（可見步驟）：對 `input[type=file]` 以 Playwright `setInputFiles` 上傳檔案，
    解決 `fill` 無法上傳的限制（如憑證匯入精靈）。
- **`waitFor` 等待步驟（SPEC-003）**：新增 `{action:"waitFor"}`，可等 `urlContains` / 元素
  `state`(visible/hidden/attached) / 固定 `ms`。純控制步驟——不截圖、不佔手冊步驟編號。
  解決 SPA 提交後非同步跳轉的 race（如登入後 token 未生效即 goto 被踢回）。
- **`omg gen <feature>`（SPEC-002）**：把 Gherkin `.feature` 轉成 flow 草稿（JSON）。
  用 `@cucumber/gherkin` 官方 parser；`keywordType` 語言中立（Then→annotate）；
  中英雙語關鍵字判動作種類；引號（中文「」/英文 `""`）抽 target/value；
  缺漏欄位填 `TODO:` + 警告，不靜默丟失。產出草稿補齊後可被既有 flow schema 驗證。

### Added（MVP / SPEC-001）
- MVP（SPEC-001）：`omg run <flow>` — 宣告式 JSON flow 驅動 Playwright，
  逐步截圖、紅框標註動作目標，產出 Markdown 操作手冊。
- 語意定位：`target`（可見文字）經 getByRole/getByLabel/getByPlaceholder/getByText 鏈解析；
  `selector`（CSS）為逃生口；多命中與 0 命中皆明確報錯點名步驟。
- SPA timing：解析 target 前先 `waitFor({state:'attached'})`，支援 React 等非同步 render 頁面
  （經 `console-dev.merak.kunansec.com` 真實頁驗證）。
- 隱藏元素優雅降級：`boundingBox` 為 null 時輸出無框截圖 + 警告並跳過該動作，run 繼續。
- `mask` 旗標：手冊中隱藏 fill 的機敏值。
- `annotate` 步驟：純說明、無截圖。
