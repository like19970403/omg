import { z } from 'zod';

// Flow + Step 型別的唯一真實來源（SPEC-001 輸入規格）。
// strictObject：未知欄位一律拒絕（邊界驗證，fail-fast）。

const note = z.string().min(1).optional();
const target = z.string().min(1).optional();
const role = z.string().min(1).optional();
const selector = z.string().min(1).optional();

const gotoStep = z.strictObject({
  action: z.literal('goto'),
  url: z.string().min(1),
  note,
});

const clickStep = z.strictObject({
  action: z.literal('click'),
  target,
  role,
  selector,
  note,
});

const fillStep = z.strictObject({
  action: z.literal('fill'),
  target,
  role,
  selector,
  value: z.string(),
  mask: z.boolean().optional(),
  note,
});

const pressStep = z.strictObject({
  action: z.literal('press'),
  key: z.string().min(1),
  target,
  selector,
  note,
});

const annotateStep = z.strictObject({
  action: z.literal('annotate'),
  text: z.string().min(1),
});

const waitForStep = z.strictObject({
  action: z.literal('waitFor'),
  urlContains: z.string().min(1).optional(),
  target,
  selector,
  state: z.enum(['visible', 'hidden', 'attached']).optional(),
  ms: z.number().int().positive().optional(),
  note,
});

const assertStep = z.strictObject({
  action: z.literal('assert'),
  textPresent: z.string().min(1).optional(),
  textAbsent: z.string().min(1).optional(),
  selectorPresent: z.string().min(1).optional(),
  urlContains: z.string().min(1).optional(),
  note,
});

const uploadStep = z.strictObject({
  action: z.literal('upload'),
  selector: z.string().min(1),
  file: z.string().min(1),
  note,
});

export const stepSchema = z.discriminatedUnion('action', [
  gotoStep,
  clickStep,
  fillStep,
  pressStep,
  annotateStep,
  waitForStep,
  assertStep,
  uploadStep,
]);

const viewportSchema = z.strictObject({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const flowSchema = z
  .strictObject({
    name: z.string().min(1),
    project: z.string().min(1).optional(),
    baseUrl: z.string().min(1).optional(),
    viewport: viewportSchema.optional(),
    steps: z.array(stepSchema).min(1),
  })
  .superRefine((flow, ctx) => {
    if (flow.baseUrl !== undefined) {
      try {
        new URL(flow.baseUrl);
      } catch {
        ctx.addIssue({ code: 'custom', path: ['baseUrl'], message: 'baseUrl 必須是合法 URL' });
      }
    }
    // click / fill 必須能定位元素：target 或 selector 至少擇一
    flow.steps.forEach((step, i) => {
      if ((step.action === 'click' || step.action === 'fill') && !step.target && !step.selector) {
        ctx.addIssue({
          code: 'custom',
          path: ['steps', i],
          message: `${step.action} 必須提供 target 或 selector`,
        });
      }
      // waitFor 至少一個等待條件
      if (
        step.action === 'waitFor' &&
        !step.urlContains &&
        !step.target &&
        !step.selector &&
        step.ms === undefined
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['steps', i],
          message: 'waitFor 必須提供 urlContains / target / selector / ms 之一',
        });
      }
      // assert 至少一個斷言條件
      if (
        step.action === 'assert' &&
        !step.textPresent &&
        !step.textAbsent &&
        !step.selectorPresent &&
        !step.urlContains
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['steps', i],
          message: 'assert 必須提供 textPresent / textAbsent / selectorPresent / urlContains 之一',
        });
      }
    });
  });

export type Flow = z.infer<typeof flowSchema>;
export type Step = z.infer<typeof stepSchema>;
export type ClickStep = Extract<Step, { action: 'click' }>;
export type FillStep = Extract<Step, { action: 'fill' }>;
export type PressStep = Extract<Step, { action: 'press' }>;
export type WaitForStep = Extract<Step, { action: 'waitFor' }>;
export type AssertStep = Extract<Step, { action: 'assert' }>;
export type UploadStep = Extract<Step, { action: 'upload' }>;
/** 不產生可見步驟（不截圖、不佔編號）的控制步驟 */
export type ControlStep = WaitForStep | AssertStep;
