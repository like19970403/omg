import type { BoundingBox } from '../types.js';

export type OverlayOptions = {
  /** SVG 畫布尺寸 — 必須等於截圖像素尺寸，rect 座標才會對齊 */
  width: number;
  height: number;
  box: BoundingBox;
  stroke?: string;
  strokeWidth?: number;
};

/**
 * 產生與截圖同尺寸的 SVG，含一個描邊紅框（無填色，底下 UI 須可見）。
 * rect 以 strokeWidth/2 向外擴，讓描邊貼在元素邊界外緣。純函式。
 */
export function buildOverlaySvg(opts: OverlayOptions): string {
  const { width, height, box, stroke = '#FF3B30', strokeWidth = 4 } = opts;
  const half = strokeWidth / 2;

  return (
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect x="${box.x - half}" y="${box.y - half}"` +
    ` width="${box.width + strokeWidth}" height="${box.height + strokeWidth}"` +
    ` fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" rx="3"/>` +
    `</svg>`
  );
}
