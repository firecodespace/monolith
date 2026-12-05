/**
 * Optical maps for glass text.
 *
 * Liquid-glass libraries (liquid-glass-web, @tomagranate/liquid-glass, …) bend
 * the backdrop with an SVG feDisplacementMap driven by a convex-rim lens
 * profile, then add a baked specular rim. They model rounded rectangles; here
 * the same optics are applied to the *glyph shapes* of the clock:
 *
 *   1. Render the time into a canvas → coverage mask.
 *   2. Exact Euclidean distance transform (Felzenszwalb–Huttenlocher) of the
 *      inside of the glyphs → distance-to-edge d, and its gradient → outward
 *      surface direction.
 *   3. Convex roundover height profile h(t) = √(1 − (1 − t)²), t = d / bevel.
 *      Its slope gives the surface tilt θ; refracting a straight-down view ray
 *      through n = 1.5 (Snell) gives the lateral shift. Monotonic from 0 on the
 *      flat interior to max at the rim, so there is no inner ring artefact.
 *   4. Encode shift into R/G (0.5 = none), coverage into B → displacement map.
 *   5. Bake light: a primary specular arc where the rim faces the key light,
 *      a continuous silhouette hairline, a softer secondary catch on the far
 *      edge, a top sheen, and a soft inner shade → overlay map (RGBA).
 *
 * The maps only change when the text, size or style changes (once a minute),
 * so the per-frame cost is zero: the browser composites a static filter.
 */

export type MapStyle = 'liquid' | 'frost' | 'solid';

export interface GlassMaps {
  /** CSS px size of the map rectangle. */
  width: number;
  height: number;
  /** Displacement (R,G) + coverage (B). */
  dispUrl: string;
  /** Lighting overlay, or null for styles without one. */
  overlayUrl: string | null;
  /** Rough glyph box inside the map, CSS px (for plates/hit areas). */
  glyph: { x: number; y: number; w: number; h: number };
  release(): void;
}

export interface MapRequest {
  text: string;
  fontSize: number; // CSS px
  weight: number;
  family: string;
  style: MapStyle;
  dpr: number;
}

const INF = 1e20;

/** 1-D squared-distance transform (Felzenszwalb & Huttenlocher 2012). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
    while (s <= z[k]!) {
      k--;
      s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1]! < q) k++;
    const dq = q - v[k]!;
    d[q] = dq * dq + f[v[k]!]!;
  }
}

/** In-place 2-D squared EDT over a w×h grid (0 = feature, INF = elsewhere). */
export function edt2d(grid: Float64Array, w: number, h: number) {
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x]!;
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y]!;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x]!;
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = d[x]!;
  }
}

