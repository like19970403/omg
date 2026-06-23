import { describe, expect, it } from 'vitest';
import { renderHtml } from '../../src/pdf/markdown-to-html.js';

describe('renderHtml（markdown → HTML，純函式）', () => {
  const md = `# 手冊標題\n\n## 章節 1\n\n![Step 1](screenshots/ch01-step-01.png)\n\n- 項目一\n- 項目二\n`;
  const html = renderHtml(md, '手冊標題');

  it('含 UTF-8 與標題（中文不亂碼）', () => {
    expect(html).toContain('charset="utf-8"');
    expect(html).toContain('<title>手冊標題</title>');
    expect(html).toMatch(/<h1[^>]*>手冊標題<\/h1>/);
  });

  it('圖片與清單正確轉換', () => {
    expect(html).toContain('<img');
    expect(html).toContain('screenshots/ch01-step-01.png');
    expect(html).toContain('<li>項目一</li>');
  });

  it('含基本列印樣式（避免圖片被切斷）', () => {
    expect(html).toContain('<style>');
    expect(html).toMatch(/img\s*\{[^}]*max-width/);
  });
});
