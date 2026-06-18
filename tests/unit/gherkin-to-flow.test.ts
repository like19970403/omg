import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { convertFeature } from '../../src/gherkin/gherkin-to-flow.js';
import { GherkinParseError } from '../../src/errors.js';
import { parseFlow } from '../../src/flow/flow-parser.js';

const fixtureDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures');
const readFixture = (name: string) => readFileSync(path.join(fixtureDir, name), 'utf8');

describe('convertFeature — 步驟對應（規則式，不接 AI）', () => {
  it('P1 - 英文 feature 轉出 4 步草稿，Then→annotate', () => {
    const { flow } = convertFeature(readFixture('login-en.feature'));
    expect(flow.name).toBe('User Login');
    expect(flow.steps).toHaveLength(4);
    expect(flow.steps[0]).toMatchObject({ action: 'goto' });
    expect(flow.steps[1]).toMatchObject({ action: 'fill', target: 'Email', value: 'user@example.com' });
    expect(flow.steps[2]).toMatchObject({ action: 'click', target: 'LOG IN' });
    expect(flow.steps[3]).toMatchObject({ action: 'annotate' });
    expect((flow.steps[3] as { text: string }).text).toContain('dashboard');
  });

  it('P2 - 中文 feature 同結構（keywordType 語言中立 + 中文「」引號）', () => {
    const { flow } = convertFeature(readFixture('login-zh.feature'));
    expect(flow.name).toBe('使用者登入');
    expect(flow.steps).toHaveLength(4);
    expect(flow.steps[1]).toMatchObject({ action: 'fill', target: 'Email', value: 'user@example.com' });
    expect(flow.steps[2]).toMatchObject({ action: 'click', target: '登入' });
    expect(flow.steps[3]).toMatchObject({ action: 'annotate' });
  });

  it('每個動作步驟保留原文為 note', () => {
    const { flow } = convertFeature(readFixture('login-en.feature'));
    expect((flow.steps[2] as { note?: string }).note).toContain('click');
  });
});

describe('convertFeature — 邊界與警告', () => {
  it('B1 - goto 無 URL → url 填 TODO + 警告', () => {
    const { flow, warnings } = convertFeature(readFixture('login-en.feature'));
    const gotoStep = flow.steps[0] as { action: string; url: string };
    expect(gotoStep.url).toMatch(/^TODO:/);
    expect(warnings.some((w) => w.includes('1') && /TODO|url/i.test(w))).toBe(true);
  });

  it('B2 - 無法對應 action 的步驟 → 轉 annotate + 警告（不丟失）', () => {
    const feat = `Feature: F
  Scenario: S
    Given 我哼了一首歌
    When 我點擊「送出」按鈕`;
    const { flow, warnings } = convertFeature(feat);
    // 「我哼了一首歌」無動作關鍵字 → annotate
    expect(flow.steps[0]).toMatchObject({ action: 'annotate' });
    expect(warnings.some((w) => /annotate|無法對應|降級/.test(w))).toBe(true);
  });

  it('N1 - 語法錯誤 → GherkinParseError', () => {
    expect(() => convertFeature('This is not gherkin at all {{{')).toThrow(GherkinParseError);
  });

  it('多 Scenario → 取第一個 + 警告', () => {
    const feat = `Feature: F
  Scenario: First
    When 我點擊「A」按鈕
  Scenario: Second
    When 我點擊「B」按鈕`;
    const { flow, warnings } = convertFeature(feat);
    expect(flow.steps).toHaveLength(1);
    expect(flow.steps[0]).toMatchObject({ target: 'A' });
    expect(warnings.some((w) => /Scenario|第一/.test(w))).toBe(true);
  });
});

describe('convertFeature — 與 SPEC-001 schema 的契約', () => {
  it('草稿補齊 TODO 後可被 parseFlow 驗證通過', () => {
    const { flow } = convertFeature(readFixture('login-en.feature'));
    // 模擬人工補齊 goto 的 TODO url
    const filled = {
      ...flow,
      steps: flow.steps.map((s) =>
        s.action === 'goto' ? { ...s, url: 'https://app.example.com/login' } : s,
      ),
    };
    expect(() => parseFlow(JSON.stringify(filled))).not.toThrow();
  });
});
