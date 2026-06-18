import { Parser, AstBuilder, GherkinClassicTokenMatcher } from '@cucumber/gherkin';
import { IdGenerator } from '@cucumber/messages';
import { GherkinParseError } from '../errors.js';
import type { Flow, Step } from '../flow/flow-schema.js';

export type ConvertResult = {
  flow: Flow;
  /** 含 TODO 佔位或降級的步驟警告（1-based 步驟編號），供使用者補齊 */
  warnings: string[];
};

/** 抽出 text 中所有引號內文字（支援中文「」與英文 ""／''）。 */
export function extractQuoted(text: string): string[] {
  const out: string[] = [];
  const re = /「([^」]*)」|"([^"]*)"|'([^']*)'/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push(m[1] ?? m[2] ?? m[3] ?? '');
  }
  return out;
}

type ActionKind = 'goto' | 'click' | 'fill' | 'press' | null;

/** 由步驟 text 以中英雙語關鍵字判斷動作種類；無法判斷回 null。 */
export function classifyAction(text: string): ActionKind {
  const t = text.toLowerCase();
  if (/輸入|填入|填寫|\bfill\b|\benter\b|\btype\b/.test(t)) return 'fill';
  if (/點擊|點選|按一下|\bclick\b|\btap\b|\bpress(?:es|ed)? the .* button\b/.test(t)) return 'click';
  if (/前往|導向|開啟|在.*頁|到.*頁|\bgo to\b|\bnavigate\b|\bvisit\b|\bopen\b|on the .* page/.test(t)) return 'goto';
  if (/按下|\bpress\b/.test(t)) return 'press';
  if (/點/.test(text)) return 'click';
  return null;
}

type ParsedStep = { keywordType: string; text: string };

/**
 * 由 fill 步驟 text 判斷 target（欄位）與 value（輸入值）。
 * 語序中立規則：緊鄰「欄位 / field」關鍵字的引號為 target，另一組為 value。
 * 例：英文 `"x" into the "Email" field`、中文 `「Email」欄位輸入 "x"` 皆得 target=Email。
 */
function fillStepFrom(
  text: string,
  quoted: string[],
  index: number,
): { step: Step; warning?: string } {
  if (quoted.length < 2) {
    const value = quoted[0] ?? '';
    return {
      step: { action: 'fill', target: 'TODO: 欄位名稱', value, note: text },
      warning: `step ${index}: fill 無法判斷欄位 target，已填 TODO`,
    };
  }
  // 找出緊鄰「欄位/field」的那組引號為 target
  const fieldRe = /「([^」]*)」\s*欄位|"([^"]*)"\s+field|the\s+"([^"]*)"\s+field/i;
  const m = fieldRe.exec(text);
  const target = m ? (m[1] ?? m[2] ?? m[3]!) : quoted[0]!;
  const value = quoted.find((q) => q !== target) ?? quoted.at(-1)!;
  return { step: { action: 'fill', target, value, note: text } };
}

/** 用官方 parser 解析 feature，取第一個 scenario 的步驟（Background 前置併入）。 */
function parseScenarioSteps(featureText: string): { name: string; steps: ParsedStep[]; warnings: string[] } {
  const parser = new Parser(new AstBuilder(IdGenerator.incrementing()), new GherkinClassicTokenMatcher());
  let doc;
  try {
    doc = parser.parse(featureText);
  } catch (err) {
    throw new GherkinParseError(`Gherkin 解析失敗：${(err as Error).message}`);
  }
  const feature = doc.feature;
  if (!feature) throw new GherkinParseError('找不到 Feature 區塊');

  const warnings: string[] = [];
  const scenarios = feature.children.filter((c) => c.scenario).map((c) => c.scenario!);
  const background = feature.children.find((c) => c.background)?.background;
  if (scenarios.length === 0) throw new GherkinParseError('沒有可轉換的 Scenario');
  if (scenarios.length > 1) warnings.push(`偵測到 ${scenarios.length} 個 Scenario，MVP 僅轉換第一個`);

  const bgSteps = (background?.steps ?? []).map((s) => ({ keywordType: s.keywordType ?? '', text: s.text }));
  const scSteps = scenarios[0]!.steps.map((s) => ({ keywordType: s.keywordType ?? '', text: s.text }));
  const steps = [...bgSteps, ...scSteps];
  if (steps.length === 0) throw new GherkinParseError('Scenario 沒有步驟');

  return { name: feature.name || 'untitled', steps, warnings };
}

/** 將單一解析步驟轉為 flow step；回傳 step 與（若有）警告訊息。 */
function stepToFlow(parsed: ParsedStep, index: number): { step: Step; warning?: string } {
  const { keywordType, text } = parsed;
  // Then（Outcome）= 斷言 → annotate（語言中立）
  if (keywordType === 'Outcome') {
    return { step: { action: 'annotate', text: `預期：${text}` } };
  }

  const quoted = extractQuoted(text);
  const kind = classifyAction(text);

  if (kind === 'fill') {
    return fillStepFrom(text, quoted, index);
  }
  if (kind === 'click' || kind === 'press') {
    const target = quoted[0];
    if (kind === 'press') {
      return { step: { action: 'press', key: target ?? 'Enter', note: text } };
    }
    return target
      ? { step: { action: 'click', target, note: text } }
      : { step: { action: 'click', target: 'TODO: 目標元素', note: text }, warning: `step ${index}: click 無法判斷 target，已填 TODO` };
  }
  if (kind === 'goto') {
    const url = quoted[0] ?? `TODO: ${text}`;
    return { step: { action: 'goto', url, note: text }, warning: `step ${index}: goto 無 URL，已填 TODO` };
  }

  // 無法對應任何 action → 降級為 annotate（不丟失資訊）
  return { step: { action: 'annotate', text }, warning: `step ${index}: 無法對應 action，已降級為 annotate` };
}

/** 把 Gherkin feature 文字轉成 flow 草稿（含補齊提示）。 */
export function convertFeature(featureText: string, opts?: { name?: string }): ConvertResult {
  const { name, steps, warnings: parseWarnings } = parseScenarioSteps(featureText);
  const warnings = [...parseWarnings];
  const flowSteps: Step[] = [];

  steps.forEach((parsed, i) => {
    const { step, warning } = stepToFlow(parsed, i + 1);
    flowSteps.push(step);
    if (warning) warnings.push(warning);
  });

  return { flow: { name: opts?.name ?? name, steps: flowSteps }, warnings };
}
