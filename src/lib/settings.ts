import { signal } from '@preact/signals';
import { read, watch, write } from './storage';
import { isHex } from './color';

export type ClockStyle = 'liquid' | 'frost' | 'solid';
export type SurfaceKind = 'frost' | 'diffuse' | 'solid' | 'clear';
export type PhotoSource = 'bundled' | 'unsplash' | 'pexels' | 'uploads';
export type PhotoRefresh = 'tab' | 'hourly' | 'daily';
export type LayoutPreset = 'default' | 'minimal' | 'compact';
export type WidgetId = 'clock' | 'date' | 'calendar';

export const CLOCK_STYLES: readonly ClockStyle[] = ['liquid', 'frost', 'solid'];
/**
 * Photo topics, grouped for the drawer. The query is what Unsplash/Pexels are
 * searched for: tuned phrases give much better wallpapers than the bare label.
 * Ids are stored in settings: never rename one, only add.
 */
export const TOPIC_GROUPS = [
  {
    name: 'Nature',
    topics: [
      { id: 'landscapes', label: 'Landscapes', query: 'landscape' },
      { id: 'mountains', label: 'Mountains', query: 'mountains' },
      { id: 'forests', label: 'Forests', query: 'forest' },
      { id: 'deserts', label: 'Deserts', query: 'desert dunes' },
      { id: 'flora', label: 'Flowers', query: 'flowers' },
      { id: 'fauna', label: 'Wildlife', query: 'wildlife' },
      { id: 'autumn', label: 'Autumn', query: 'autumn foliage' },
      { id: 'winter', label: 'Winter', query: 'snowy landscape' },
    ],
  },
  {
    name: 'Water',
    topics: [
      { id: 'lakes', label: 'Lakes', query: 'lake' },
      { id: 'coastline', label: 'Coastline', query: 'coastline' },
      { id: 'beaches', label: 'Beaches', query: 'tropical beach' },
      { id: 'ocean', label: 'Ocean', query: 'ocean waves' },
      { id: 'waterfalls', label: 'Waterfalls', query: 'waterfall' },
      { id: 'underwater', label: 'Underwater', query: 'underwater' },
    ],
  },
  {
    name: 'Sky',
    topics: [
      { id: 'sunsets', label: 'Sunsets', query: 'sunset' },
      { id: 'night-sky', label: 'Night sky', query: 'milky way night sky' },
      { id: 'aurora', label: 'Aurora', query: 'aurora borealis' },
      { id: 'space', label: 'Space', query: 'nebula galaxy' },
      { id: 'clouds', label: 'Clouds', query: 'dramatic clouds' },
    ],
  },
  {
    name: 'Cities',
    topics: [
      { id: 'skylines', label: 'Skylines', query: 'city skyline' },
      { id: 'cities', label: 'Cities', query: 'cityscape' },
      { id: 'city-nights', label: 'City nights', query: 'city lights night' },
      { id: 'architecture', label: 'Architecture', query: 'modern architecture' },
      { id: 'streets', label: 'Streets', query: 'street photography' },
    ],
  },
  {
    name: 'Mood and style',
    topics: [
      { id: 'aerial', label: 'Aerial', query: 'aerial view' },
      { id: 'minimal', label: 'Minimal', query: 'minimalist landscape' },
      { id: 'fog', label: 'Fog and mist', query: 'foggy' },
      { id: 'abstract', label: 'Abstract', query: 'abstract texture' },
      { id: 'travel', label: 'Travel', query: 'travel destination' },
    ],
  },
] as const;

export type Topic = (typeof TOPIC_GROUPS)[number]['topics'][number]['id'];
export const TOPICS: readonly Topic[] = TOPIC_GROUPS.flatMap((g) => g.topics.map((t) => t.id));
const TOPIC_QUERY = new Map<string, string>(TOPIC_GROUPS.flatMap((g) => g.topics.map((t) => [t.id, t.query] as const)));
/** Search phrase for a topic id. */
export const topicQuery = (t: Topic) => TOPIC_QUERY.get(t) ?? t;

