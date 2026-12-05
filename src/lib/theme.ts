import type { Settings, SurfaceKind } from './settings';

/** Exact surface materials from Surfaces.dc.html / Main renderVals(). */
const SURFACES: Record<SurfaceKind, { bg: string; filter: (blur: number) => string; border: string }> = {
  frost: { bg: 'rgba(32,33,36,0.42)', filter: (b) => `blur(${b}px) saturate(140%)`, border: 'rgba(255,255,255,0.12)' },
  diffuse: { bg: 'rgba(255,255,255,0.10)', filter: (b) => `blur(${b}px) brightness(1.08)`, border: 'rgba(255,255,255,0.20)' },
  solid: { bg: 'rgba(32,33,36,0.92)', filter: () => 'none', border: 'rgba(255,255,255,0.08)' },
  clear: { bg: 'rgba(32,33,36,0.20)', filter: (b) => `blur(${b}px)`, border: 'rgba(255,255,255,0.14)' },
};

/** Text colour on an accent fill: white on Electric Blue, Charcoal on the light accents. */
export const accentInk = (accent: string) => (accent.toUpperCase() === '#1D6FFF' ? '#FFFFFF' : '#202124');

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};
const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(2)})`;
};

/** CSS custom properties applied on <html>; every surface/accent rule reads from these. */
export function themeVars(s: Settings): Record<string, string> {
  const surf = SURFACES[s.surface.kind];
  const op = s.clock.opacity / 100;
  const c = s.clock.color;
  return {
    '--accent': s.accent,
    '--accent-ink': accentInk(s.accent),
    '--accent-soft': rgba(s.accent, 0.18),
    '--surf-bg': surf.bg,
    '--surf-filter': surf.filter(s.surface.blur),
    '--surf-border': surf.border,
    '--photo-dim': String(s.photo.dim / 100),
    '--date-color': rgba(c, Math.max(0.7, op)),
    '--rule-color': rgba(c, Math.max(0.35, op * 0.5)),
  };
}

export interface ClockLook {
  weight: number;
  frostLayer: string | null; // colour of the blurred duplicate, frost style only
  style: Record<string, string>;
}

/** Port of the clock styles in Main.dc.html renderVals(). */
export function clockLook(s: Settings): ClockLook {
  const op = s.clock.opacity / 100;
  const c = s.clock.color;
  const solidText = (color: string) => ({
    color,
    backgroundImage: 'none',
    WebkitTextFillColor: color,
  });
  switch (s.clock.style) {
    case 'solid':
      return { weight: 600, frostLayer: null, style: { ...solidText(rgba(c, op)), WebkitTextStroke: '0px transparent', filter: 'none' } };
    case 'frost':
      return {
        weight: 600,
        frostLayer: rgba(c, op * 0.7),
        style: { ...solidText(rgba(c, op * 0.55)), WebkitTextStroke: `1px rgba(255,255,255,${(0.45 * op).toFixed(2)})`, filter: 'none' },
      };
    case 'liquid':
    default:
      return {
        weight: 700,
        frostLayer: null,
        style: {
          color: 'transparent',
          backgroundImage: `linear-gradient(180deg, ${rgba(c, op)} 0%, ${rgba(c, op * 0.62)} 44%, ${rgba(c, op * 0.95)} 50%, ${rgba(c, op * 0.4)} 78%, ${rgba(c, op * 0.7)} 100%)`,
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          WebkitTextStroke: `1px rgba(255,255,255,${(0.5 * op).toFixed(2)})`,
          filter: 'drop-shadow(0 6px 20px rgba(0,0,0,0.28))',
        },
      };
  }
}
