import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  ACCENTS,
  CLOCK_COLORS,
  SURFACE_DEFAULT_BLUR,
  TOPICS,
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
import { CheckIcon, CloseIcon } from '../ui/icons';

type Tab = 'all' | 'clock' | 'photo' | 'style' | 'widgets';
const TABS: [Tab, string][] = [['all', 'All'], ['clock', 'Clock'], ['photo', 'Photo'], ['style', 'Style'], ['widgets', 'Widgets']];

const COLOR_NAMES: Record<string, string> = { '#FFFFFF': 'White', '#E6F1FF': 'Sky blue', '#1D6FFF': 'Electric blue', '#202124': 'Charcoal' };

const CLOCK_STYLES: [ClockStyle, string][] = [['liquid', 'Liquid glass'], ['frost', 'Frosty'], ['solid', 'Solid']];
const SURFACES: [SurfaceKind, string, string][] = [
  ['frost', 'Frost', 'BLUR 24'],
  ['diffuse', 'Light diffuser', 'BLUR 48'],
  ['solid', 'Solid', 'NO BLUR'],
  ['clear', 'Clear', 'BLUR 6'],
];
const SOURCES: [PhotoSource, string][] = [['unsplash', 'Unsplash'], ['pexels', 'Pexels'], ['mine', 'My uploads']];
const REFRESH: [PhotoRefresh, string][] = [['tab', 'Every tab'], ['hourly', 'Hourly'], ['daily', 'Daily']];
const LAYOUTS: [LayoutPreset, string][] = [['center', 'Centred'], ['columns', 'Side columns'], ['minimal', 'Minimal']];
const WIDGETS: [WidgetId, string, string][] = [
  ['clock', 'Clock & date', 'Centre · 24-hour'],
  ['timer', 'Focus tab', 'Top left · 25 / 5 / 15 min'],
  ['calendar', 'Calendar strip', 'Bottom · sample events until Google Calendar is connected'],
];
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export function CustomizeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('all');
  const closeRef = useRef<HTMLButtonElement>(null);
  const s = settings.value;
  const show = (t: Tab) => tab === 'all' || tab === t;

  // Focus in on open, Escape to close; focus returns to the opener via App.
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div class="drawer-root" data-open={open || undefined} inert={!open}>
      <div class="drawer-scrim" onClick={onClose} />
      <div class="drawer" aria-label="Customize" role="dialog" aria-modal="true">
        <div class="drawer-head">
          <div>
            <span class="eyebrow">SETTINGS</span>
            <h1>Customize</h1>
          </div>
          <button ref={closeRef} type="button" class="icon-btn" aria-label="Close menu" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div class="tabs" role="tablist" aria-label="Menu sections">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>

        <div class="drawer-body">
          {show('clock') && (
            <Section title="CLOCK · STYLE">
              <div class="grid-3" role="group" aria-label="Clock style">
                {CLOCK_STYLES.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    class="card"
                    aria-pressed={s.clock.style === id}
                    onClick={() => updateSettings((x) => ({ ...x, clock: { ...x.clock, style: id } }))}
                  >
                    <span class="card-preview clock-preview">
                      <span class={`clock-sample clock-sample-${id}`}>18:49</span>
                    </span>
                    <span class="card-label">{label}</span>
                  </button>
                ))}
              </div>
              <h2 class="eyebrow mt">CLOCK · COLOUR</h2>
              <Swatches
                label="Clock colour"
                values={CLOCK_COLORS}
                current={s.clock.color}
                onPick={(c) => updateSettings((x) => ({ ...x, clock: { ...x.clock, color: c } }))}
              />
              <Range
                id="clockop"
                label="Clock opacity"
                value={s.clock.opacity}
                min={20}
                max={100}
                step={5}
                unit="%"
                onInput={(v) => updateSettings((x) => ({ ...x, clock: { ...x.clock, opacity: v } }))}
              />
            </Section>
          )}

          {show('photo') && (
            <Section title="BACKGROUND · SOURCE">
              <Options
                label="Image source"
                options={SOURCES}
                current={s.photo.source}
                onPick={(v) => updateSettings((x) => ({ ...x, photo: { ...x.photo, source: v } }))}
              />
              <h2 class="eyebrow mt">TOPICS</h2>
              <div class="chips" role="group" aria-label="Photo topics">
                {TOPICS.map((t) => {
                  const on = s.photo.topics.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      class="opt chip"
                      aria-pressed={on}
                      onClick={() =>
                        updateSettings((x) => ({
                          ...x,
                          photo: { ...x.photo, topics: on ? x.photo.topics.filter((y) => y !== t) : [...x.photo.topics, t] },
                        }))
                      }
                    >
                      {on && <CheckIcon />}
                      {cap(t)}
                    </button>
                  );
                })}
              </div>
              <h2 class="eyebrow mt">NEW PHOTO</h2>
              <Options
                label="Refresh interval"
                options={REFRESH}
                current={s.photo.refresh}
                onPick={(v) => updateSettings((x) => ({ ...x, photo: { ...x.photo, refresh: v } }))}
              />
              <Range
                id="dim"
                label="Dim photo"
                value={s.photo.dim}
                min={0}
                max={70}
                unit="%"
                onInput={(v) => updateSettings((x) => ({ ...x, photo: { ...x.photo, dim: v } }))}
              />
            </Section>
          )}

          {show('style') && (
            <Section title="WIDGET SURFACE">
              <div class="grid-2" role="group" aria-label="Widget surface">
                {SURFACES.map(([id, label, spec]) => (
                  <button
                    key={id}
                    type="button"
                    class="card"
                    aria-pressed={s.surface.kind === id}
                    onClick={() => updateSettings((x) => ({ ...x, surface: { kind: id, blur: SURFACE_DEFAULT_BLUR[id] } }))}
                  >
                    <span class="card-preview surface-preview">
                      <span class={`surface-sample surface-sample-${id}`} />
                    </span>
                    <span class="card-label split">
                      <span>{label}</span>
                      <span class="spec">{spec}</span>
                    </span>
                  </button>
                ))}
              </div>
              <Range
                id="blur"
                label="Blur strength"
                value={s.surface.blur}
                min={0}
                max={64}
                unit=" PX"
                disabled={s.surface.kind === 'solid'}
                onInput={(v) => updateSettings((x) => ({ ...x, surface: { ...x.surface, blur: v } }))}
              />
            </Section>
          )}

          {show('style') && (
            <Section title="LAYOUT">
              <div class="grid-3" role="group" aria-label="Layout preset">
                {LAYOUTS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    class="card layout-card"
                    aria-pressed={s.layout === id}
                    onClick={() => updateSettings((x) => ({ ...x, layout: id }))}
                  >
                    <span class={`layout-thumb layout-thumb-${id}`}>
                      <span class="lt-clock" />
                      <span class="lt-date" />
                      {id === 'columns' && (
                        <>
                          <span class="lt-left" />
                          <span class="lt-right" />
                        </>
                      )}
                    </span>
                    <span class="card-label small">{label}</span>
                  </button>
                ))}
              </div>
            </Section>
          )}

          {show('widgets') && (
            <Section title="WIDGETS" tight>
              {WIDGETS.map(([id, label, meta]) => (
                <button
                  key={id}
                  type="button"
                  class="switch-row"
                  role="switch"
                  aria-checked={s.widgets[id]}
                  onClick={() => updateSettings((x) => ({ ...x, widgets: { ...x.widgets, [id]: !x.widgets[id] } }))}
                >
                  <span class="switch-text">
                    <span class="switch-label">{label}</span>
                    <span class="switch-meta">{meta}</span>
                  </span>
                  <span class="switch-track">
                    <span />
                  </span>
                </button>
              ))}
            </Section>
          )}

          {show('style') && (
            <Section title="ACCENT" last>
              <Swatches
                label="Accent colour"
                values={ACCENTS}
                current={s.accent}
                onPick={(c) => updateSettings((x) => ({ ...x, accent: c }))}
              />
            </Section>
          )}
        </div>

        <div class="drawer-foot">
          <button type="button" class="btn" onClick={resetSettings}>Reset to default</button>
          <button type="button" class="btn btn-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

