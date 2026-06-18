#!/usr/bin/env node
import { Command } from 'commander';
import { loadFlow } from './flow/flow-parser.js';
import { runFlow } from './runner/runner.js';
import { writeRun } from './emit/output-writer.js';
import { FlowValidationError, StepExecutionError } from './errors.js';

const program = new Command();

program
  .name('omg')
  .description('Operation Manual Generator — flow 檔驅動，自動截圖產生 Markdown 操作手冊')
  .version('0.1.0');

program
  .command('run')
  .argument('<flow-file>', 'flow 檔（JSON）路徑')
  .option('-o, --out <dir>', '輸出根目錄', './output')
  .option('--headed', '顯示瀏覽器視窗', false)
  .option('-n, --name <name>', '覆蓋 run 名稱（預設用 flow.name）')
  .option('-t, --timeout <ms>', '每動作 timeout（毫秒）', '15000')
  .action(async (flowFile: string, opts: RunCliOptions) => {
    await runCommand(flowFile, opts);
  });

type RunCliOptions = {
  out: string;
  headed: boolean;
  name?: string;
  timeout: string;
};

async function runCommand(flowFile: string, opts: RunCliOptions): Promise<void> {
  const timeoutMs = Number.parseInt(opts.timeout, 10);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    fail(`--timeout 必須是正整數（收到 "${opts.timeout}"）`);
  }

  try {
    // 1. 解析 + 驗證（失敗於此 → 不啟動瀏覽器、不建目錄）
    const flow = await loadFlow(flowFile);
    // 2. 執行捕捉
    const run = await runFlow(flow, { headed: opts.headed, timeoutMs, name: opts.name });
    // 3. 寫出
    const dir = await writeRun(run, opts.out);
    console.log(`✅ 手冊已產生：${dir}/manual.md（${run.steps.length} 步）`);
  } catch (err) {
    if (err instanceof FlowValidationError || err instanceof StepExecutionError) {
      fail(err.message);
    }
    throw err;
  }
}

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

program.parseAsync().catch((err: unknown) => {
  console.error(`❌ 非預期錯誤：${(err as Error).message}`);
  process.exit(1);
});
