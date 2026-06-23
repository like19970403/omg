import { marked } from 'marked';

/** 列印用的簡潔樣式：中文字型 fallback、圖片不被切斷、章節分頁。 */
const PRINT_CSS = `
  body { font-family: -apple-system, "PingFang TC", "Microsoft JhengHei", "Noto Sans CJK TC", sans-serif;
         line-height: 1.6; color: #1a1a1a; max-width: 900px; margin: 0 auto; padding: 24px; }
  h1 { font-size: 28px; border-bottom: 2px solid #333; padding-bottom: 8px; }
  h2 { font-size: 22px; margin-top: 28px; page-break-before: auto; }
  img { max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 4px; margin: 8px 0; }
  hr { border: none; border-top: 1px solid #ccc; margin: 24px 0; }
  a { color: #0b66c3; text-decoration: none; }
  li { margin: 4px 0; }
`;

/** 把 Markdown 轉成可列印的完整 HTML 文件（純函式）。 */
export function renderHtml(markdown: string, title: string): string {
  const body = marked.parse(markdown, { async: false }) as string;
  return `<!doctype html>
<html lang="zh-TW">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>${PRINT_CSS}</style>
</head>
<body>
${body}
</body>
</html>`;
}
