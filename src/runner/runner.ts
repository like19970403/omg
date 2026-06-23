import { chromium, type Locator, type Page } from 'playwright';
import { describeStep } from '../describe/describe-step.js';
import type { Flow, Step, WaitForStep, AssertStep, UploadStep, ControlStep } from '../flow/flow-schema.js';
import { annotate } from '../annotate/annotator.js';
import { resolveLocator, readMeta } from './locator-meta.js';
import { StepExecutionError } from '../errors.js';
import type { CapturedRun, CapturedStep, ElementMeta } from '../types.js';

export type RunOptions = {
  headed: boolean;
  timeoutMs: number;
  /** 覆蓋 flow.name 作為 run 名稱 */
  name?: string;
  /** ISO 時間戳（由呼叫端注入，便於測試與冪等） */
  now?: string;
};

const DEFAULT_VIEWPORT = { width: 1280, height: 800 };

/** 把人類可讀的 run 名稱轉成標題（kebab/snake → Title Case）。 */
function humanizeTitle(name: string): string {
  return name
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function resolveUrl(baseUrl: string | undefined, url: string): string {
  return baseUrl ? new URL(url, baseUrl).toString() : url;
}

/** 執行整個 flow：逐步驅動 Playwright、截圖標註，回傳 CapturedRun。 */
export async function runFlow(flow: Flow, options: RunOptions): Promise<CapturedRun> {
  const name = options.name ?? flow.name;
  const browser = await chromium.launch({ headless: !options.headed });
  try {
    const context = await browser.newContext({
      viewport: flow.viewport ?? DEFAULT_VIEWPORT,
      deviceScaleFactor: 1, // 維持 box ↔ 像素 1:1
    });
    const page = await context.newPage();
    page.setDefaultTimeout(options.timeoutMs);

    const steps: CapturedStep[] = [];
    let visibleIndex = 0; // waitFor / assert 不佔步驟編號
    for (let i = 0; i < flow.steps.length; i++) {
      const step = flow.steps[i]!;
      if (step.action === 'waitFor') {
        await runWaitFor(page, step, i + 1, options.timeoutMs);
        continue;
      }
      if (step.action === 'assert') {
        await runAssert(page, step, i + 1, options.timeoutMs);
        continue;
      }
      visibleIndex++;
      if (step.action === 'upload') {
        steps.push(await captureUpload(page, step, visibleIndex));
        continue;
      }
      steps.push(await captureStep(page, flow, step, visibleIndex, options));
    }

    return {
      name,
      title: humanizeTitle(name),
      capturedAt: options.now ?? new Date().toISOString(),
      steps,
    };
  } finally {
    await browser.close();
  }
}

/**
 * 純控制步驟：依序滿足等待條件（urlContains → 元素 state → ms）。不截圖、不佔步驟號。
 * timeout 內未達成 → StepExecutionError 附 step index 與條件。
 */
async function runWaitFor(
  page: Page,
  step: WaitForStep,
  index: number,
  timeoutMs: number,
): Promise<void> {
  try {
    if (step.urlContains !== undefined) {
      const needle = step.urlContains;
      await page.waitForURL((u) => u.toString().includes(needle), { timeout: timeoutMs });
    }
    if (step.target || step.selector) {
      const locator = step.selector
        ? page.locator(step.selector)
        : page.getByText(step.target!, { exact: true });
      await locator.first().waitFor({ state: step.state ?? 'visible', timeout: timeoutMs });
    }
    if (step.ms !== undefined) {
      await page.waitForTimeout(step.ms);
    }
  } catch {
    const cond =
      step.urlContains !== undefined
        ? `urlContains "${step.urlContains}"（目前 ${page.url()}）`
        : step.selector || step.target || `ms ${step.ms}`;
    throw new StepExecutionError(`step ${index}: waitFor 等待逾時 — ${cond}`, index);
  }
}

/**
 * 純驗證步驟：斷言頁面狀態以確認操作真的生效（防「假成功」）。不截圖、不佔步驟號。
 * 任一條件不滿足 → StepExecutionError 附 step index 與未滿足條件。
 */
async function runAssert(
  page: Page,
  step: AssertStep,
  index: number,
  timeoutMs: number,
): Promise<void> {
  const fail = (cond: string): never => {
    throw new StepExecutionError(`step ${index}: assert 失敗 — ${cond}`, index);
  };
  if (step.urlContains !== undefined && !page.url().includes(step.urlContains)) {
    fail(`urlContains "${step.urlContains}"（目前 ${page.url()}）`);
  }
  if (step.selectorPresent !== undefined) {
    const visible = await page
      .locator(step.selectorPresent)
      .first()
      .isVisible()
      .catch(() => false);
    if (!visible) fail(`selectorPresent "${step.selectorPresent}" 不存在或不可見`);
  }
  if (step.textPresent !== undefined) {
    // 等文字出現（給 timeout，因為操作結果可能非同步）
    try {
      await page.getByText(step.textPresent).first().waitFor({ state: 'visible', timeout: timeoutMs });
    } catch {
      fail(`textPresent "${step.textPresent}" 未出現`);
    }
  }
  if (step.textAbsent !== undefined) {
    const count = await page.getByText(step.textAbsent).count();
    if (count > 0) fail(`textAbsent "${step.textAbsent}" 不該出現但出現了`);
  }
}

/** 對 file input 設定檔案。file input 常隱藏 → 截圖標註周邊（box 可能 null → 無框降級）。 */
async function captureUpload(page: Page, step: UploadStep, index: number): Promise<CapturedStep> {
  const locator = page.locator(step.selector);
  try {
    await locator.setInputFiles(step.file);
  } catch (err) {
    throw new StepExecutionError(
      `step ${index}: upload 失敗（${step.file}）— ${(err as Error).message.split('\n')[0]}`,
      index,
    );
  }
  const meta = await readMeta(locator);
  const screenshot = await captureWithBox(page, meta, index);
  const fileName = step.file.split('/').pop() ?? step.file;
  return {
    index,
    action: 'upload',
    description: step.note ?? `Upload file "${fileName}"`,
    screenshot,
    boundingBox: meta.boundingBox,
  };
}

async function captureStep(
  page: Page,
  flow: Flow,
  step: Exclude<Step, ControlStep | UploadStep>,
  index: number,
  options: RunOptions,
): Promise<CapturedStep> {
  // annotate：純說明，無動作無截圖
  if (step.action === 'annotate') {
    return { index, action: 'annotate', description: describeStep(step), screenshot: null, boundingBox: null };
  }

  // goto：先導航，再截圖（無框）
  if (step.action === 'goto') {
    await page.goto(resolveUrl(flow.baseUrl, step.url), {
      waitUntil: 'load',
      timeout: options.timeoutMs,
    });
    const screenshot = await page.screenshot();
    return { index, action: 'goto', description: describeStep(step), screenshot, boundingBox: null };
  }

  // press 無 target/selector：純鍵盤，截圖無框
  if (step.action === 'press' && !step.target && !step.selector) {
    const screenshot = await page.screenshot();
    await page.keyboard.press(step.key);
    return { index, action: 'press', description: describeStep(step), screenshot, boundingBox: null };
  }

  // 元素動作（click / fill / 帶 target 的 press）
  const locator = await resolveLocator(page, step, index, options.timeoutMs);
  const meta = await readMeta(locator);

  // 動作前先截圖 + 畫框（呈現「即將操作」狀態）
  const screenshot = await captureWithBox(page, meta, index);
  // box 為 null = 元素隱藏/離畫面，動作無從執行 → 跳過動作但保留步驟（優雅降級，run 繼續）
  if (meta.boundingBox !== null) {
    await performAction(step, locator);
  }

  return {
    index,
    action: step.action,
    description: describeStep(step, meta),
    screenshot,
    boundingBox: meta.boundingBox,
  };
}

/** 截圖；boundingBox 有值則畫紅框，否則輸出無框截圖並警告（優雅降級）。 */
async function captureWithBox(page: Page, meta: ElementMeta, index: number): Promise<Buffer> {
  const raw = await page.screenshot();
  if (meta.boundingBox === null) {
    console.warn(`step ${index}: 目標 boundingBox 為 null（隱藏/離畫面），截圖不畫紅框`);
    return raw;
  }
  const vp = page.viewportSize() ?? DEFAULT_VIEWPORT;
  return annotate(raw, meta.boundingBox, vp);
}

async function performAction(step: Step, locator: Locator): Promise<void> {
  switch (step.action) {
    case 'click':
      await locator.click();
      break;
    case 'fill':
      await locator.fill(step.value);
      break;
    case 'press':
      await locator.press(step.key);
      break;
  }
}
