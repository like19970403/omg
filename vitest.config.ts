import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // runner 整合測試會啟動 Chromium，給寬裕的單測 timeout
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // cli 是編排層（process.exit/stdout），由整合與 e2e 覆蓋
      exclude: ['src/cli.ts'],
    },
  },
});
