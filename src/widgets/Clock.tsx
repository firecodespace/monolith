import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { GlassText, type Backdrop } from '../clock/GlassText';
import { clockPaint } from '../clock/paint';
import { settings } from '../lib/settings';
import { effectiveClockColor } from '../photos/autoColor';
import { DAY_NAME, MONTH, formatTime, minuteNow } from '../lib/time';
import { coverRect, viewport } from '../lib/viewport';
import { currentPhoto, photoNatural } from '../photos/engine';

/** Responsive base size: 196px on the 1440×900 reference, shrinking with the window. */
export const clockBaseSize = (w: number, h: number) => Math.max(56, Math.min(196, w * 0.136, h * 0.24));

export function Clock({ compact }: { compact: boolean }) {
  const s = settings.value;
  const now = minuteNow.value;
  const vp = viewport.value;
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [glyph, setGlyph] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Track where the clock box sits in the viewport, so the glass refracts the
  // exact part of the photo that is behind it.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox((b) => (b.x === r.left && b.y === r.top && b.w === r.width && b.h === r.height ? b : { x: r.left, y: r.top, w: r.width, h: r.height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [vp.w, vp.h, compact]);

  const fontSize = clockBaseSize(vp.w, vp.h) * (s.clock.size / 100) * (compact ? 0.62 : 1);
  const paint = clockPaint({
    style: s.clock.style,
    color: effectiveClockColor(s),
    opacity: s.clock.opacity,
    shadow: s.clock.shadow,
    glow: s.clock.glow,
    dim: s.photo.dim,
    fontSize,
  });

  const pn = photoNatural.value;
  const src = currentPhoto.value.src;
  let backdrop: Backdrop | null = null;
  if (pn && pn.src === src) {
    const r = coverRect(vp.w, vp.h, pn.w, pn.h);
    backdrop = { url: src, x: r.x - box.x, y: r.y - box.y, w: r.w, h: r.h };
  }

  const text = formatTime(now, s.clock.hour12);
  const plate = s.clock.plate && glyph;
  const px = fontSize * 0.16;
  const py = fontSize * 0.1;

  return (
    <div
      ref={ref}
      class="clock"
      role="timer"
      aria-label={`${text}, ${DAY_NAME[now.getDay()]} ${now.getDate()} ${MONTH[now.getMonth()]}`}
    >
      {plate && (
        <div
          class="clock-plate surface"
          style={{
            left: `${glyph.x - px}px`,
            top: `${glyph.y - py}px`,
            width: `${glyph.w + px * 2}px`,
            height: `${glyph.h + py * 2}px`,
            borderRadius: `${Math.round(fontSize * 0.14)}px`,
          }}
        />
      )}
      {box.w > 0 && (
        <GlassText
          text={text}
          fontSize={fontSize}
          style={s.clock.style}
          paint={paint}
          width={box.w}
          height={box.h}
          backdrop={backdrop}
          onGlyphBox={setGlyph}
        />
      )}
    </div>
  );
}
