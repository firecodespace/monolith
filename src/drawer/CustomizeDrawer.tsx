import { useEffect, useRef, useState } from 'preact/hooks';
import { GlassText } from '../clock/GlassText';
import { clockPaint } from '../clock/paint';
import {
  ACCENT_PRESETS,
  CLOCK_PALETTES,
  SURFACE_DEFAULT_BLUR,
  TOPIC_GROUPS,
  clockColor,
  resetSettings,
  settings,
  updateSettings,
  type ClockStyle,
  type LayoutPreset,
  type PhotoRefresh,
  type PhotoSource,
  type SurfaceKind,
  type WidgetId,
} from '../lib/settings';
import { coverRect } from '../lib/viewport';
import { currentPhoto, photoNatural } from '../photos/engine';
import { effectiveClockColor, photoPalette } from '../photos/autoColor';
import { CloseIcon } from '../ui/icons';
import { CalendarPanel } from './CalendarPanel';
import { PhotoSourceSetup } from './PhotoSetup';
import { ColorPicker, Field, Panel, Segmented, Slider, Toggle, useSize } from './controls';

const STYLE_NAMES: [ClockStyle, string][] = [['liquid', 'Liquid glass'], ['frost', 'Frosted'], ['solid', 'Solid']];
const SURFACES: [SurfaceKind, string][] = [['frost', 'Frost'], ['diffuse', 'Light diffuser'], ['solid', 'Solid'], ['clear', 'Clear']];
const SOURCES = [['bundled', 'Default'], ['unsplash', 'Unsplash'], ['pexels', 'Pexels'], ['uploads', 'My uploads']] as const satisfies readonly (readonly [PhotoSource, string])[];
const REFRESH = [['tab', 'Every tab'], ['hourly', 'Hourly'], ['daily', 'Daily']] as const satisfies readonly (readonly [PhotoRefresh, string])[];
const LAYOUTS: [LayoutPreset, string, string][] = [
  ['default', 'Default', 'Date, clock, week'],
  ['minimal', 'Minimal', 'Clock and week'],
  ['compact', 'Compact', 'Small clock, date rail'],
];
const WIDGETS: [WidgetId, string, string][] = [
  ['clock', 'Clock', 'Centre of the screen'],
  ['date', 'Date', 'Top left, Default layout'],
  ['calendar', 'Week strip', 'Bottom edge'],
];
const HOURS = [['24', '24-hour'], ['12', '12-hour']] as const;
const pct = (v: number) => `${v}%`;

