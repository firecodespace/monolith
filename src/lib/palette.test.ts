import { describe, expect, it } from 'vitest';
import { contrast, hexToRgb } from './color';
import { extractPalette, oklch, rgbToOklab } from './palette';

/** Build an RGBA buffer from [r,g,b,count] runs. */
function image(...runs: [number, number, number, number][]) {
  const out: number[] = [];
  for (const [r, g, b, n] of runs) for (let i = 0; i < n; i++) out.push(r, g, b, 255);
  return out;
}

const hueOf = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  const [, a, bb] = rgbToOklab(r, g, b);
  return ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360;
};
const hueDist = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe('palette', () => {
  it('round-trips sRGB through OKLab/OKLCh', () => {
    const [L, a, b] = rgbToOklab(29, 111, 255);
    const h = (Math.atan2(b, a) * 180) / Math.PI;
    expect(oklch(L, Math.hypot(a, b), h)).toBe('#1D6FFF');
  });

  it('picks a small vivid feature over a large dull area', () => {
    // 85% grey-green hillside, 10% sky, 5% red flower
    const p = extractPalette(image([96, 104, 92, 850], [120, 160, 220, 100], [220, 30, 40, 50]));
    expect(hueDist(hueOf(p.accent), hueOf('#DC1E28'))).toBeLessThan(20);
  });

  it('ignores specks under 1%', () => {
    const p = extractPalette(image([40, 110, 200, 600], [30, 40, 60, 395], [255, 0, 255, 5]));
    expect(hueDist(hueOf(p.accent), hueOf('#286EC8'))).toBeLessThan(20);
  });

  it('gives black-and-white photos a near-neutral palette', () => {
    const p = extractPalette(image([20, 20, 20, 400], [128, 128, 128, 300], [230, 230, 230, 300]));
    const [r, g, b] = hexToRgb(p.accent);
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(24);
  });

  it('accents stay readable on dark glass and clock tints stay light', () => {
    const photos = [
      image([250, 200, 40, 500], [30, 30, 30, 500]), // yellow
      image([20, 60, 200, 700], [10, 10, 10, 300]), // deep blue
      image([30, 140, 60, 900], [200, 190, 170, 100]), // forest
      image([255, 120, 160, 400], [250, 240, 245, 600]), // pastel pink
    ];
    for (const px of photos) {
      const p = extractPalette(px);
      expect(contrast(p.accent, '#202124')).toBeGreaterThan(3);
      for (const c of Object.values(p.clock)) expect(contrast(c, '#000000')).toBeGreaterThan(14);
    }
  });

  it('is deterministic', () => {
    const px = image([12, 80, 160, 300], [200, 120, 40, 200], [240, 240, 230, 500]);
    expect(extractPalette(px)).toEqual(extractPalette(px));
  });
});
