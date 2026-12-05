import type { ClockStyle } from './settings';

/**
 * Photo → colour palette, for the "Auto" accent and clock colours.
 *
 * Pipeline (all pure, deterministic, ~2 ms on a 112 px thumbnail):
 *  1. Pixels → OKLab, a perceptually uniform space: distances match what the
 *     eye sees, so clustering groups colours the way a person would.
 *  2. k-means++ (k = 8, fixed seed) finds the photo's main colour families.
 *  3. Each family is scored for accent duty: vivid beats dull, and a small
 *     vivid feature (a red flower, a sunset band) beats a huge grey area, but
 *     specks under 1% are ignored as noise. Very dark or blown-out families
 *     score low.
 *  4. The winning hue is re-lit in OKLCh at a lightness that works on dark
 *     glass UI (yellows need more light than blues to look clean, not muddy),
 *     chroma clamped to a tasteful band, then gamut-mapped back to sRGB.
 *  5. Clock tints reuse that hue at low chroma per material, so the clock
 *     looks like it belongs to the photo instead of competing with it.
 *  Black-and-white photos get a near-neutral palette instead of a forced hue.
 */

export interface Palette {
  accent: string;
  clock: Record<ClockStyle, string>;
  /** Main colour families, most common first (for display). */
  swatches: string[];
}

type Lab = [number, number, number];

// ---------- colour space ----------

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function rgbToOklab(r8: number, g8: number, b8: number): Lab {
  const r = toLinear(r8 / 255);
  const g = toLinear(g8 / 255);
  const b = toLinear(b8 / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklabToLinear([L, a, b]: Lab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (rgb: number[]) => rgb.every((c) => c >= -1e-4 && c <= 1 + 1e-4);

/** OKLCh → #RRGGBB. Out-of-gamut colours keep L and hue and lose chroma (binary search). */
export function oklch(L: number, C: number, hDeg: number): string {
  const h = (hDeg * Math.PI) / 180;
  const at = (c: number): Lab => [L, c * Math.cos(h), c * Math.sin(h)];
  let rgb = oklabToLinear(at(C));
  if (!inGamut(rgb)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklabToLinear(at(mid)))) lo = mid;
      else hi = mid;
    }
    rgb = oklabToLinear(at(lo));
  }
  const hex = rgb.map((c) => Math.round(Math.min(1, Math.max(0, toGamma(Math.min(1, Math.max(0, c))))) * 255));
  return '#' + hex.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

const chroma = (c: Lab) => Math.hypot(c[1], c[2]);
const hue = (c: Lab) => ((Math.atan2(c[2], c[1]) * 180) / Math.PI + 360) % 360;
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- clustering ----------

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dist2 = (p: Lab, q: Lab) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

export interface Cluster {
  lab: Lab;
  /** Share of pixels, 0–1. */
  share: number;
}

export function kmeans(points: Lab[], k = 8, iterations = 12): Cluster[] {
  if (!points.length) return [];
  const rand = mulberry32(0x9e3779b9);
  // k-means++ seeding
  const centres: Lab[] = [points[Math.floor(rand() * points.length)]!];
  const d = new Float64Array(points.length).fill(Infinity);
  while (centres.length < Math.min(k, points.length)) {
    const last = centres[centres.length - 1]!;
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      d[i] = Math.min(d[i]!, dist2(points[i]!, last));
      sum += d[i]!;
    }
    if (sum === 0) break; // fewer distinct colours than k
    let r = rand() * sum;
    let pick = 0;
    for (; pick < points.length - 1; pick++) {
      r -= d[pick]!;
      if (r <= 0) break;
    }
    centres.push(points[pick]!);
  }

  const assign = new Int32Array(points.length);
  for (let it = 0; it < iterations; it++) {
    const acc = centres.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!;
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < centres.length; c++) {
        const dd = dist2(p, centres[c]!);
        if (dd < bestD) {
          bestD = dd;
          best = c;
        }
      }
      assign[i] = best;
      const a = acc[best]!;
      a[0]! += p[0];
      a[1]! += p[1];
      a[2]! += p[2];
      a[3]! += 1;
    }
    let moved = false;
    acc.forEach((a, c) => {
      if (!a[3]) return;
      const next: Lab = [a[0]! / a[3], a[1]! / a[3], a[2]! / a[3]];
      if (dist2(next, centres[c]!) > 1e-8) moved = true;
      centres[c] = next;
    });
    if (!moved) break;
  }

  const counts = new Array(centres.length).fill(0);
  for (let i = 0; i < points.length; i++) counts[assign[i]!]++;
  return centres
    .map((lab, i) => ({ lab, share: counts[i] / points.length }))
    .filter((c) => c.share > 0)
    .sort((a, b) => b.share - a.share);
}

// ---------- palette ----------

/** How well a colour family works as an accent. 0 = unusable. */
export function accentScore(c: Cluster): number {
  if (c.share < 0.01) return 0;
  const C = chroma(c.lab);
  const L = c.lab[0];
  const vivid = smoothstep(0.03, 0.13, C);
  const light = Math.exp(-(((L - 0.62) / 0.3) ** 2));
  return c.share ** 0.35 * vivid * C ** 0.7 * light;
}

/** Accent lightness by hue: yellow/lime need more light to stay clean, blues/violets less. */
const accentLightness = (h: number) => 0.64 + 0.15 * Math.max(0, Math.cos(((h - 100) * Math.PI) / 180)) ** 3;

export function paletteFromClusters(clusters: Cluster[]): Palette {
  const swatches = clusters.slice(0, 5).map((c) => oklch(c.lab[0], chroma(c.lab), hue(c.lab)));
  const scored = clusters.map((c) => ({ c, s: accentScore(c) })).sort((a, b) => b.s - a.s);
  const best = scored[0];

  // How colourful the photo is overall (pixel-weighted chroma), 0–1.
  const colourful = smoothstep(0.02, 0.1, clusters.reduce((sum, c) => sum + c.share * chroma(c.lab), 0));

  if (!best || best.s === 0) {
    // Black-and-white or near-neutral photo: a quiet, cool-leaning neutral.
    const dom = clusters[0];
    const h = dom && chroma(dom.lab) > 0.008 ? hue(dom.lab) : 250;
    return {
      accent: oklch(0.86, 0.02, h),
      clock: { liquid: oklch(0.97, 0.01, h), frost: oklch(0.96, 0.012, h), solid: oklch(0.96, 0.012, h) },
      swatches,
    };
  }

  const h = hue(best.c.lab);
  const C = chroma(best.c.lab);
  const accentC = Math.min(0.17, Math.max(0.1, C * 1.15));
  const tint = 0.02 + 0.035 * colourful; // clock tint strength follows the photo's mood
  return {
    accent: oklch(accentLightness(h), accentC, h),
    clock: {
      liquid: oklch(0.95, tint, h),
      frost: oklch(0.94, tint * 1.2, h),
      solid: oklch(0.93, tint * 1.5, h),
    },
    swatches,
  };
}

/** RGBA pixel buffer (e.g. ImageData.data) → palette. */
export function extractPalette(rgba: ArrayLike<number>): Palette {
  const points: Lab[] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3]! < 128) continue;
    points.push(rgbToOklab(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!));
  }
  return paletteFromClusters(kmeans(points));
}
