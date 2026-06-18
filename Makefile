APP_NAME := omg
VERSION  := 0.1.0

include $(HOME)/.claude/asp/Makefile.inc

# 專案專屬 targets（test / lint 由 Makefile.inc 自動轉發到 npm scripts）
setup: ## 安裝依賴 + Chromium
	npm install
	npx playwright install chromium
