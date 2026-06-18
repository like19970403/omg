import sharp from 'sharp';
import { AnnotationError } from '../errors.js';
import type { BoundingBox } from '../types.js';
import { buildOverlaySvg } from './svg-overlay.js';

/**
 * 把紅框 SVG 合成到 PNG 截圖上（sharp 無原生繪圖，以 SVG composite 達成 — 見 ADR-001）。
 * Buffer 進、Buffer 出，無檔案 I/O。
 */
export async function annotate(
  png: Buffer,
  box: BoundingBox,
  dims: { width: number; height: number },
): Promise<Buffer> {
  const svg = buildOverlaySvg({ width: dims.width, height: dims.height, box });
  try {
    return await sharp(png)
      .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
      .png()
      .toBuffer();
  } catch (err) {
    throw new AnnotationError(`紅框合成失敗：${(err as Error).message}`);
  }
}
