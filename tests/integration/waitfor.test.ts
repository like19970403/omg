import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runFlow } from '../../src/runner/runner.js';
import { parseFlow } from '../../src/flow/flow-parser.js';
import { StepExecutionError } from '../../src/errors.js';

const fixtureUrl =
  'file://' + path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/login.html');

const flowWith = (steps: unknown[]) => parseFlow(JSON.stringify({ name: 'wf', steps }));
const RUN = { headed: false, timeoutMs: 5_000 };

describe('waitFor（整合）', () => {
  it('S1/P2 - 等延遲出現的元素後才繼續，且 waitFor 不佔步驟號', async () => {
    const run = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'click', selector: '#reveal' },
        { action: 'waitFor', selector: '#delayed', state: 'visible' },
        { action: 'click', target: 'LOG IN' },
      ]),
      RUN,
    );
    // 可見步驟只有 3 個（goto, click reveal, click LOG IN）；waitFor 不產生 step
    expect(run.steps).toHaveLength(3);
    expect(run.steps.map((s) => s.index)).toEqual([1, 2, 3]);
    expect(run.steps.some((s) => s.action === ('waitFor' as never))).toBe(false);
  });

  it('N1 - 等永不出現的元素 → StepExecutionError', async () => {
    const err = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'waitFor', selector: '#never-exists', state: 'visible' },
      ]),
      { ...RUN, timeoutMs: 1500 },
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(StepExecutionError);
    expect((err as StepExecutionError).stepIndex).toBe(2);
  });

  it('urlContains - 等 URL（fixture 本身路徑）', async () => {
    const run = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'waitFor', urlContains: 'login.html' },
        { action: 'click', target: 'LOG IN' },
      ]),
      RUN,
    );
    expect(run.steps).toHaveLength(2); // goto + click（waitFor 不算）
  });
});