/** Lateral shift of a view ray through a convex roundover at t ∈ [0,1], normalised to 0..1. */
const ETA = 1 / 1.5;
const MAX_SHIFT = (() => {
  const th = Math.PI / 2 - 1e-3;
  return Math.tan(th - Math.asin(Math.sin(th) * ETA));
})();
export function lensShift(t: number): number {
  if (t >= 1) return 0;
  const u = 1 - Math.max(0, t);
  const slope = u / Math.sqrt(Math.max(1e-6, 1 - u * u)); // dh/dt of √(1-(1-t)²)
  const theta = Math.atan(slope);
  const phi = Math.asin(Math.sin(theta) * ETA);
  return Math.tan(theta - phi) / MAX_SHIFT;
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

type Canvas = OffscreenCanvas | HTMLCanvasElement;
function makeCanvas(w: number, h: number): Canvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
async function toUrl(c: Canvas): Promise<string> {
  const blob =
    'convertToBlob' in c
      ? await c.convertToBlob({ type: 'image/png' })
      : await new Promise<Blob>((res, rej) => (c as HTMLCanvasElement).toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/png'));
  return URL.createObjectURL(blob);
}

interface Lighting {
  primary: number;
  primaryBand: number; // × bevel
  hairline: number;
  hairlineBand: number; // CSS px
  secondary: number;
  secondaryBand: number; // × bevel
  sheen: number;
  shade: number;
  shadeBand: number; // × bevel
}
const LIGHTING: Record<Exclude<MapStyle, 'solid'>, Lighting> = {
  liquid: { primary: 0.95, primaryBand: 0.55, hairline: 0.5, hairlineBand: 1.3, secondary: 0.42, secondaryBand: 0.35, sheen: 0.1, shade: 0.24, shadeBand: 0.9 },
  frost: { primary: 0.38, primaryBand: 0.95, hairline: 0.72, hairlineBand: 1.5, secondary: 0.18, secondaryBand: 0.6, sheen: 0.05, shade: 0, shadeBand: 1 },
};

/** Build the maps. Throws if canvas/fonts are unavailable; callers fall back to CSS text. */
export async function buildGlassMaps(req: MapRequest): Promise<GlassMaps> {
  const { text, fontSize: F, weight, family, style } = req;
  const s = Math.min(2, Math.max(1, req.dpr)); // map pixel ratio
  const font = `${weight} ${F * s}px ${family}`;
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.load(`${weight} ${F}px ${family}`, text);
  }

  // --- layout: manual tabular figures (canvas can't enable `tnum`) ---------
  const probe = makeCanvas(8, 8).getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!probe) throw new Error('2D canvas unavailable');
  probe.font = font;
  let digitAdv = 0;
  for (const ch of '0123456789') digitAdv = Math.max(digitAdv, probe.measureText(ch).width);
  const track = -0.02 * F * s;
  const advances = [...text].map((ch) => (/\d/.test(ch) ? digitAdv : probe.measureText(ch).width) + track);
  const textW = advances.reduce((a, b) => a + b, 0) - track;
  const m = probe.measureText('0123456789');
  const ascent = m.actualBoundingBoxAscent;
  const descent = Math.max(0, m.actualBoundingBoxDescent);

  const pad = Math.ceil(0.24 * F * s); // room for refraction sampling, shadow and glow
  const W = Math.ceil(textW + pad * 2);
  const H = Math.ceil(ascent + descent + pad * 2);
  const baseline = pad + ascent;

  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null;
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.font = font;
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  let x = pad;
  [...text].forEach((ch, i) => {
    const adv = advances[i]!;
    ctx.fillText(ch, x + (adv - track) / 2, baseline);
    x += adv;
  });
  const src = ctx.getImageData(0, 0, W, H);
  const cov = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) cov[i] = src.data[i * 4 + 3]! / 255;

  // --- distance to the glyph edge (inside) ---------------------------------
  const grid = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) grid[i] = cov[i]! >= 0.5 ? INF : 0;
  edt2d(grid, W, H);
  const dist = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) dist[i] = cov[i]! > 0 ? Math.max(0, Math.sqrt(grid[i]!) - 0.5 + (cov[i]! - 0.5)) : 0;

  // Rim width. Narrower than half the stem, so each stroke keeps a flat, clear
  // window in the middle and the lensing lives at the edges, as with real glass.
  const bevel = (style === 'liquid' ? 0.046 : 0.058) * F * s;
  const light2 = (() => {
    const lx = -0.35, ly = -1;
    const l = Math.hypot(lx, ly);
    return [lx / l, ly / l] as const;
  })();
  const disp = ctx.createImageData(W, H);
  const lit = LIGHTING[style as 'liquid'] as Lighting | undefined;
  const over = lit ? ctx.createImageData(W, H) : null;
  const top = pad;
  const glyphH = ascent + descent;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const o = i * 4;
      const c = cov[i]!;
      if (c <= 0) {
        disp.data[o] = 128;
        disp.data[o + 1] = 128;
        disp.data[o + 2] = 0;
        disp.data[o + 3] = 255;
        continue;
      }
      // gradient of distance → inward direction; outward = −grad
      const dl = x > 0 ? dist[i - 1]! : 0;
      const dr = x < W - 1 ? dist[i + 1]! : 0;
      const du = y > 0 ? dist[i - W]! : 0;
      const dd = y < H - 1 ? dist[i + W]! : 0;
      let gx = -(dr - dl);
      let gy = -(dd - du);
      const gl = Math.hypot(gx, gy);
      if (gl > 1e-6) {
        gx /= gl;
        gy /= gl;
      } else {
        gx = 0;
        gy = 0;
      }
      const d = dist[i]!;
      const t = clamp01(d / bevel);
      const shift = lensShift(t);
      // sample from outside the glyph at the rim: shift points outward
      disp.data[o] = Math.round(clamp01(0.5 + 0.5 * gx * shift) * 255);
      disp.data[o + 1] = Math.round(clamp01(0.5 + 0.5 * gy * shift) * 255);
      disp.data[o + 2] = Math.round(c * 255);
      disp.data[o + 3] = 255;

      if (over && lit) {
        const facing = gx * light2[0] + gy * light2[1];
        const band = (w: number) => clamp01(1 - d / Math.max(0.5, w));
        const primary = lit.primary * Math.max(0, facing) ** 1.3 * band(lit.primaryBand * bevel) ** 1.6;
        const hair = lit.hairline * band(lit.hairlineBand * s);
        const secondary = lit.secondary * Math.max(0, -facing) ** 1.5 * band(lit.secondaryBand * bevel) ** 1.4;
        const yn = (y - top) / glyphH;
        const sheen = lit.sheen * clamp01(1 - yn * 1.7);
        const L = clamp01(primary + hair + secondary + sheen) * c;
        const D = lit.shade * Math.max(0, -facing) * band(lit.shadeBand * bevel) ** 1.2 * c;
        const a = L + D * (1 - L);
        if (a > 0.002) {
          const white = (L / a) * 255;
          over.data[o] = white;
          over.data[o + 1] = white;
          over.data[o + 2] = white;
          over.data[o + 3] = Math.round(a * 255);
        }
      }
    }
  }

  ctx.putImageData(disp, 0, 0);
  const dispUrl = await toUrl(canvas);
  let overlayUrl: string | null = null;
  if (over) {
    ctx.clearRect(0, 0, W, H);
    ctx.putImageData(over, 0, 0);
    overlayUrl = await toUrl(canvas);
  }

  return {
    width: W / s,
    height: H / s,
    dispUrl,
    overlayUrl,
    glyph: { x: pad / s, y: pad / s, w: textW / s, h: glyphH / s },
    release() {
      URL.revokeObjectURL(dispUrl);
      if (overlayUrl) URL.revokeObjectURL(overlayUrl);
    },
  };
}
