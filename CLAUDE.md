# omg — AI 行為設定

> ASP v4.0 | 讀取順序：本檔案 → `.ai_profile` → `~/.claude/CLAUDE.md`（user-level 鐵則）
> Profile 邏輯與 ASP skills 詳見 `~/.claude/asp/profiles/` 與 `~/.claude/skills/asp/`

## 專案說明

**omg（Operation Manual Generator）** — 一個類似 [Scribe](https://scribe.com/) 的工具：以 Playwright
腳本驅動，依宣告式 flow 檔自動執行瀏覽器操作、對每個動作目標截圖並畫紅框標註，產出 **Markdown 操作手冊**。

- 捕捉模式：Playwright 腳本驅動（非瀏覽器擴充、非 OS 桌面捕捉）— 見 [ADR-001](docs/adr/ADR-001-initial-technology-stack.md)
- 技術棧：TypeScript + Node.js + Playwright + sharp + zod + commander
- MVP 範圍：見 [SPEC-001](docs/specs/SPEC-001-mvp-flow-to-markdown-manual.md)

## 特殊規則（選填，覆蓋 user-level 預設）

- 步驟說明為**規則式產生**，MVP **不接 AI/LLM**（`--ai` 為 post-MVP）。
- 截圖**僅 viewport**（`boundingBox()` 相對 viewport）；勿改用 `fullPage` 否則紅框座標偏移。
