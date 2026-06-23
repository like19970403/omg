import { describe, expect, it } from 'vitest';
import { parseFlow } from '../../src/flow/flow-parser.js';
import { FlowValidationError } from '../../src/errors.js';

describe('assert schema', () => {
  it('接受 textPresent', () => {
    const f = parseFlow(
      JSON.stringify({ name: 'a', steps: [{ action: 'assert', textPresent: 'OK' }] }),
    );
    expect(f.steps[0]).toMatchObject({ action: 'assert', textPresent: 'OK' });
  });

  it('接受 selectorPresent / urlContains / textAbsent', () => {
    const f = parseFlow(
      JSON.stringify({
        name: 'a',
        steps: [
          { action: 'assert', selectorPresent: '#x' },
          { action: 'assert', urlContains: '/done' },
          { action: 'assert', textAbsent: 'Error' },
        ],
      }),
    );
    expect(f.steps).toHaveLength(3);
  });

  it('N2 - 無任何條件 → 驗證失敗點名 step', () => {
    expect(() =>
      parseFlow(JSON.stringify({ name: 'a', steps: [{ action: 'assert' }] })),
    ).toThrow(FlowValidationError);
    expect(() =>
      parseFlow(JSON.stringify({ name: 'a', steps: [{ action: 'assert' }] })),
    ).toThrow(/step 1/);
  });
});

describe('upload schema', () => {
  it('接受 selector + file', () => {
    const f = parseFlow(
      JSON.stringify({
        name: 'u',
        steps: [{ action: 'upload', selector: '#upload', file: './x.pem' }],
      }),
    );
    expect(f.steps[0]).toMatchObject({ action: 'upload', selector: '#upload', file: './x.pem' });
  });

  it('缺 selector 或 file → 驗證失敗', () => {
    expect(() =>
      parseFlow(JSON.stringify({ name: 'u', steps: [{ action: 'upload', selector: '#x' }] })),
    ).toThrow(FlowValidationError);
    expect(() =>
      parseFlow(JSON.stringify({ name: 'u', steps: [{ action: 'upload', file: './x' }] })),
    ).toThrow(FlowValidationError);
  });
});
