import type { ClickStep, Step, ControlStep, UploadStep } from '../flow/flow-schema.js';
import type { ElementMeta } from '../types.js';

/**
 * 規則式步驟說明（MVP 不接 AI）。控制步驟（waitFor/assert）與 upload 自有描述，故型別排除。
 * 優先序：annotate 原文 > note 覆蓋 > 依 action 的規則模板。
 */
export function describeStep(step: Exclude<Step, ControlStep | UploadStep>, meta?: ElementMeta): string {
  if (step.action === 'annotate') return step.text;
  if (step.note) return step.note;

  switch (step.action) {
    case 'goto':
      return `Navigate to ${step.url}`;
    case 'click':
      return describeClick(step, meta);
    case 'fill': {
      const field = step.target ?? step.selector ?? '';
      // mask：絕不把 value 寫進手冊（機敏資訊衛生）
      return step.mask
        ? `Fill in the "${field}" field`
        : `Fill in the "${field}" field with "${step.value}"`;
    }
    case 'press':
      return step.target
        ? `Press ${step.key} in the "${step.target}" field`
        : `Press the ${step.key} key`;
  }
}

function describeClick(step: ClickStep, meta?: ElementMeta): string {
  const name = step.target ?? meta?.text ?? null;
  if (name === null) return `Click the element matching "${step.selector}"`;

  const kind = meta?.tagName === 'A' ? 'link' : meta?.tagName === 'BUTTON' ? 'button' : 'element';
  return `Click the "${name}" ${kind}`;
}
