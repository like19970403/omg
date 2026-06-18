import { describe, expect, it } from 'vitest';
import { describeStep } from '../../src/describe/describe-step.js';
import type { ElementMeta } from '../../src/types.js';

const buttonMeta: ElementMeta = {
  boundingBox: { x: 0, y: 0, width: 10, height: 10 },
  text: 'LOG IN',
  tagName: 'BUTTON',
};

describe('describeStep（規則式，不接 AI）', () => {
  it('goto → Navigate to {url}', () => {
    expect(describeStep({ action: 'goto', url: 'https://x.dev/login' })).toBe(
      'Navigate to https://x.dev/login',
    );
  });

  it('click + button meta → Click the "..." button', () => {
    expect(describeStep({ action: 'click', target: 'LOG IN' }, buttonMeta)).toBe(
      'Click the "LOG IN" button',
    );
  });

  it('click + link meta → Click the "..." link', () => {
    expect(
      describeStep(
        { action: 'click', target: 'FORGOT PASSWORD?' },
        { ...buttonMeta, tagName: 'A', text: 'FORGOT PASSWORD?' },
      ),
    ).toBe('Click the "FORGOT PASSWORD?" link');
  });

  it('click 無 meta（selector 逃生口）→ Click the element matching "..."', () => {
    expect(describeStep({ action: 'click', selector: 'button.eye' })).toBe(
      'Click the element matching "button.eye"',
    );
  });

  it('fill 未遮蔽 → Fill in the "..." field with "..."', () => {
    expect(describeStep({ action: 'fill', target: 'Email', value: 'a@b.c' })).toBe(
      'Fill in the "Email" field with "a@b.c"',
    );
  });

  it('fill mask:true → 不洩漏 value（Case 4）', () => {
    const text = describeStep({
      action: 'fill',
      target: 'Password',
      value: 'hunter2',
      mask: true,
    });
    expect(text).toBe('Fill in the "Password" field');
    expect(text).not.toContain('hunter2');
  });

  it('press 無 target → Press the {key} key', () => {
    expect(describeStep({ action: 'press', key: 'Enter' })).toBe('Press the Enter key');
  });

  it('press 有 target → Press {key} in the "..." field', () => {
    expect(describeStep({ action: 'press', key: 'Enter', target: 'Email' })).toBe(
      'Press Enter in the "Email" field',
    );
  });

  it('annotate → 原文輸出', () => {
    expect(describeStep({ action: 'annotate', text: '預期看到儀表板' })).toBe('預期看到儀表板');
  });

  it('note 覆蓋規則式說明（所有 action 適用）', () => {
    expect(
      describeStep({ action: 'click', target: 'LOG IN', note: '按下登入，等待跳轉' }, buttonMeta),
    ).toBe('按下登入，等待跳轉');
  });
});
