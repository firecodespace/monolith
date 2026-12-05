import { effect, signal } from '@preact/signals';
import type { ClockStyle, Settings } from '../lib/settings';
import { extractPalette, type Palette } from '../lib/palette';
import { currentPhoto } from './engine';
import type { Photo } from './types';

/**
 * Palette of the current background photo, for "Auto" accent / clock colours.
 *
 * Palettes are cached per photo in localStorage (synchronous), so a new tab
 * paints the right colours on the first frame instead of flashing defaults.
 * A new photo is analysed once, off the critical path, from a small thumbnail.
 */
export const photoPalette = signal<Palette | null>(null);

const CACHE = 'monolith:palettes';
const MAX_CACHED = 40;
const SAMPLE = 112; // px on the long side: plenty for colour, ~2 ms to cluster

type Cache = Record<string, Palette>;
function readCache(): Cache {
  try {
    return JSON.parse(localStorage.getItem(CACHE) ?? '{}') as Cache;
  } catch {
    return {};
  }
}
function writeCache(id: string, p: Palette) {
  try {
    const c = readCache();
    delete c[id];
    c[id] = p;
    const keys = Object.keys(c);
    for (const k of keys.slice(0, Math.max(0, keys.length - MAX_CACHED))) delete c[k];
    localStorage.setItem(CACHE, JSON.stringify(c));
  } catch {
    /* quota / private mode: we just recompute next time */
  }
}

/** Ask Unsplash/Pexels CDNs for a tiny rendition instead of decoding a 4K photo. */
function thumbUrl(src: string): string {
  try {
    const u = new URL(src);
    if (/^https?:$/.test(u.protocol) && (u.hostname === 'images.unsplash.com' || u.hostname === 'images.pexels.com')) {
      u.searchParams.set('w', String(SAMPLE * 2));
      u.searchParams.delete('h');
      u.searchParams.delete('dpr');
      return u.toString();
    }
  } catch {
    /* relative / blob URL */
  }
  return src;
}

async function analyse(src: string): Promise<Palette> {
  const img = new Image();
  img.crossOrigin = 'anonymous'; // remote CDNs send CORS headers; without this the canvas is tainted
  img.decoding = 'async';
  img.src = thumbUrl(src);
  await img.decode();
  const k = SAMPLE / Math.max(img.naturalWidth, img.naturalHeight, 1);
  const w = Math.max(1, Math.round(img.naturalWidth * Math.min(1, k)));
  const h = Math.max(1, Math.round(img.naturalHeight * Math.min(1, k)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d context');
  ctx.drawImage(img, 0, 0, w, h);
  return extractPalette(ctx.getImageData(0, 0, w, h).data);
}

/** If the pixels can't be read, the provider's average colour still gives a usable hue. */
function fromAverage(photo: Photo): Palette | null {
  const m = photo.color && /^#?([0-9a-f]{6})$/i.exec(photo.color);
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return extractPalette([(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]);
}

const idle = (fn: () => void) =>
  'requestIdleCallback' in globalThis ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200);

let started = false;
export function initAutoColor() {
  if (started) return;
  started = true;
  let token = 0;
  effect(() => {
    const { photo, src } = currentPhoto.value;
    const mine = ++token;
    const cached = readCache()[photo.id];
    if (cached) {
      photoPalette.value = cached;
      return;
    }
    idle(() => {
      analyse(src)
        .catch((err) => {
          console.warn('[auto colour] could not sample photo, using its average colour', err);
          const p = fromAverage(photo);
          if (!p) throw err;
          return p;
        })
        .then((p) => {
          writeCache(photo.id, p);
          if (mine === token) photoPalette.value = p;
        })
        .catch(() => {
          /* keep the previous palette; manual colours still work */
        });
    });
  });
}

// Boot synchronously from the cache so the first frame is already right.
try {
  photoPalette.value = readCache()[currentPhoto.peek().photo.id] ?? null;
} catch {
  /* ignore */
}

/** The colours actually painted, after applying "Auto". */
export const effectiveAccent = (s: Settings) => (s.auto.accent && photoPalette.value ? photoPalette.value.accent : s.accent);
export const effectiveClockColor = (s: Settings, style: ClockStyle = s.clock.style) =>
  s.auto.clock && photoPalette.value ? photoPalette.value.clock[style] : s.clock.colors[style];
