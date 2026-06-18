import { readFile } from 'node:fs/promises';
import { FlowValidationError } from '../errors.js';
import { flowSchema, type Flow } from './flow-schema.js';

/** 把 zod issue 轉成「step N: 訊息」格式，使用者能直接定位出錯步驟。 */
function formatIssue(issue: { path: PropertyKey[]; message: string }): string {
  const [head, second] = issue.path;
  const where =
    head === 'steps' && typeof second === 'number'
      ? `step ${second + 1}`
      : issue.path.map(String).join('.') || 'flow';
  return `${where}: ${issue.message}`;
}

/** 純解析：JSON 文字 → 已驗證的 Flow。所有邊界驗證集中於此。 */
export function parseFlow(jsonText: string, sourcePath?: string): Flow {
  let data: unknown;
  try {
    data = JSON.parse(jsonText);
  } catch (err) {
    throw new FlowValidationError(
      `${sourcePath ?? 'flow'} 不是合法 JSON：${(err as Error).message}`,
    );
  }

  const result = flowSchema.safeParse(data);
  if (!result.success) {
    const lines = result.error.issues.map(formatIssue);
    throw new FlowValidationError(
      `flow 驗證失敗${sourcePath ? `（${sourcePath}）` : ''}：\n  - ${lines.join('\n  - ')}`,
    );
  }
  return result.data;
}

/** 讀檔 + 解析。檔案不存在 / 不可讀也歸類為 FlowValidationError（附路徑）。 */
export async function loadFlow(path: string): Promise<Flow> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (err) {
    throw new FlowValidationError(`無法讀取 flow 檔 ${path}：${(err as Error).message}`);
  }
  return parseFlow(text, path);
}
