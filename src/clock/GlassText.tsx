import { useEffect, useState } from 'preact/hooks';
import type { ClockStyle } from '../lib/settings';
import { buildGlassMaps, type GlassMaps, type MapRequest } from './maps';
import type { ClockPaint } from './paint';

export interface Backdrop {
  url: string;
  /** Where the photo sits, in this SVG's coordinate space (CSS px). */
  x: number;
  y: number;
  w: number;
  h: number;
}

// ---------------------------------------------------------------------------
// Ref-counted map cache: the drawer previews and the main clock share maps,
// and switching styles back and forth costs nothing.

interface Entry {
  promise: Promise<GlassMaps>;
  maps?: GlassMaps;
  refs: number;
  idleSince: number;
}
const cache = new Map<string, Entry>();
const MAX_IDLE = 8;
const FAMILY = '"Nunito Variable", Nunito, sans-serif';

function keyOf(r: MapRequest) {
  return `${r.text}|${r.fontSize.toFixed(1)}|${r.weight}|${r.style}|${r.dpr}`;
}
function acquire(r: MapRequest): Entry {
  const k = keyOf(r);
  let e = cache.get(k);
  if (!e) {
    const entry: Entry = { promise: buildGlassMaps(r), refs: 0, idleSince: 0 };
    entry.promise.then((m) => (entry.maps = m)).catch(() => cache.delete(k));
    cache.set(k, entry);
    e = entry;
  }
  e.refs++;
  return e;
}
function releaseEntry(r: MapRequest) {
  const k = keyOf(r);
  const e = cache.get(k);
  if (!e) return;
  e.refs = Math.max(0, e.refs - 1);
  if (e.refs === 0) e.idleSince = performance.now();
  const idle = [...cache.entries()].filter(([, v]) => v.refs === 0 && v.maps);
  if (idle.length > MAX_IDLE) {
    idle.sort((a, b) => a[1].idleSince - b[1].idleSince);
    for (const [key, v] of idle.slice(0, idle.length - MAX_IDLE)) {
      v.maps!.release();
      cache.delete(key);
    }
  }
}

function useGlassMaps(req: MapRequest | null): GlassMaps | null | 'error' {
  const [maps, setMaps] = useState<GlassMaps | null | 'error'>(null);
  const k = req ? keyOf(req) : '';
  useEffect(() => {
    if (!req) return;
    let live = true;
    const e = acquire(req);
    if (e.maps) setMaps(e.maps);
    e.promise.then(
      (m) => live && setMaps(m),
      (err) => {
        console.warn('[clock] glass maps failed, using plain text', err);
        if (live) setMaps('error');
      },
    );
    return () => {
      live = false;
      releaseEntry(req);
    };
    // keep showing the previous maps until the new ones resolve (no flicker at the minute)
  }, [k]);
  return maps;
}

let uid = 0;

export interface GlassTextProps {
  text: string;
  fontSize: number;
  style: ClockStyle;
  paint: ClockPaint;
  /** SVG box, CSS px. The text is centred in it. */
  width: number;
  height: number;
  backdrop: Backdrop | null;
  /** Called with the glyph box (SVG coords) once maps are ready. */
  onGlyphBox?: (box: { x: number; y: number; w: number; h: number }) => void;
}

