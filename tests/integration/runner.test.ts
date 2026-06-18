import { describe, expect, it, vi } from 'vitest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runFlow } from '../../src/runner/runner.js';
import { parseFlow } from '../../src/flow/flow-parser.js';
import { StepExecutionError } from '../../src/errors.js';

const fixtureUrl =
  'file://' + path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/login.html');

function flowWith(steps: unknown[]) {
  return parseFlow(JSON.stringify({ name: 'it-flow', steps }));
}

const RUN_OPTS = { headed: false, timeoutMs: 5_000 };

describe('runFlow（整合：headless Chromium + 本地 fixture）', () => {
  it('S1 - 語意定位走完 login flow，元素步驟皆有紅框', async () => {
    const run = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'fill', target: 'Email', value: 'user@example.com' },
        { action: 'fill', target: 'Password', value: 'secret', mask: true },
        { action: 'click', target: 'LOG IN' },
      ]),
      RUN_OPTS,
    );

    expect(run.steps).toHaveLength(4);
    // goto：有截圖、無框
    expect(run.steps[0]!.screenshot).toBeInstanceOf(Buffer);
    expect(run.steps[0]!.boundingBox).toBeNull();
    // 元素步驟：有截圖、有框
    for (const step of run.steps.slice(1)) {
      expect(step.screenshot).toBeInstanceOf(Buffer);
      expect(step.boundingBox).not.toBeNull();
      expect(step.boundingBox!.width).toBeGreaterThan(0);
    }
    // mask 不洩漏 value
    expect(run.steps[2]!.description).not.toContain('secret');
    // 規則式說明
    expect(run.steps[3]!.description).toBe('Click the "LOG IN" button');
  });

  it('S4 - target 多命中 → StepExecutionError 點名 step 與命中數', async () => {
    const flow = flowWith([
      { action: 'goto', url: fixtureUrl },
      { action: 'click', target: 'Save' },
    ]);
    const err = await runFlow(flow, RUN_OPTS).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(StepExecutionError);
    expect((err as StepExecutionError).stepIndex).toBe(2);
    expect((err as StepExecutionError).message).toMatch(/不唯一/);
    expect((err as StepExecutionError).message).toMatch(/2/); // 命中數
  });

  it('target 0 命中 → StepExecutionError 附嘗試過的策略', async () => {
    const flow = flowWith([
      { action: 'goto', url: fixtureUrl },
      { action: 'click', target: 'No Such Button' },
    ]);
    const err = await runFlow(flow, RUN_OPTS).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(StepExecutionError);
    expect((err as StepExecutionError).message).toMatch(/找不到/);
    expect((err as StepExecutionError).message).toMatch(/getByRole/);
  });

  it('S3 - 隱藏元素（selector 可解析、box null）→ 無框截圖 + 警告 + run 繼續', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const run = await runFlow(
        flowWith([
          { action: 'goto', url: fixtureUrl },
          { action: 'click', selector: '#hidden-btn' },
          { action: 'annotate', text: '後續步驟仍執行' },
        ]),
        RUN_OPTS,
      );
      expect(run.steps).toHaveLength(3);
      expect(run.steps[1]!.screenshot).toBeInstanceOf(Buffer);
      expect(run.steps[1]!.boundingBox).toBeNull();
      expect(run.steps[2]!.description).toBe('後續步驟仍執行');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('step 2'));
    } finally {
      warn.mockRestore();
    }
  });

  it('S5 - 無文字圖示鈕以 selector 逃生口定位並畫框', async () => {
    const run = await runFlow(
      flowWith([
        { action: 'goto', url: fixtureUrl },
        { action: 'click', selector: 'button.toggle-password' },
      ]),
      RUN_OPTS,
    );
    expect(run.steps[1]!.boundingBox).not.toBeNull();
    expect(run.steps[1]!.description).toBe('Click the element matching "button.toggle-password"');
  });
});
