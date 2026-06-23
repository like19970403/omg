import { describe, expect, it } from 'vitest';
import { parseFlow } from '../../src/flow/flow-parser.js';
import { renderManual } from '../../src/emit/markdown-emitter.js';
import { FlowValidationError } from '../../src/errors.js';
import type { CapturedRun } from '../../src/types.js';

describe('waitFor schema（flow-parser）', () => {
  it('接受 urlContains', () => {
    const f = parseFlow(
      JSON.stringify({ name: 'w', steps: [{ action: 'waitFor', urlContains: '/dashboard' }] }),
    );
    expect(f.steps[0]).toMatchObject({ action: 'waitFor', urlContains: '/dashboard' });
  });

  it('接受 selector + state', () => {
    const f = parseFlow(
      JSON.stringify({
        name: 'w',
        steps: [{ action: 'waitFor', selector: '#x', state: 'visible' }],
      }),
    );
    expect(f.steps[0]).toMatchObject({ action: 'waitFor', selector: '#x', state: 'visible' });
  });

  it('接受 ms', () => {
    const f = parseFlow(JSON.stringify({ name: 'w', steps: [{ action: 'waitFor', ms: 500 }] }));
    expect(f.steps[0]).toMatchObject({ action: 'waitFor', ms: 500 });
  });

  it('N2 - 無任何條件 → 驗證失敗點名 step', () => {
    expect(() =>
      parseFlow(JSON.stringify({ name: 'w', steps: [{ action: 'waitFor' }] })),
    ).toThrow(FlowValidationError);
    expect(() =>
      parseFlow(JSON.stringify({ name: 'w', steps: [{ action: 'waitFor' }] })),
    ).toThrow(/step 1/);
  });

  it('ms 必須為正整數', () => {
    expect(() =>
      parseFlow(JSON.stringify({ name: 'w', steps: [{ action: 'waitFor', ms: 0 }] })),
    ).toThrow(FlowValidationError);
  });
});

describe('waitFor 不進手冊（emitter 契約）', () => {
  it('B1/S3 - waitFor 步驟不佔編號、不出現在 manual', () => {
    // runner 對 waitFor 不產生 CapturedStep；模擬只有可見步驟的 run
    const run: CapturedRun = {
      name: 'w',
      title: 'W',
      capturedAt: '2026-06-23T00:00:00.000Z',
      steps: [
        { index: 1, action: 'goto', description: 'Navigate to /a', screenshot: Buffer.from('1'), boundingBox: null },
        { index: 2, action: 'click', description: 'Click the "X" button', screenshot: Buffer.from('2'), boundingBox: { x: 0, y: 0, width: 1, height: 1 } },
        { index: 3, action: 'click', description: 'Click the "Y" button', screenshot: Buffer.from('3'), boundingBox: { x: 0, y: 0, width: 1, height: 1 } },
      ],
    };
    const md = renderManual(run);
    expect(md).toContain('## Step 1:');
    expect(md).toContain('## Step 2:');
    expect(md).toContain('## Step 3:');
    expect(md).not.toContain('Step 4');
    expect(md).not.toMatch(/waitFor|等待/i);
  });
});