function Section(p: { title: string; children: ComponentChildren; tight?: boolean; last?: boolean }) {
  return (
    <section class="section" data-tight={p.tight || undefined} data-last={p.last || undefined}>
      <h2 class="eyebrow">{p.title}</h2>
      {p.children}
    </section>
  );
}

function Options<T extends string>(p: { label: string; options: [T, string][]; current: T; onPick: (v: T) => void }) {
  return (
    <div class="grid-3" role="group" aria-label={p.label}>
      {p.options.map(([id, label]) => (
        <button key={id} type="button" class="opt" aria-pressed={p.current === id} onClick={() => p.onPick(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Swatches(p: { label: string; values: readonly string[]; current: string; onPick: (v: string) => void }) {
  return (
    <div class="swatches" role="group" aria-label={p.label}>
      {p.values.map((hex) => (
        <button
          key={hex}
          type="button"
          class="swatch"
          aria-pressed={p.current === hex}
          aria-label={COLOR_NAMES[hex] ?? hex}
          onClick={() => p.onPick(hex)}
        >
          <span style={{ background: hex }} />
        </button>
      ))}
    </div>
  );
}

function Range(p: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  disabled?: boolean;
  onInput: (v: number) => void;
}) {
  return (
    <div class="range" data-disabled={p.disabled || undefined}>
      <div class="range-head">
        <label for={p.id}>{p.label}</label>
        <span class="range-value">{p.value}{p.unit}</span>
      </div>
      <input
        id={p.id}
        type="range"
        min={p.min}
        max={p.max}
        step={p.step ?? 1}
        value={p.value}
        disabled={p.disabled}
        onInput={(e) => p.onInput(Number((e.target as HTMLInputElement).value))}
      />
    </div>
  );
}
