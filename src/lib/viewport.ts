import { signal } from '@preact/signals';

/** Viewport size, rAF-throttled. One listener for the whole page. */
export const viewport = signal({ w: globalThis.innerWidth || 1440, h: globalThis.innerHeight || 900 });

let raf = 0;
globalThis.addEventListener?.('resize', () => {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => (viewport.value = { w: innerWidth, h: innerHeight }));
});

/** object-fit: cover placement of an iw×ih image in a vw×vh box, with object-position px/py. */
export function coverRect(vw: number, vh: number, iw: number, ih: number, px = 0.5, py = 0.4) {
  if (!iw || !ih) return { x: 0, y: 0, w: vw, h: vh };
  const scale = Math.max(vw / iw, vh / ih);
  const w = iw * scale;
  const h = ih * scale;
  return { x: (vw - w) * px, y: (vh - h) * py, w, h };
}
