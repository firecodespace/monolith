import { describe, expect, it } from 'vitest';
import { edt2d, lensShift } from './maps';
import { clockPaint } from './paint';

describe('lens profile', () => {
  it('is zero on the flat interior and maximal at the rim', () => {
    expect(lensShift(1)).toBe(0);
    expect(lensShift(0)).toBeCloseTo(1, 2);
  });
  it('increases monotonically toward the rim (no inner ring)', () => {
    let prev = -1;
    for (let t = 1; t >= 0; t -= 0.05) {
      const v = lensShift(t);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
});

describe('distance transform', () => {
  it('matches brute-force Euclidean distances', () => {
    const w = 9, h = 7, INF = 1e20;
    const grid = new Float64Array(w * h).fill(INF);
    grid[3 * w + 4] = 0; // single feature
    edt2d(grid, w, h);
    expect(grid[3 * w + 4]).toBe(0);
    expect(grid[0]).toBe(4 * 4 + 3 * 3);
    expect(grid[3 * w + 8]).toBe(16);
  });
});

describe('clockPaint', () => {
  const base = { opacity: 100, shadow: 40, glow: 0, dim: 0, fontSize: 196 } as const;
  it('keeps white liquid glass nearly clear and darkens dark glass', () => {
    const clear = clockPaint({ ...base, style: 'liquid', color: '#FFFFFF' });
    const smoke = clockPaint({ ...base, style: 'liquid', color: '#202124' });
    expect(clear.tintAlpha).toBeLessThan(0.1);
    expect(smoke.tintAlpha).toBeGreaterThan(0.3);
    expect(smoke.brightness).toBeLessThan(clear.brightness);
  });
  it('lifts frost tints toward pastel', () => {
    const p = clockPaint({ ...base, style: 'frost', color: '#1D6FFF' });
    expect(p.tint).not.toBe('#1D6FFF');
    expect(p.preBlur).toBeGreaterThan(5);
  });
  it('gives dark solid digits a light halo instead of a dark shadow', () => {
    expect(clockPaint({ ...base, style: 'solid', color: '#202124' }).shadow?.color).toBe('#FFFFFF');
    expect(clockPaint({ ...base, style: 'solid', color: '#FFFFFF' }).shadow?.color).not.toBe('#FFFFFF');
  });
  it('turns shadow and glow off at zero', () => {
    const p = clockPaint({ ...base, shadow: 0, style: 'solid', color: '#FFFFFF' });
    expect(p.shadow).toBeNull();
    expect(p.glow).toBeNull();
  });
});
