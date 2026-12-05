import { effect, signal } from '@preact/signals';
import fallbackPhotoUrl from '../assets/mountain-wall.jpg';
import { settings, type PhotoRefresh, type PhotoSource } from '../lib/settings';
import { read, write, hasChromeStorage } from '../lib/storage';
import { PROVIDERS } from './providers';
import { getUpload, listUploads } from './uploads';
import { PhotoError, type Photo } from './types';

/**
 * Background photo pipeline.
 *
 *   new tab ─► show `current` instantly (snapshot / cache)
 *          └► if the refresh policy says so: current ← queue.shift()
 *               (the queue head was preloaded by an earlier tab, so it's in
 *                the HTTP cache and appears without a network wait)
 *          └► after paint: refill the queue with one batched API call when
 *             it runs low, and preload the next photo
 *
 * Failures never blank the screen: missing/invalid keys, rate limits and
 * offline all keep the current photo, or fall back to the bundled one.
 */

export const BUNDLED: Photo = { id: 'bundled', source: 'bundled', url: fallbackPhotoUrl, width: 2400, height: 1600, color: '#55657A' };

interface PhotoState {
  current: Photo | null;
  shownAt: number;
  queue: Photo[];
  queueKey: string;
  backoffUntil: number;
  uploadCursor: number;
}
const STATE_KEY = 'photos';
const KEYS_KEY = 'apiKeys';
const SNAPSHOT = 'monolith:photo-snapshot';
const LOW_WATER = 3;

export type ApiKeys = { unsplash?: string; pexels?: string };
export type PhotoStatus = { kind: 'ok' } | { kind: PhotoError['kind']; message: string };

/** What the backdrop shows: the photo plus a URL the <img>/<feImage> can load. */
export const currentPhoto = signal<{ photo: Photo; src: string }>(bootPhoto());
/** Natural size of the displayed image once it has loaded (for the glass clock). */
export const photoNatural = signal<{ src: string; w: number; h: number } | null>(null);
export const photoStatus = signal<PhotoStatus>({ kind: 'ok' });
export const apiKeys = signal<ApiKeys>({});

function bootPhoto() {
  try {
    const p = JSON.parse(localStorage.getItem(SNAPSHOT) ?? 'null') as Photo | null;
    if (p && p.source !== 'uploads' && p.source !== 'bundled') return { photo: p, src: p.url };
  } catch {
    /* ignore */
  }
  return { photo: BUNDLED, src: BUNDLED.url };
}

const queueKeyOf = (source: PhotoSource, topics: string[]) => `${source}|${[...topics].sort().join(',')}`;

function isDue(shownAt: number, refresh: PhotoRefresh, now = Date.now()) {
  if (!shownAt) return true;
  if (refresh === 'tab') return true;
  if (refresh === 'hourly') return now - shownAt >= 3_600_000;
  return new Date(shownAt).toDateString() !== new Date(now).toDateString();
}

const targetWidth = () => Math.min(3840, Math.round((screen?.width || 1920) * Math.min(2, devicePixelRatio || 1)));

const envKeys: ApiKeys = {
  unsplash: import.meta.env.VITE_UNSPLASH_ACCESS_KEY || undefined,
  pexels: import.meta.env.VITE_PEXELS_API_KEY || undefined,
};
const keyFor = (id: 'unsplash' | 'pexels') => apiKeys.value[id] || envKeys[id];
export const hasBuiltInKey = (id: 'unsplash' | 'pexels') => !!envKeys[id];

async function loadState(): Promise<PhotoState> {
  const raw = (await read<Partial<PhotoState>>('local', STATE_KEY).catch(() => undefined)) ?? {};
  return {
    current: raw.current ?? null,
    shownAt: raw.shownAt ?? 0,
    queue: Array.isArray(raw.queue) ? raw.queue : [],
    queueKey: raw.queueKey ?? '',
    backoffUntil: raw.backoffUntil ?? 0,
    uploadCursor: raw.uploadCursor ?? 0,
  };
}
const saveState = (s: PhotoState) => write('local', STATE_KEY, s).catch(() => {});

let uploadUrl: string | null = null;
async function resolveSrc(photo: Photo): Promise<string> {
  if (!photo.url.startsWith('idb:')) return photo.url;
  const up = await getUpload(photo.url.slice(4));
  if (!up) throw new PhotoError('empty', 'That upload was removed.');
  if (uploadUrl) URL.revokeObjectURL(uploadUrl);
  uploadUrl = URL.createObjectURL(up.blob);
  return uploadUrl;
}

async function show(photo: Photo) {
  try {
    const src = await resolveSrc(photo);
    currentPhoto.value = { photo, src };
    try {
      localStorage.setItem(SNAPSHOT, JSON.stringify(photo));
    } catch {
      /* optional */
    }
  } catch {
    currentPhoto.value = { photo: BUNDLED, src: BUNDLED.url };
  }
}

/** The <img> failed to load (offline, expired URL…): fall back and drop it. */
export function reportBrokenPhoto(src: string) {
  if (src === BUNDLED.url) return;
  console.warn('[photos] image failed to load, using bundled photo');
  currentPhoto.value = { photo: BUNDLED, src: BUNDLED.url };
  void loadState().then((s) => saveState({ ...s, current: null, shownAt: 0 }));
}

