import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { CapturedRun } from '../types.js';
import { renderManual } from './markdown-emitter.js';
import { screenshotRelPath } from './paths.js';

/**
 * 寫出 run 目錄：manual.md + screenshots/*.png。本專案唯一的檔案寫入模組。
 * 寫入前先清空 run 目錄 — 避免前次較短執行的舊截圖殘留（重跑為冪等）。
 * 有 project → <outDir>/<project>/runs/<run>/；否則 <outDir>/<run>/（向後相容）。
 * @returns run 目錄絕對路徑
 */
export async function writeRun(
  run: CapturedRun,
  outDir: string,
  project?: string,
): Promise<string> {
  const runDir = project
    ? path.join(outDir, project, 'runs', run.name)
    : path.join(outDir, run.name);
  await rm(runDir, { recursive: true, force: true });
  await mkdir(path.join(runDir, 'screenshots'), { recursive: true });

  for (const step of run.steps) {
    if (step.screenshot !== null) {
      await writeFile(path.join(runDir, screenshotRelPath(step.index)), step.screenshot);
    }
  }
  await writeFile(path.join(runDir, 'manual.md'), renderManual(run), 'utf8');
  return runDir;
}
