/** flow 檔讀取 / JSON 解析 / schema 驗證失敗。發生於啟動瀏覽器之前。 */
export class FlowValidationError extends Error {
  override readonly name = 'FlowValidationError';
}

/** 步驟執行失敗（target 解析不到/不唯一、動作 timeout）。附 1-based 步驟編號。 */
export class StepExecutionError extends Error {
  override readonly name = 'StepExecutionError';

  constructor(
    message: string,
    readonly stepIndex: number,
  ) {
    super(message);
  }
}

/** 截圖標註（sharp 合成）失敗。 */
export class AnnotationError extends Error {
  override readonly name = 'AnnotationError';
}

/** Gherkin .feature 解析失敗（語法錯誤、無可轉換內容）。 */
export class GherkinParseError extends Error {
  override readonly name = 'GherkinParseError';
}
