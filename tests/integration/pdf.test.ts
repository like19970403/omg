import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { exportPdf } from '../../src/pdf/pdf-export.js';

let tmp: string;
afterEach(async () => {
  if (tmp) await rm(tmp, { recursive: true, force: true });
});

describe('exportPdf（整合：Playwright page.pdf）', () => {
  it('S1 - 手冊轉出有效 PDF', async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), 'omg-pdf-'));
    await writeFile(
      path.join(tmp, 'manual.md'),
      '# 測試手冊\n\n## 章節 1：登入\n\n這是一段中文說明。\n\n- 步驟一\n- 步驟二\n',
    );
    const out = path.join(tmp, 'manual.pdf');
    await exportPdf(path.join(tmp, 'manual.md'), out, 'A4');

    const buf = await readFile(out);
    expect(buf.length).toBeGreaterThan(0);
    expect(buf.subarray(0, 5).toString('latin1')).toBe('%PDF-'); // PDF 魔術字
  });

  it('B1 - 缺圖的手冊仍產生 PDF（不中斷）', async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), 'omg-pdf-'));
    await mkdir(path.join(tmp, 'screenshots'), { recursive: true });
    await writeFile(
      path.join(tmp, 'manual.md'),
      '# 缺圖手冊\n\n![missing](screenshots/nope.png)\n',
    );
    const out = path.join(tmp, 'manual.pdf');
    await exportPdf(path.join(tmp, 'manual.md'), out, 'A4');
    const buf = await readFile(out);
    expect(buf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });
});
