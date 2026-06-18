import type { Locator, Page } from 'playwright';
import { StepExecutionError } from '../errors.js';
import type { ClickStep, FillStep, PressStep } from '../flow/flow-schema.js';
import type { ElementMeta } from '../types.js';

type ResolvableStep = ClickStep | FillStep | PressStep;

type Strategy = { label: string; locator: Locator };

/**
 * 依 action 與 target 建立語意定位策略鏈（順序即優先序，見 ADR-001 / SPEC-001）。
 * selector（CSS 逃生口）存在時，跳過語意鏈直接使用。
 */
function strategiesFor(page: Page, step: ResolvableStep): Strategy[] {
  if (step.selector) {
    return [{ label: `locator("${step.selector}")`, locator: page.locator(step.selector) }];
  }
  const name = step.target!;
  if ('role' in step && step.role) {
    const role = step.role as Parameters<Page['getByRole']>[0];
    return [{ label: `getByRole("${step.role}")`, locator: page.getByRole(role, { name }) }];
  }
  if (step.action === 'fill') {
    return [
      { label: 'getByRole(textbox)', locator: page.getByRole('textbox', { name }) },
      { label: 'getByLabel', locator: page.getByLabel(name) },
      { label: 'getByPlaceholder', locator: page.getByPlaceholder(name) },
    ];
  }
  // click / press：button → link → text(exact)
  return [
    { label: 'getByRole(button)', locator: page.getByRole('button', { name }) },
    { label: 'getByRole(link)', locator: page.getByRole('link', { name }) },
    { label: 'getByText(exact)', locator: page.getByText(name, { exact: true }) },
  ];
}

/**
 * 解析步驟目標為單一 Locator。
 * 先等待任一策略的元素出現（SPA render 需要時間，避免在掛載前就誤判 0 命中），
 * 再逐策略數命中：0 命中 → 報錯附嘗試過的策略；>1 命中 → 報錯附命中數，建議補 role/selector。
 */
export async function resolveLocator(
  page: Page,
  step: ResolvableStep,
  stepIndex: number,
  timeoutMs: number,
): Promise<Locator> {
  const strategies = strategiesFor(page, step);
  const targetDesc = step.selector ?? `target "${step.target}"`;

  // 等到任一策略至少出現一個元素（或全部 timeout）。timeout 不直接拋，交由下方統一報錯。
  await Promise.race(
    strategies.map((s) =>
      s.locator
        .first()
        .waitFor({ state: 'attached', timeout: timeoutMs })
        .catch(() => undefined),
    ),
  );

  for (const { locator } of strategies) {
    const count = await locator.count();
    if (count === 1) return locator;
    if (count > 1) {
      throw new StepExecutionError(
        `step ${stepIndex}: ${targetDesc} 不唯一（命中 ${count} 個），請補 role 或改用 selector`,
        stepIndex,
      );
    }
  }
  const tried = strategies.map((s) => s.label).join(' → ');
  throw new StepExecutionError(
    `step ${stepIndex}: 找不到 ${targetDesc}（已嘗試：${tried}）`,
    stepIndex,
  );
}

/** 取得元素的 boundingBox / 文字 / tagName（畫框與規則式說明用）。 */
export async function readMeta(locator: Locator): Promise<ElementMeta> {
  const [boundingBox, text, tagName] = await Promise.all([
    locator.boundingBox(),
    locator.innerText().then((t) => t.trim() || null).catch(() => null),
    locator.evaluate((el) => el.tagName).catch(() => null),
  ]);
  return { boundingBox, text, tagName };
}
