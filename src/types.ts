/** 元素在 viewport 中的像素邊界（來自 locator.boundingBox()）。 */
export type BoundingBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** 解析 target 後取得的元素中繼資料。 */
export type ElementMeta = {
  boundingBox: BoundingBox | null;
  text: string | null;
  tagName: string | null;
};

/** runner 對單一步驟的捕捉結果。 */
export type CapturedStep = {
  /** 1-based 步驟編號 */
  index: number;
  action: 'goto' | 'click' | 'fill' | 'press' | 'annotate' | 'upload';
  description: string;
  /** 已標註（或無框）的 PNG；annotate-only 步驟為 null */
  screenshot: Buffer | null;
  /** 實際畫上的紅框；無框時為 null */
  boundingBox: BoundingBox | null;
};

/** 一次完整執行的捕捉結果，交給 emitter / writer。 */
export type CapturedRun = {
  name: string;
  title: string;
  /** ISO 8601 */
  capturedAt: string;
  steps: CapturedStep[];
};
