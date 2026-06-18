import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { annotate } from '../../src/annotate/annotator.js';

/** 產生純白 PNG 作為已知底圖。 */
async function whitePng(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .png()
    .toBuffer();
}

/** 讀取 (x,y) 的 RGB。 */
async function pixelAt(png: Buffer, x: number, y: number): Promise<[number, number, number]> {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const idx = (y * info.width + x) * info.channels;
  return [data[idx]!, data[idx + 1]!, data[idx + 2]!];
}

describe('annotate（sharp + SVG composite）', () => {
  const dims = { width: 200, height: 100 };
  const box = { x: 50, y: 20, width: 60, height: 40 };

  it('輸出尺寸與底圖相同、仍為 PNG', async () => {
    const out = await annotate(await whitePng(200, 100), box, dims);
    const meta = await sharp(out).metadata();
    expect(meta.width).toBe(200);
    expect(meta.height).toBe(100);
    expect(meta.format).toBe('png');
  });

  it('框緣像素轉紅、框內中心不變（幾何驗證）', async () => {
    const out = await annotate(await whitePng(200, 100), box, dims);
    // 框緣：stroke 中心在 rect 邊上（box 外擴 2px），取 box 左緣中點往外 2px
    const [r, g, b] = await pixelAt(out, box.x - 2, box.y + Math.floor(box.height / 2));
    expect(r).toBeGreaterThan(200);
    expect(g).toBeLessThan(120);
    expect(b).toBeLessThan(120);
    // 框內中心：必須保持白色（fill="none"）
    const [cr, cg, cb] = await pixelAt(out, box.x + 30, box.y + 20);
    expect([cr, cg, cb]).toEqual([255, 255, 255]);
    // 遠離框處：不受影響
    const [fr, fg, fb] = await pixelAt(out, 5, 5);
    expect([fr, fg, fb]).toEqual([255, 255, 255]);
  });
});
