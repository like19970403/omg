import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runFlow } from '../../src/runner/runner.js';
import { parseFlow } from '../../src/flow/flow-parser.js';
import { StepExecutionError } from '../../src/errors.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const fixtureUrl = 'file://' + path.resolve(dir, '../fixtures/login.html');
const uploadFile = path.resolve(dir, '../fixtures/sample-upload.txt');

const flowWith = (steps: unknown[]) => parseFlow(JSON.stringify({ name: 'au', steps }));
const RUN = { headed: false, timeoutMs: 5_000 };

describe('assert（整合）', () => {
  it('S1 - textPresent 通過且不佔步驟號', async () => {
    const run = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'assert', textPresent: 'Sign In Fixture' },
        { action: 'click', target: 'LOG IN' },
      ]),
      RUN,
    );
    expect(run.steps).toHaveLength(2); // goto + click（assert 不算）
    expect(run.steps.map((s) => s.index)).toEqual([1, 2]);
  });

  it('S3/N1 - textPresent 不存在 → StepExecutionError', async () => {
    const err = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'assert', textPresent: '不存在的文字XYZ' },
      ]),
      RUN,
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(StepExecutionError);
    expect((err as StepExecutionError).stepIndex).toBe(2);
  });

  it('selectorPresent 通過', async () => {
    const run = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'assert', selectorPresent: '#login' },
      ]),
      RUN,
    );
    expect(run.steps).toHaveLength(1);
  });
});

describe('upload（整合）', () => {
  it('S2 - 上傳檔案後頁面顯示檔名，upload 計入步驟', async () => {
    const run = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'upload', selector: '#upload', file: uploadFile },
        { action: 'assert', textPresent: 'sample-upload.txt' },
      ]),
      RUN,
    );
    // goto + upload = 2 可見步驟（assert 不算）
    expect(run.steps).toHaveLength(2);
    expect(run.steps[1]!.action).toBe('upload');
  });

  it('N3 - 上傳不存在的檔 → StepExecutionError', async () => {
    const err = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'upload', selector: '#upload', file: '/nonexistent/x.pem' },
      ]),
      RUN,
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(StepExecutionError);
  });
});
