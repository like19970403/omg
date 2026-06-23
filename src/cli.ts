#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Command } from 'commander';
import { loadFlow } from './flow/flow-parser.js';
import { runFlow } from './runner/runner.js';
import { writeRun } from './emit/output-writer.js';
import { convertFeature } from './gherkin/gherkin-to-flow.js';
import { parseManifest } from './merge/merge-manifest.js';
import { mergeManuals } from './merge/merge.js';
import { exportPdf } from './pdf/pdf-export.js';
import { FlowValidationError, StepExecutionError, GherkinParseError } from './errors.js';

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

program
  .command('gen')
  .description('把 Gherkin .feature 轉成 flow 草稿（JSON）')
  .argument('<feature-file>', '.feature 檔路徑')
  .option('-o, --out <file>', '輸出 flow 草稿路徑（預設 <feature>.flow.json）')
  .option('-n, --name <name>', '覆蓋 flow 名稱')
  .action(async (featureFile: string, opts: GenCliOptions) => {
    await genCommand(featureFile, opts);
  });

program
  .command('merge')
  .description('依 manifest 合併多份 run 手冊為單一手冊（複製截圖、重新編號）')
  .argument('<manifest-file>', '合併 manifest（JSON）路徑')
  .option('-o, --out <dir>', '合併輸出夾（預設 ./output/<手冊標題>）')
  .action(async (manifestFile: string, opts: { out?: string }) => {
    await mergeCommand(manifestFile, opts);
  });

program
  .command('pdf')
  .description('把手冊 manual.md 轉成 PDF（marked → Playwright page.pdf）')
  .argument('<manual-file>', '手冊 manual.md 路徑（同層需有 screenshots/）')
  .option('-o, --out <file>', '輸出 PDF 路徑（預設同名 .pdf）')
  .option('-f, --format <size>', '紙張大小（A4 / Letter）', 'A4')
  .action(async (manualFile: string, opts: { out?: string; format: string }) => {
    await pdfCommand(manualFile, opts);
  });

type RunCliOptions = {
  out: string;
  headed: boolean;
  name?: string;
  timeout: string;
};

async function pdfCommand(manualFile: string, opts: { out?: string; format: string }): Promise<void> {
  const out = opts.out ?? manualFile.replace(/\.md$/i, '') + '.pdf';
  try {
    await exportPdf(manualFile, out, opts.format);
    console.log(`✅ PDF 已產生：${out}`);
  } catch (err) {
    if (err instanceof FlowValidationError) fail(err.message);
    throw err;
  }
}

async function mergeCommand(manifestFile: string, opts: { out?: string }): Promise<void> {
  let text: string;
  try {
    text = await readFile(manifestFile, 'utf8');
  } catch (err) {
    fail(`無法讀取 manifest ${manifestFile}：${(err as Error).message}`);
  }
  try {
    const manifest = parseManifest(text, manifestFile);
    const dir = await mergeManuals(manifest, opts.out);
    console.log(`✅ 合併手冊已產生：${dir}/manual.md（${manifest.chapters.length} 章）`);
  } catch (err) {
    if (err instanceof FlowValidationError || err instanceof StepExecutionError) fail(err.message);
    throw err;
  }
}

type GenCliOptions = {
  out?: string;
  name?: string;
};

async function genCommand(featureFile: string, opts: GenCliOptions): Promise<void> {
  let text: string;
  try {
    text = await readFile(featureFile, 'utf8');
  } catch (err) {
    fail(`無法讀取 feature 檔 ${featureFile}：${(err as Error).message}`);
  }

  try {
    const { flow, warnings } = convertFeature(text, { name: opts.name });
    const outPath =
      opts.out ?? path.join(path.dirname(featureFile), `${path.basename(featureFile, path.extname(featureFile))}.flow.json`);
    await writeFile(outPath, JSON.stringify(flow, null, 2) + '\n', 'utf8');

    console.log(`✅ flow 草稿已產生：${outPath}（${flow.steps.length} 步）`);
    if (warnings.length > 0) {
      console.log(`⚠️  ${warnings.length} 項需人工補齊：`);
      for (const w of warnings) console.log(`   - ${w}`);
    }
  } catch (err) {
    if (err instanceof GherkinParseError) fail(err.message);
    throw err;
  }
}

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
    // 3. 寫出（有 project → <out>/<project>/runs/<run>/）
    const dir = await writeRun(run, opts.out, flow.project);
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