/**
 * Preset palettes per clock style. Each is tuned for its material: liquid
 * glass reads as tinted glass, frost wants pale pastel tints, solid wants
 * confident flat colours.
 */
export const CLOCK_PALETTES: Record<ClockStyle, { hex: string; name: string }[]> = {
  liquid: [
    { hex: '#FFFFFF', name: 'Clear' },
    { hex: '#D8E8FF', name: 'Ice' },
    { hex: '#A8E6FF', name: 'Aqua' },
    { hex: '#FFC9DD', name: 'Rose' },
    { hex: '#FFD89A', name: 'Amber' },
    { hex: '#2A2D33', name: 'Smoke' },
  ],
  frost: [
    { hex: '#FFFFFF', name: 'Snow' },
    { hex: '#E6F1FF', name: 'Mist' },
    { hex: '#E4DCFF', name: 'Lilac' },
    { hex: '#D3F5E6', name: 'Mint' },
    { hex: '#FFE1D2', name: 'Peach' },
    { hex: '#3A3D44', name: 'Graphite' },
  ],
  solid: [
    { hex: '#FFFFFF', name: 'White' },
    { hex: '#E6F1FF', name: 'Sky' },
    { hex: '#1D6FFF', name: 'Electric blue' },
    { hex: '#FF6B5B', name: 'Coral' },
    { hex: '#FFC542', name: 'Sun' },
    { hex: '#202124', name: 'Charcoal' },
  ],
};

export const ACCENT_PRESETS = [
  { hex: '#1D6FFF', name: 'Electric blue' },
  { hex: '#E6F1FF', name: 'Sky blue' },
  { hex: '#FFFFFF', name: 'White' },
  { hex: '#8B6CFF', name: 'Violet' },
  { hex: '#2BC48A', name: 'Jade' },
  { hex: '#FF7A59', name: 'Ember' },
];

export interface Settings {
  /** Schema version. v1 → v2 migration lives in normalize(). */
  v: 2;
  accent: string;
  /** Derive accent / clock colour from the current photo (see lib/palette.ts). */
  auto: { accent: boolean; clock: boolean };
  clock: {
    style: ClockStyle;
    /** Colour per style, so switching style restores what you picked for it. */
    colors: Record<ClockStyle, string>;
    opacity: number; // 20–100
    size: number; // 60–140 (% of the responsive base size)
    shadow: number; // 0–100
    glow: number; // 0–100
    plate: boolean; // glass plate behind the clock
    hour12: boolean; // 12-hour clock (no leading zero) vs 24-hour
  };
  photo: { source: PhotoSource; topics: Topic[]; refresh: PhotoRefresh; dim: number };
  surface: { kind: SurfaceKind; blur: number };
  layout: LayoutPreset;
  widgets: Record<WidgetId, boolean>;
}

export const SURFACE_DEFAULT_BLUR: Record<SurfaceKind, number> = { frost: 24, diffuse: 48, solid: 0, clear: 6 };

export const DEFAULT_SETTINGS: Settings = {
  v: 2,
  accent: '#1D6FFF',
  auto: { accent: false, clock: false },
  clock: {
    style: 'liquid',
    colors: { liquid: '#FFFFFF', frost: '#FFFFFF', solid: '#FFFFFF' },
    opacity: 100,
    size: 100,
    shadow: 40,
    glow: 0,
    plate: false,
    hour12: false,
  },
  photo: { source: 'bundled', topics: ['mountains', 'forests', 'lakes'], refresh: 'daily', dim: 20 },
  surface: { kind: 'frost', blur: 24 },
  layout: 'default',
  widgets: { clock: true, date: true, calendar: true },
};

export const clockColor = (s: Settings) => s.clock.colors[s.clock.style];

const oneOf = <T>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;
const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const hex = (v: unknown, fallback: string) => (isHex(v) ? v.toUpperCase() : fallback);

/**
 * Accept anything (older schema, partial object, hand-edited storage, garbage)
 * and return valid Settings. Storage is an untrusted boundary: a bad value must
 * never break the New Tab page.
 */
