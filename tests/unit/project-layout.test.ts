import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, writeFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseFlow } from '../../src/flow/flow-parser.js';
import { parseManifest } from '../../src/merge/merge-manifest.js';
import { writeRun } from '../../src/emit/output-writer.js';
import { mergeManuals } from '../../src/merge/merge.js';
import type { CapturedRun } from '../../src/types.js';

let tmp: string;
afterEach(async () => {
  if (tmp) await rm(tmp, { recursive: true, force: true });
});

const run: CapturedRun = {
  name: 'demo-login',
  title: 'Demo Login',
  capturedAt: '2026-06-23T00:00:00.000Z',
  steps: [
    { index: 1, action: 'goto', description: 'Navigate', screenshot: Buffer.from('1'), boundingBox: null },
  ],
};

describe('project schema', () => {
  it('flow 接受 project 欄位', () => {
    const f = parseFlow(
      JSON.stringify({ name: 'x', project: 'demo', steps: [{ action: 'goto', url: '/' }] }),
    );
    expect(f.project).toBe('demo');
  });

  it('flow 無 project 仍合法（相容）', () => {
    const f = parseFlow(JSON.stringify({ name: 'x', steps: [{ action: 'goto', url: '/' }] }));
    expect(f.project).toBeUndefined();
  });

  it('manifest 接受 project 欄位', () => {
    const m = parseManifest(
      JSON.stringify({ title: 'B', project: 'demo', chapters: [{ run: 'r1' }] }),
    );
    expect(m.project).toBe('demo');
  });
});

describe('writeRun — project 分層', () => {
  it('P1 - 有 project → <out>/<project>/runs/<run>/', async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), 'omg-proj-'));
    const dir = await writeRun(run, tmp, 'demo');
    expect(dir).toBe(path.join(tmp, 'demo', 'runs', 'demo-login'));
    expect(existsSync(path.join(dir, 'manual.md'))).toBe(true);
  });

  it('B1 - 無 project → <out>/<run>/（相容）', async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), 'omg-proj-'));
    const dir = await writeRun(run, tmp);
    expect(dir).toBe(path.join(tmp, 'demo-login'));
  });
});

describe('mergeManuals — project 分層', () => {
  async function makeRun(root: string, name: string) {
    const dir = path.join(root, name);
    await mkdir(path.join(dir, 'screenshots'), { recursive: true });
    await writeFile(path.join(dir, 'manual.md'), `# ${name}\n\n## Step 1: x\n\n![Step 1](screenshots/step-01.png)\n`);
    await writeFile(path.join(dir, 'screenshots', 'step-01.png'), 'png');
  }

  it('P2 - 有 project → manual/ 輸出，從 runs/ 讀', async () => {
    tmp = await mkdtemp(path.join(os.tmpdir(), 'omg-proj-'));
    const out = path.join(tmp, 'output');
    // 個別 run 放在 <out>/<project>/runs/
    await makeRun(path.join(out, 'demo', 'runs'), 'demo-login');
    const dir = await mergeManuals(
      { title: '手冊', project: 'demo', inputDir: out, chapters: [{ run: 'demo-login' }] },
      undefined,
    );
    expect(dir).toBe(path.join(out, 'demo', 'manual'));
    expect(existsSync(path.join(dir, 'manual.md'))).toBe(true);
    const shots = await readdir(path.join(dir, 'screenshots'));
    expect(shots).toEqual(['ch01-step-01.png']);
  });
});
