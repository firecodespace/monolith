import type { Settings, SurfaceKind } from './settings';
import { inkOn, rgba } from './color';

/** Exact surface materials from Surfaces.dc.html. */
const SURFACES: Record<SurfaceKind, { bg: string; filter: (blur: number) => string; border: string }> = {
  frost: { bg: 'rgba(32,33,36,0.42)', filter: (b) => `blur(${b}px) saturate(140%)`, border: 'rgba(255,255,255,0.12)' },
  diffuse: { bg: 'rgba(255,255,255,0.10)', filter: (b) => `blur(${b}px) brightness(1.08)`, border: 'rgba(255,255,255,0.20)' },
  solid: { bg: 'rgba(32,33,36,0.92)', filter: () => 'none', border: 'rgba(255,255,255,0.08)' },
  clear: { bg: 'rgba(32,33,36,0.20)', filter: (b) => `blur(${b}px)`, border: 'rgba(255,255,255,0.14)' },
};

/** CSS custom properties applied on <html>; every surface/accent rule reads these. */
/** `accent` is the effective accent (may come from the photo palette). */
export function themeVars(s: Settings, accent = s.accent): Record<string, string> {
  const surf = SURFACES[s.surface.kind];
  return {
    '--accent': accent,
    '--accent-ink': inkOn(accent),
    '--accent-soft': rgba(accent, 0.18),
    '--surf-bg': surf.bg,
    '--surf-filter': surf.filter(s.surface.blur),
    '--surf-border': surf.border,
    '--photo-dim': String(s.photo.dim / 100),
  };
}