export function normalize(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const clock = r.clock ?? {};
  const photo = r.photo ?? {};
  const surface = r.surface ?? {};
  const widgets = r.widgets ?? {};
  const style = oneOf(clock.style, CLOCK_STYLES, d.clock.style);
  // v1 stored one `color`; carry it into the current style's slot.
  const legacyColor = isHex(clock.color) ? clock.color : undefined;
  const colors = clock.colors ?? {};
  const legacyLayout: Record<string, LayoutPreset> = { center: 'default', columns: 'default' };

  return {
    v: 2,
    accent: hex(r.accent, d.accent),
    auto: { accent: bool(r.auto?.accent, d.auto.accent), clock: bool(r.auto?.clock, d.auto.clock) },
    clock: {
      style,
      colors: {
        liquid: hex(colors.liquid ?? (style === 'liquid' ? legacyColor : undefined), d.clock.colors.liquid),
        frost: hex(colors.frost ?? (style === 'frost' ? legacyColor : undefined), d.clock.colors.frost),
        solid: hex(colors.solid ?? (style === 'solid' ? legacyColor : undefined), d.clock.colors.solid),
      },
      opacity: num(clock.opacity, 20, 100, d.clock.opacity),
      size: num(clock.size, 60, 140, d.clock.size),
      shadow: num(clock.shadow, 0, 100, d.clock.shadow),
      glow: num(clock.glow, 0, 100, d.clock.glow),
      plate: bool(clock.plate, d.clock.plate),
      hour12: bool(clock.hour12, d.clock.hour12),
    },
    photo: {
      source: oneOf(photo.source === 'mine' ? 'uploads' : photo.source, ['bundled', 'unsplash', 'pexels', 'uploads'] as const, d.photo.source),
      topics: Array.isArray(photo.topics) ? TOPICS.filter((t) => photo.topics.includes(t)) : [...d.photo.topics],
      refresh: oneOf(photo.refresh, ['tab', 'hourly', 'daily'] as const, d.photo.refresh),
      dim: num(photo.dim, 0, 70, d.photo.dim),
    },
    surface: {
      kind: oneOf(surface.kind, ['frost', 'diffuse', 'solid', 'clear'] as const, d.surface.kind),
      blur: num(surface.blur, 0, 64, d.surface.blur),
    },
    layout: oneOf(legacyLayout[r.layout] ?? r.layout, ['default', 'minimal', 'compact'] as const, d.layout),
    widgets: {
      clock: bool(widgets.clock, d.widgets.clock),
      date: bool(widgets.date, d.widgets.date),
      calendar: bool(widgets.calendar, d.widgets.calendar),
    },
  };
}

// ---------------------------------------------------------------------------
// Store
//
// chrome.storage is async, so on its own the first frame would paint defaults
// and then "flash" to the user's theme. The last known settings are mirrored
// into localStorage (synchronous) and the page boots from that snapshot, then
// reconciles with chrome.storage.sync, which stays the source of truth.

const KEY = 'settings';
const SNAPSHOT_KEY = 'monolith:settings-snapshot';
const WRITE_DEBOUNCE_MS = 400; // storage.sync allows ~120 writes/min; sliders would exceed it.

function bootSnapshot(): Settings {
  try {
    const raw = globalThis.localStorage?.getItem(SNAPSHOT_KEY);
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
  writeTimer = setTimeout(() => {
    write('sync', KEY, s).catch((err) => console.warn('[settings] sync write failed', err));
  }, WRITE_DEBOUNCE_MS);
}

let touched = false; // a change made before storage finished loading wins over the stored copy

export function updateSettings(fn: (s: Settings) => Settings) {
  touched = true;
  const next = normalize(fn(settings.value));
  settings.value = next;
  persist(next);
}

export function resetSettings() {
  updateSettings(() => structuredClone(DEFAULT_SETTINGS));
}

export async function initSettings() {
  try {
    const stored = await read<unknown>('sync', KEY);
    if (stored !== undefined && !touched) {
      const s = normalize(stored);
      settings.value = s;
      snapshot(s);
    }
  } catch (err) {
    console.warn('[settings] read failed, using snapshot', err);
  }
  watch<unknown>('sync', KEY, (v) => {
    const s = normalize(v);
    settings.value = s;
    snapshot(s);
  });
}
