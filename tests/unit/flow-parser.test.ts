import { describe, expect, it } from 'vitest';
import { parseFlow, loadFlow } from '../../src/flow/flow-parser.js';
import { FlowValidationError } from '../../src/errors.js';

const validFlow = {
  name: 'login-walkthrough',
  baseUrl: 'https://app.example.com',
  viewport: { width: 1280, height: 800 },
  steps: [
    { action: 'goto', url: '/login' },
    { action: 'fill', target: 'Email', value: 'user@example.com' },
    { action: 'fill', target: 'Password', value: 'secret', mask: true },
    { action: 'click', target: 'LOG IN' },
  ],
};

describe('parseFlow', () => {
  it('解析有效 flow（P1 前置）', () => {
    const flow = parseFlow(JSON.stringify(validFlow));
    expect(flow.name).toBe('login-walkthrough');
    expect(flow.steps).toHaveLength(4);
    expect(flow.steps[1]).toMatchObject({ action: 'fill', target: 'Email' });
  });

  it('click 缺 target 與 selector → 報錯點名 step index（N1）', () => {
    const bad = {
      name: 'bad',
      steps: [{ action: 'goto', url: '/x' }, { action: 'click' }],
    };
    expect(() => parseFlow(JSON.stringify(bad))).toThrow(FlowValidationError);
    expect(() => parseFlow(JSON.stringify(bad))).toThrow(/step 2/);
  });

  it('fill 缺 target 與 selector → 報錯點名 step index', () => {
    const bad = {
      name: 'bad',
      steps: [{ action: 'fill', value: 'x' }],
    };
    expect(() => parseFlow(JSON.stringify(bad))).toThrow(/step 1/);
  });

  it('selector 逃生口存在時可省略 target（B3 前置）', () => {
    const flow = parseFlow(
      JSON.stringify({
        name: 'escape',
        steps: [{ action: 'click', selector: 'button.toggle-password' }],
      }),
    );
    expect(flow.steps[0]).toMatchObject({ selector: 'button.toggle-password' });
  });

  it('未知 action → 報錯點名 step index', () => {
    const bad = {
      name: 'bad',
      steps: [{ action: 'goto', url: '/x' }, { action: 'hover', target: 'X' }],
    };
    expect(() => parseFlow(JSON.stringify(bad))).toThrow(/step 2/);
  });

  it('空 steps → 驗證失敗', () => {
    expect(() => parseFlow(JSON.stringify({ name: 'empty', steps: [] }))).toThrow(
      FlowValidationError,
    );
  });

  it('非合法 JSON → FlowValidationError（N2）', () => {
    expect(() => parseFlow('{ not json')).toThrow(FlowValidationError);
    expect(() => parseFlow('{ not json')).toThrow(/JSON/);
  });

  it('name 為空字串 → 驗證失敗', () => {
    expect(() => parseFlow(JSON.stringify({ name: '', steps: validFlow.steps }))).toThrow(
      FlowValidationError,
    );
  });

  it('baseUrl 非合法 URL → 驗證失敗', () => {
    expect(() =>
      parseFlow(JSON.stringify({ ...validFlow, baseUrl: 'not a url' })),
    ).toThrow(FlowValidationError);
  });
});

describe('loadFlow', () => {
  it('檔案不存在 → FlowValidationError 附路徑', async () => {
    await expect(loadFlow('/nonexistent/flow.json')).rejects.toThrow(FlowValidationError);
    await expect(loadFlow('/nonexistent/flow.json')).rejects.toThrow(/\/nonexistent\/flow\.json/);
  });
});
