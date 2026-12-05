import { describe, expect, it } from 'vitest';
import { contrast, inkOn, luminance, mix } from './color';

describe('color', () => {
  it('computes WCAG luminance and contrast', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1);
    expect(luminance('#000000')).toBeCloseTo(0);
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21);
  });
  it('picks readable ink for any accent', () => {
    expect(inkOn('#1D6FFF')).toBe('#FFFFFF');
    expect(inkOn('#E6F1FF')).toBe('#202124');
    expect(inkOn('#FFC542')).toBe('#202124');
  });
  it('mixes colours', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });
});