function preload(urls: string[]) {
  for (const url of urls) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.decode?.().catch(() => {});
  }
}

/** Request host access for a provider. Must be called from a click handler. */
export async function requestProviderAccess(id: 'unsplash' | 'pexels') {
  if (!hasChromeStorage || !chrome.permissions) return true;
  try {
    return await chrome.permissions.request({ origins: PROVIDERS[id].origins });
  } catch {
    return false;
  }
}

let running: Promise<void> | null = null;

/** Pick the photo for this tab, then top up the queue in the background. */
export function syncPhotos(force = false): Promise<void> {
  running ??= doSync(force).finally(() => (running = null));
  return running;
}

async function doSync(force: boolean) {
  const { source, topics, refresh } = settings.value.photo;
  const state = await loadState();
  const qk = queueKeyOf(source, topics);
  const sourceChanged = (state.current?.source ?? 'bundled') !== source || (source !== 'uploads' && state.queueKey !== qk);
  const due = force || sourceChanged || !state.current || isDue(state.shownAt, refresh);

  photoStatus.value = { kind: 'ok' };

  if (source === 'bundled') {
    if (state.current?.id !== 'bundled') await saveState({ ...state, current: BUNDLED, shownAt: Date.now(), queue: [], queueKey: qk });
    await show(BUNDLED);
    return;
  }

  if (source === 'uploads') {
    const ups = (await listUploads().catch(() => [])).sort((a, b) => a.addedAt - b.addedAt);
    if (!ups.length) {
      photoStatus.value = { kind: 'empty', message: 'Add a photo to use your own backgrounds.' };
      await show(BUNDLED);
      return;
    }
    let { current, uploadCursor, shownAt } = state;
    const stillThere = current?.source === 'uploads' && ups.some((u) => `idb:${u.id}` === current!.url);
    if (due || !stillThere) {
      uploadCursor = (uploadCursor + (stillThere ? 1 : 0)) % ups.length;
      const u = ups[uploadCursor]!;
      current = { id: `uploads:${u.id}`, source: 'uploads', url: `idb:${u.id}`, width: u.width, height: u.height };
      shownAt = Date.now();
    }
    await saveState({ ...state, current, shownAt, uploadCursor, queue: [], queueKey: qk });
    await show(current!);
    return;
  }

  // Remote providers
  const provider = PROVIDERS[source];
  const key = keyFor(source);
  if (!key) {
    photoStatus.value = { kind: 'missing-key', message: `Add your ${provider.label} API key to load photos.` };
    await show(state.current?.source === source ? state.current : BUNDLED);
    return;
  }

  let queue = state.queueKey === qk ? state.queue.filter((p) => p.source === source) : [];
  let { current, shownAt, backoffUntil } = state;

  const refill = async () => {
    if (Date.now() < backoffUntil) return;
    try {
      const fresh = await provider.batch({ key, topics, width: targetWidth() });
      const seen = new Set([current?.id, ...queue.map((p) => p.id)]);
      queue = queue.concat(fresh.filter((p) => !seen.has(p.id)));
    } catch (err) {
      const e = err instanceof PhotoError ? err : new PhotoError('network', String(err));
      if (e.kind === 'rate-limited') backoffUntil = Date.now() + 20 * 60_000;
      if (e.kind === 'network') backoffUntil = Date.now() + 60_000;
      photoStatus.value = { kind: e.kind, message: e.message };
    }
  };

  if (due) {
    if (!queue.length) await refill();
    const next = queue.shift();
    if (next) {
      current = next;
      shownAt = Date.now();
      provider.onShown?.(next, key);
    }
  }
  await show(current ?? BUNDLED);
  await saveState({ current, shownAt, queue, queueKey: qk, backoffUntil, uploadCursor: state.uploadCursor });

  // Background top-up + preload, after the page has painted.
  const idle = (cb: () => void) => ('requestIdleCallback' in globalThis ? requestIdleCallback(cb, { timeout: 3000 }) : setTimeout(cb, 500));
  idle(async () => {
    if (queue.length < LOW_WATER) {
      await refill();
      await saveState({ current, shownAt, queue, queueKey: qk, backoffUntil, uploadCursor: state.uploadCursor });
    }
    preload(queue.slice(0, 2).map((p) => p.url));
  });
}

export async function setApiKey(id: 'unsplash' | 'pexels', key: string) {
  const next = { ...apiKeys.value, [id]: key.trim() || undefined };
  apiKeys.value = next;
  await write('local', KEYS_KEY, next).catch(() => {});
  // drop a stale queue built with the old key
  const s = await loadState();
  await saveState({ ...s, queue: [], queueKey: '', backoffUntil: 0 });
  await syncPhotos(true);
}

export async function initPhotos() {
  apiKeys.value = (await read<ApiKeys>('local', KEYS_KEY).catch(() => undefined)) ?? {};
  await syncPhotos();
  // Source or topic changes apply right away.
  let last = queueKeyOf(settings.value.photo.source, settings.value.photo.topics);
  effect(() => {
    const k = queueKeyOf(settings.value.photo.source, settings.value.photo.topics);
    if (k !== last) {
      last = k;
      void syncPhotos(true);
    }
  });
}
