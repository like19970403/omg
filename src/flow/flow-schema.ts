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

export const stepSchema = z.discriminatedUnion('action', [
  gotoStep,
  clickStep,
  fillStep,
  pressStep,
  annotateStep,
]);

const viewportSchema = z.strictObject({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const flowSchema = z
  .strictObject({
    name: z.string().min(1),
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
    });
  });

export type Flow = z.infer<typeof flowSchema>;
export type Step = z.infer<typeof stepSchema>;
export type ClickStep = Extract<Step, { action: 'click' }>;
export type FillStep = Extract<Step, { action: 'fill' }>;
export type PressStep = Extract<Step, { action: 'press' }>;
