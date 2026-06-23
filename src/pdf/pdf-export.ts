import { readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { FlowValidationError } from '../errors.js';
import { renderHtml } from './markdown-to-html.js';

/** 從 manual.md 取 H1 當 PDF 標題。 */
function titleOf(md: string): string {
  return md.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? 'Manual';
}

/**
 * 把 manual.md 轉成 PDF：marked → HTML → Playwright page.pdf。
 * 圖片以 manual.md 同層為 base URL 解析（相對 screenshots/ 路徑）。
 */
export async function exportPdf(
  manualPath: string,
  outPath: string,
  format: string = 'A4',
): Promise<void> {
  if (!existsSync(manualPath)) {
    throw new FlowValidationError(`找不到手冊檔 ${manualPath}`);
  }
  const md = await readFile(manualPath, 'utf8');
  const html = renderHtml(md, titleOf(md));
  // 寫臨時 HTML 到 manual.md 同層，用 file:// 載入 → screenshots/ 相對路徑自然解析
  const dir = path.dirname(path.resolve(manualPath));
  const tmpHtml = path.join(dir, '.omg-pdf-tmp.html');
  await writeFile(tmpHtml, html, 'utf8');

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(tmpHtml).toString(), { waitUntil: 'networkidle' });
    await page.pdf({ path: outPath, format, printBackground: true, margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' } });
  } finally {
    await browser.close();
    await rm(tmpHtml, { force: true });
  }
}
