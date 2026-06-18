import { describe, expect, it } from 'vitest';
import { buildOverlaySvg } from '../../src/annotate/svg-overlay.js';

describe('buildOverlaySvg', () => {
  const box = { x: 100, y: 50, width: 200, height: 40 };

  it('SVG 畫布尺寸 = 截圖尺寸', () => {
    const svg = buildOverlaySvg({ width: 1280, height: 800, box });
    expect(svg).toContain('width="1280"');
    expect(svg).toContain('height="800"');
  });

  it('rect 以 strokeWidth/2 外擴（內縮算術）', () => {
    // 預設 strokeWidth = 4 → rect x = 100-2, y = 50-2, w = 200+4, h = 40+4
    const svg = buildOverlaySvg({ width: 1280, height: 800, box });
    expect(svg).toMatch(/<rect[^>]*x="98"/);
    expect(svg).toMatch(/<rect[^>]*y="48"/);
    expect(svg).toMatch(/<rect[^>]*width="204"/);
    expect(svg).toMatch(/<rect[^>]*height="44"/);
  });

  it('紅色描邊、無填色（底下 UI 須可見）', () => {
    const svg = buildOverlaySvg({ width: 1280, height: 800, box });
    expect(svg).toContain('stroke="#FF3B30"');
    expect(svg).toContain('fill="none"');
  });

  it('自訂 stroke 與 strokeWidth', () => {
    const svg = buildOverlaySvg({ width: 100, height: 100, box, stroke: '#00FF00', strokeWidth: 8 });
    expect(svg).toContain('stroke="#00FF00"');
    expect(svg).toContain('stroke-width="8"');
    expect(svg).toMatch(/<rect[^>]*x="96"/); // 100 - 8/2
  });
});