export function CustomizeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const s = settings.value;
  const set = updateSettings;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const color = clockColor(s);
  const style = s.clock.style;
  const pal = photoPalette.value;

  return (
    <div class="drawer-root" data-open={open || undefined} inert={!open}>
      <div class="drawer-scrim" onClick={onClose} />
      <div class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div class="drawer-head">
          <h1 id="drawer-title">Customize</h1>
          <button ref={closeRef} type="button" class="icon-btn ghost" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div class="drawer-body">
          <Panel title="Clock">
            <div class="cards-3" role="radiogroup" aria-label="Clock style">
              {STYLE_NAMES.map(([id, label]) => (
                <button key={id} type="button" role="radio" class="card" aria-checked={style === id} onClick={() => set((x) => ({ ...x, clock: { ...x.clock, style: id } }))}>
                  <StylePreview style={id} color={effectiveClockColor(s, id)} />
                  <span class="card-label">{label}</span>
                </button>
              ))}
            </div>
            <Field label="Time format">
              <Segmented label="Time format" options={HOURS} current={s.clock.hour12 ? '12' : '24'} onPick={(v) => set((x) => ({ ...x, clock: { ...x.clock, hour12: v === '12' } }))} />
            </Field>
            <Slider id="clock-size" label="Size" value={s.clock.size} min={60} max={140} step={5} format={pct} onInput={(v) => set((x) => ({ ...x, clock: { ...x.clock, size: v } }))} />
          </Panel>

          <Panel title="Colour and effects" hint={`Tuned for ${STYLE_NAMES.find(([i]) => i === style)![1].toLowerCase()}: any colour you pick is adapted to the material.`}>
            <Field label="Colour">
              <ColorPicker
                label="Clock colour"
                presets={CLOCK_PALETTES[style]}
                value={color}
                auto={{ on: s.auto.clock, color: pal?.clock[style] ?? null, onPick: () => set((x) => ({ ...x, auto: { ...x.auto, clock: true } })) }}
                onPick={(hex) => set((x) => ({ ...x, auto: { ...x.auto, clock: false }, clock: { ...x.clock, colors: { ...x.clock.colors, [x.clock.style]: hex } } }))}
              />
            </Field>
            <Slider id="clock-opacity" label="Opacity" value={s.clock.opacity} min={20} max={100} step={5} format={pct} onInput={(v) => set((x) => ({ ...x, clock: { ...x.clock, opacity: v } }))} />
            <Slider id="clock-shadow" label="Shadow" value={s.clock.shadow} min={0} max={100} step={5} format={pct} onInput={(v) => set((x) => ({ ...x, clock: { ...x.clock, shadow: v } }))} />
            <Slider id="clock-glow" label="Glow" value={s.clock.glow} min={0} max={100} step={5} format={pct} onInput={(v) => set((x) => ({ ...x, clock: { ...x.clock, glow: v } }))} />
            <Toggle label="Backing plate" meta="A glass panel behind the clock, using the widget surface" on={s.clock.plate} onChange={(v) => set((x) => ({ ...x, clock: { ...x.clock, plate: v } }))} />
          </Panel>

          <Panel title="Layout">
            <div class="cards-3" role="radiogroup" aria-label="Layout">
              {LAYOUTS.map(([id, label, meta]) => (
                <button key={id} type="button" role="radio" class="card layout-card" aria-checked={s.layout === id} onClick={() => set((x) => ({ ...x, layout: id }))}>
                  <span class={`layout-thumb lt-${id}`} aria-hidden="true">
                    <span class="lt-date" />
                    <span class="lt-clock" />
                    <span class="lt-strip" />
                  </span>
                  <span class="card-label">{label}</span>
                  <span class="card-meta">{meta}</span>
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Background">
            <Segmented label="Photo source" options={SOURCES} current={s.photo.source} cols={4} onPick={(v) => set((x) => ({ ...x, photo: { ...x.photo, source: v } }))} />
            <PhotoSourceSetup source={s.photo.source} />
            {(s.photo.source === 'unsplash' || s.photo.source === 'pexels') && (
              <Field label="Topics">
                <div class="topic-groups">
                  {TOPIC_GROUPS.map((g) => (
                    <div key={g.name} class="topic-group" role="group" aria-label={`${g.name} topics`}>
                      <span class="topic-group-name">{g.name}</span>
                      <div class="chips">
                        {g.topics.map(({ id, label }) => {
                          const on = s.photo.topics.includes(id);
                          return (
                            <button
                              key={id}
                              type="button"
                              class="chip"
                              aria-pressed={on}
                              onClick={() => set((x) => ({ ...x, photo: { ...x.photo, topics: on ? x.photo.topics.filter((y) => y !== id) : [...x.photo.topics, id] } }))}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </Field>
            )}
            {s.photo.source !== 'bundled' && (
              <Field label="New photo">
                <Segmented label="New photo" options={REFRESH} current={s.photo.refresh} onPick={(v) => set((x) => ({ ...x, photo: { ...x.photo, refresh: v } }))} />
              </Field>
            )}
            <Slider id="dim" label="Dim photo" value={s.photo.dim} min={0} max={70} format={pct} onInput={(v) => set((x) => ({ ...x, photo: { ...x.photo, dim: v } }))} />
          </Panel>

          <Panel title="Widgets">
            <Field label="Surface">
              <div class="cards-4" role="radiogroup" aria-label="Widget surface">
                {SURFACES.map(([id, label]) => (
                  <button key={id} type="button" role="radio" class="card" aria-checked={s.surface.kind === id} onClick={() => set((x) => ({ ...x, surface: { kind: id, blur: SURFACE_DEFAULT_BLUR[id] } }))}>
                    <span class="surface-preview">
                      <span class={`surface-sample ss-${id}`} />
                    </span>
                    <span class="card-label">{label}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Slider
              id="blur"
              label="Blur"
              value={s.surface.blur}
              min={0}
              max={64}
              format={(v) => `${v}px`}
              disabled={s.surface.kind === 'solid'}
              onInput={(v) => set((x) => ({ ...x, surface: { ...x.surface, blur: v } }))}
            />
            <div class="toggles">
              {WIDGETS.map(([id, label, meta]) => (
                <Toggle key={id} label={label} meta={meta} on={s.widgets[id]} onChange={(v) => set((x) => ({ ...x, widgets: { ...x.widgets, [id]: v } }))} />
              ))}
            </div>
          </Panel>

          <CalendarPanel />

          <Panel title="Accent">
            <ColorPicker
              label="Accent colour"
              presets={ACCENT_PRESETS}
              value={s.accent}
              auto={{ on: s.auto.accent, color: pal?.accent ?? null, onPick: () => set((x) => ({ ...x, auto: { ...x.auto, accent: true } })) }}
              onPick={(hex) => set((x) => ({ ...x, accent: hex, auto: { ...x.auto, accent: false } }))}
            />
          </Panel>
        </div>

        <div class="drawer-foot">
          <ResetButton />
          <button type="button" class="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function ResetButton() {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      class="btn"
      onClick={() => {
        if (armed) {
          resetSettings();
          setArmed(false);
        } else setArmed(true);
      }}
    >
      {armed ? 'Click again to reset' : 'Reset to default'}
    </button>
  );
}

/** Live preview: the real renderer at thumbnail size over the current photo. */
function StylePreview({ style, color }: { style: ClockStyle; color: string }) {
  const [ref, size] = useSize<HTMLSpanElement>();
  const s = settings.value;
  const pn = photoNatural.value;
  const src = currentPhoto.value.src;
  const fontSize = Math.max(18, size.h * 0.56);
  const paint = clockPaint({ style, color, opacity: s.clock.opacity, shadow: s.clock.shadow, glow: s.clock.glow, dim: 0, scrim: 0.2, fontSize });
  const r = pn && pn.src === src ? coverRect(size.w, size.h, pn.w, pn.h, 0.5, 0.5) : null;
  return (
    <span ref={ref} class="style-preview" style={{ backgroundImage: `url("${src}")` }}>
      {size.w > 0 && (
        <GlassText text={s.clock.hour12 ? "6:49" : "18:49"} fontSize={fontSize} style={style} paint={paint} width={size.w} height={size.h} backdrop={r ? { url: src, ...r } : null} />
      )}
    </span>
  );
}
