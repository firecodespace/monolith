import type { ClockStyle } from '../lib/settings';
import { luminance, mix, saturation } from '../lib/color';

/**
 * Turns a user's colour into material parameters for each clock style.
 *
 * The point is that *any* colour should look intentional on *any* style:
 *  - Liquid glass: the colour becomes the glass tint. Near-white is crystal
 *    clear; saturated colours tint more; very dark colours become smoked glass
 *    (darker body, highlights stay white).
 *  - Frosty: the colour is lifted toward a pastel so the frost still reads as
 *    frost; dark colours give a smoky dark frost instead.
 *  - Solid: the colour is used as is; the shadow flips to a soft light halo
 *    when the colour is dark so the digits never sink into the photo.
 */
export interface ClockPaint {
  weight: number;
  /** Displacement scale, px (feDisplacementMap `scale`). 0 = no lensing. */
  refraction: number;
  /** Extra scale for the blue channel / less for red: chromatic aberration. */
  chroma: number;
  /** Backdrop blur before bending, px. */
  preBlur: number;
  saturate: number;
  brightness: number;
  lift: number;
  tint: string;
  tintAlpha: number;
  /** Flat fill for solid style. */
  fill: string | null;
  overlayAlpha: number;
  opacity: number;
  shadow: { color: string; alpha: number; blur: number; dy: number } | null;
  glow: { color: string; alpha: number; blur: number } | null;
}

export interface PaintInput {
  style: ClockStyle;
  color: string;
  opacity: number; // 0–100
  shadow: number; // 0–100
  glow: number; // 0–100
  dim: number; // 0–70
  fontSize: number;
  /** Darkening the page applies over the photo behind the clock (centre scrim). */
  scrim?: number;
}

export const CLOCK_WEIGHT: Record<ClockStyle, number> = { liquid: 800, frost: 700, solid: 600 };

export function clockPaint(p: PaintInput): ClockPaint {
  const F = p.fontSize;
  const L = luminance(p.color);
  const sat = saturation(p.color);
  const dark = L < 0.12;
  // The page darkens the photo behind the clock (centre scrim ≈ 38%, plus the
  // Dim slider). Glass must refract what is actually visible, or it glows.
  const seen = (1 - (p.scrim ?? 0.38)) * (1 - p.dim / 100);

  let paint: ClockPaint;
  if (p.style === 'liquid') {
    const clear = L > 0.8 && sat < 0.15;
    paint = {
      weight: CLOCK_WEIGHT.liquid,
      refraction: 0.42 * F,
      chroma: 0.08,
      preBlur: 0.3 + F * 0.003,
      saturate: 1.08,
      brightness: (dark ? 0.8 : 1.12) * seen,
      lift: dark ? 0 : 0.035,
      tint: p.color,
      tintAlpha: dark ? 0.42 : clear ? 0.05 : 0.12 + 0.18 * sat,
      fill: null,
      overlayAlpha: dark ? 0.85 : 1,
      opacity: p.opacity / 100,
      shadow: null,
      glow: null,
    };
  } else if (p.style === 'frost') {
    paint = {
      weight: CLOCK_WEIGHT.frost,
      refraction: 0.09 * F,
      chroma: 0,
      preBlur: 0.075 * F,
      saturate: 1.15,
      brightness: (dark ? 0.75 : 1.3) * seen,
      lift: dark ? 0 : 0.07,
      tint: dark ? p.color : mix(p.color, '#FFFFFF', 0.25),
      tintAlpha: dark ? 0.5 : 0.3,
      fill: null,
      overlayAlpha: 1,
      opacity: p.opacity / 100,
      shadow: null,
      glow: null,
    };
  } else {
    paint = {
      weight: CLOCK_WEIGHT.solid,
      refraction: 0,
      chroma: 0,
      preBlur: 0,
      saturate: 1,
      brightness: 1,
      lift: 0,
      tint: p.color,
      tintAlpha: 0,
      fill: p.color,
      overlayAlpha: 0,
      opacity: p.opacity / 100,
      shadow: null,
      glow: null,
    };
  }

  const sh = p.shadow / 100;
  if (sh > 0) {
    // dark solid digits get a light halo; everything else a soft dark drop shadow
    const halo = p.style === 'solid' && L < 0.25;
    paint.shadow = halo
      ? { color: '#FFFFFF', alpha: 0.32 * sh, blur: 0.05 * F, dy: 0 }
      : { color: '#05070B', alpha: (p.style === 'liquid' ? 0.42 : 0.5) * sh, blur: 0.035 * F + 0.05 * F * sh, dy: 0.018 * F };
  }
  const gl = p.glow / 100;
  if (gl > 0) {
    paint.glow = { color: dark ? mix(p.color, '#FFFFFF', 0.35) : mix(p.color, '#FFFFFF', 0.55), alpha: 0.7 * gl, blur: 0.06 * F + 0.1 * F * gl };
  }
  return paint;
}
