import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, readdir, rm, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeRun } from '../../src/emit/output-writer.js';
import type { CapturedRun } from '../../src/types.js';

const run: CapturedRun = {
  name: 'demo',
  title: 'Demo',
  capturedAt: '2026-06-11T08:00:00.000Z',
  steps: [
    {
      index: 1,
      action: 'goto',
      description: 'Navigate to https://x.dev',
      screenshot: Buffer.from('png-bytes-1'),
      boundingBox: null,
    },
    {
      index: 2,
      action: 'annotate',
      description: '純說明步驟',
      screenshot: null,
      boundingBox: null,
    },
  ],
};

let tmp: string;

afterEach(async () => {
  if (tmp) await rm(tmp, { recursive: true, force: true });
});

describe('writeRun（唯一寫檔模組）', () => {
  it('建立 run 目錄、寫 manual.md 與截圖', async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), 'omg-test-'));
    const dir = await writeRun(run, tmp);

    expect(dir).toBe(path.join(tmp, 'demo'));
    const manual = await readFile(path.join(dir, 'manual.md'), 'utf8');
    expect(manual).toContain('# Demo');
    const shots = await readdir(path.join(dir, 'screenshots'));
    expect(shots).toEqual(['step-01.png']); // annotate-only 不產生圖
  });

  it('B2 - 重跑前清空 run 目錄（舊截圖不殘留、冪等）', async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), 'omg-test-'));
    const staleDir = path.join(tmp, 'demo', 'screenshots');
    await mkdir(staleDir, { recursive: true });
    await writeFile(path.join(staleDir, 'step-99.png'), 'stale');

    const dir = await writeRun(run, tmp);
    const shots = await readdir(path.join(dir, 'screenshots'));
    expect(shots).toEqual(['step-01.png']);
    expect(existsSync(path.join(staleDir, 'step-99.png'))).toBe(false);
  });
});