export function GlassText(p: GlassTextProps) {
  const [id] = useState(() => `glass-${++uid}`);
  const dpr = Math.min(2, Math.max(1, Math.round((globalThis.devicePixelRatio || 1) * 2) / 2));
  const req: MapRequest | null =
    p.width > 0 && p.fontSize > 4
      ? { text: p.text, fontSize: Math.round(p.fontSize * 2) / 2, weight: p.paint.weight, family: FAMILY, style: p.style, dpr }
      : null;
  const maps = useGlassMaps(req);

  const box = maps && maps !== 'error' ? maps : null;
  const mx = box ? (p.width - box.width) / 2 : 0;
  const my = box ? (p.height - box.height) / 2 : 0;
  useEffect(() => {
    if (box && p.onGlyphBox) p.onGlyphBox({ x: mx + box.glyph.x, y: my + box.glyph.y, w: box.glyph.w, h: box.glyph.h });
  }, [box, mx, my]);

  if (!box) {
    // First paint before maps exist, or canvas/font failure: crisp plain text.
    return (
      <div
        class="glass-fallback"
        style={{
          fontSize: `${p.fontSize}px`,
          fontWeight: p.paint.weight,
          color: p.paint.fill ?? p.paint.tint,
          opacity: maps === 'error' ? p.paint.opacity : 0,
        }}
      >
        {p.text}
      </div>
    );
  }

  const { paint } = p;
  const mw = box.width;
  const mh = box.height;
  const img = { x: mx, y: my, width: mw, height: mh, preserveAspectRatio: 'none' } as const;
  const glassy = p.style !== 'solid';
  const R = paint.refraction;
  const ch = paint.chroma;

  return (
    <svg class="glass-svg" width={p.width} height={p.height} viewBox={`0 0 ${p.width} ${p.height}`} aria-hidden="true">
      <defs>
        <filter
          id={id}
          x={mx}
          y={my}
          width={mw}
          height={mh}
          filterUnits="userSpaceOnUse"
          primitiveUnits="userSpaceOnUse"
          color-interpolation-filters="sRGB"
        >
          <feImage href={box.dispUrl} {...img} result="map" />
          <feColorMatrix in="map" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 1 0 0" result="mask" />

          {glassy ? (
            <>
              {p.backdrop ? (
                <feImage
                  href={p.backdrop.url}
                  x={p.backdrop.x}
                  y={p.backdrop.y}
                  width={p.backdrop.w}
                  height={p.backdrop.h}
                  preserveAspectRatio="none"
                  result="bg"
                />
              ) : (
                <feFlood flood-color="#5A6472" result="bg" />
              )}
              <feGaussianBlur in="bg" stdDeviation={paint.preBlur} edgeMode="duplicate" result="bgb" />
              {ch > 0 ? (
                <>
                  <feDisplacementMap in="bgb" in2="map" scale={R * (1 - ch)} xChannelSelector="R" yChannelSelector="G" result="dR" />
                  <feDisplacementMap in="bgb" in2="map" scale={R} xChannelSelector="R" yChannelSelector="G" result="dG" />
                  <feDisplacementMap in="bgb" in2="map" scale={R * (1 + ch)} xChannelSelector="R" yChannelSelector="G" result="dB" />
                  <feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cR" />
                  <feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cG" />
                  <feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cB" />
                  <feComposite in="cR" in2="cG" operator="arithmetic" k1={0} k2={1} k3={1} k4={0} result="cRG" />
                  <feComposite in="cRG" in2="cB" operator="arithmetic" k1={0} k2={1} k3={1} k4={0} result="bent" />
                </>
              ) : (
                <feDisplacementMap in="bgb" in2="map" scale={R} xChannelSelector="R" yChannelSelector="G" result="bent" />
              )}
              <feColorMatrix in="bent" type="saturate" values={String(paint.saturate)} result="sat" />
              <feComponentTransfer in="sat" result="lit">
                <feFuncR type="linear" slope={paint.brightness} intercept={paint.lift} />
                <feFuncG type="linear" slope={paint.brightness} intercept={paint.lift} />
                <feFuncB type="linear" slope={paint.brightness} intercept={paint.lift} />
              </feComponentTransfer>
              <feFlood flood-color={paint.tint} flood-opacity={paint.tintAlpha} result="tint" />
              <feComposite in="tint" in2="lit" operator="over" result="glass" />
              <feComposite in="glass" in2="mask" operator="in" result="body" />
              {box.overlayUrl ? (
                <>
                  <feImage href={box.overlayUrl} {...img} result="ov0" />
                  <feComponentTransfer in="ov0" result="ov">
                    <feFuncA type="linear" slope={paint.overlayAlpha} />
                  </feComponentTransfer>
                  <feComposite in="ov" in2="body" operator="over" result="shaded" />
                </>
              ) : (
                <feMerge result="shaded">
                  <feMergeNode in="body" />
                </feMerge>
              )}
            </>
          ) : (
            <>
              <feFlood flood-color={paint.fill ?? '#FFFFFF'} result="paint" />
              <feComposite in="paint" in2="mask" operator="in" result="shaded" />
            </>
          )}

          <feComponentTransfer in="shaded" result="final">
            <feFuncA type="linear" slope={paint.opacity} />
          </feComponentTransfer>

          {paint.shadow && (
            <>
              <feGaussianBlur in="mask" stdDeviation={paint.shadow.blur} result="sb" />
              <feOffset in="sb" dy={paint.shadow.dy} result="so" />
              <feFlood flood-color={paint.shadow.color} flood-opacity={paint.shadow.alpha} result="sc" />
              <feComposite in="sc" in2="so" operator="in" result="s1" />
              <feComposite in="s1" in2="mask" operator="out" result="shadow" />
            </>
          )}
          {paint.glow && (
            <>
              <feGaussianBlur in="mask" stdDeviation={paint.glow.blur} result="gb" />
              <feFlood flood-color={paint.glow.color} flood-opacity={paint.glow.alpha} result="gc" />
              <feComposite in="gc" in2="gb" operator="in" result="g1" />
              <feComposite in="g1" in2="mask" operator="out" result="glow" />
            </>
          )}
          <feMerge>
            {paint.shadow && <feMergeNode in="shadow" />}
            {paint.glow && <feMergeNode in="glow" />}
            <feMergeNode in="final" />
          </feMerge>
        </filter>
      </defs>
      <rect x={mx} y={my} width={mw} height={mh} fill="#000" filter={`url(#${id})`} />
    </svg>
  );
}
