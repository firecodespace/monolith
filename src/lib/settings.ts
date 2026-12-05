import { signal } from '@preact/signals';
import { read, watch, write } from './storage';

export type ClockStyle = 'liquid' | 'frost' | 'solid';
export type SurfaceKind = 'frost' | 'diffuse' | 'solid' | 'clear';
export type PhotoSource = 'unsplash' | 'pexels' | 'mine';
export type PhotoRefresh = 'tab' | 'hourly' | 'daily';
export type LayoutPreset = 'center' | 'columns' | 'minimal';
export type Topic = 'mountains' | 'forests' | 'flora' | 'fauna' | 'lakes' | 'coastline';
export type WidgetId = 'clock' | 'timer' | 'calendar';

export const CLOCK_COLORS = ['#FFFFFF', '#E6F1FF', '#1D6FFF', '#202124'] as const;
export const ACCENTS = ['#1D6FFF', '#E6F1FF', '#FFFFFF'] as const;
export const TOPICS: readonly Topic[] = ['mountains', 'forests', 'flora', 'fauna', 'lakes', 'coastline'];

export interface Settings {
  /** Schema version, bumped when a migration is needed. */
  v: 1;
  accent: string;
  clock: { style: ClockStyle; color: string; opacity: number };
  photo: { source: PhotoSource; topics: Topic[]; refresh: PhotoRefresh; dim: number };
  surface: { kind: SurfaceKind; blur: number };
  layout: LayoutPreset;
  widgets: Record<WidgetId, boolean>;
}

/** Default blur (px) for each surface material, from Surfaces.dc.html. */
export const SURFACE_DEFAULT_BLUR: Record<SurfaceKind, number> = { frost: 24, diffuse: 48, solid: 0, clear: 6 };

export const DEFAULT_SETTINGS: Settings = {
  v: 1,
  accent: '#1D6FFF',
  clock: { style: 'liquid', color: '#FFFFFF', opacity: 90 },
  photo: { source: 'unsplash', topics: ['mountains', 'forests', 'lakes'], refresh: 'daily', dim: 20 },
  surface: { kind: 'frost', blur: 24 },
  layout: 'center',
  widgets: { clock: true, timer: true, calendar: true },
};

const oneOf = <T>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;
const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

/**
 * Accept anything (old schema, partial object, hand-edited storage, garbage)
 * and return a valid Settings. Storage is an untrusted boundary: never let a
 * bad value crash the New Tab page.
 */
export function normalize(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const clock = r.clock ?? {};
  const photo = r.photo ?? {};
  const surface = r.surface ?? {};
  const widgets = r.widgets ?? {};
  return {
    v: 1,
    accent: oneOf(r.accent, ACCENTS, d.accent),
    clock: {
      style: oneOf(clock.style, ['liquid', 'frost', 'solid'] as const, d.clock.style),
      color: oneOf(clock.color, CLOCK_COLORS, d.clock.color),
      opacity: num(clock.opacity, 20, 100, d.clock.opacity),
    },
    photo: {
      source: oneOf(photo.source, ['unsplash', 'pexels', 'mine'] as const, d.photo.source),
      topics: Array.isArray(photo.topics)
        ? TOPICS.filter((t) => photo.topics.includes(t))
        : [...d.photo.topics],
      refresh: oneOf(photo.refresh, ['tab', 'hourly', 'daily'] as const, d.photo.refresh),
      dim: num(photo.dim, 0, 70, d.photo.dim),
    },
    surface: {
      kind: oneOf(surface.kind, ['frost', 'diffuse', 'solid', 'clear'] as const, d.surface.kind),
      blur: num(surface.blur, 0, 64, d.surface.blur),
    },
    layout: oneOf(r.layout, ['center', 'columns', 'minimal'] as const, d.layout),
    widgets: {
      clock: bool(widgets.clock, d.widgets.clock),
      timer: bool(widgets.timer, d.widgets.timer),
      calendar: bool(widgets.calendar, d.widgets.calendar),
    },
  };
}

// ---------------------------------------------------------------------------
// Store
//
// chrome.storage is async, so on its own the first frame would render the
// defaults and then "flash" to the user's theme. We mirror the last known
// settings into localStorage (synchronous) and boot from that snapshot, then
// reconcile with chrome.storage.sync, which stays the source of truth.

const KEY = 'settings';
const SNAPSHOT_KEY = 'monolith:settings-snapshot';
const WRITE_DEBOUNCE_MS = 400; // storage.sync allows ~120 writes/min; sliders would blow through that.

function bootSnapshot(): Settings {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    return normalize(raw ? JSON.parse(raw) : undefined);
  } catch {
    return normalize(undefined);
  }
}

export const settings = signal<Settings>(bootSnapshot());

function snapshot(s: Settings) {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(s));
  } catch {
    /* private mode / quota: the snapshot is only an optimisation */
  }
}

let writeTimer: ReturnType<typeof setTimeout> | undefined;
function persist(s: Settings) {
  snapshot(s);
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => void write('sync', KEY, s), WRITE_DEBOUNCE_MS);
}

export function updateSettings(fn: (s: Settings) => Settings) {
  const next = normalize(fn(settings.value));
  settings.value = next;
  persist(next);
}

export function resetSettings() {
  updateSettings(() => structuredClone(DEFAULT_SETTINGS));
}

export async function initSettings() {
  const stored = await read<unknown>('sync', KEY);
  if (stored !== undefined) {
    const s = normalize(stored);
    settings.value = s;
    snapshot(s);
  }
  watch<unknown>('sync', KEY, (v) => {
    const s = normalize(v);
    settings.value = s;
    snapshot(s);
  });
}
