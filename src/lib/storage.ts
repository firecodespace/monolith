/**
 * Thin, typed wrapper over chrome.storage with a localStorage fallback.
 *
 * The fallback lets the New Tab page run under `vite dev` in an ordinary
 * browser tab (fast UI iteration with HMR) where `chrome.storage` is absent.
 * Cross-tab updates still work there via the `storage` event.
 */
export type Area = 'sync' | 'local';

export const hasChromeStorage =
  typeof chrome !== 'undefined' && typeof chrome.storage?.local?.get === 'function';

const LS_PREFIX = 'monolith:';
const lsKey = (area: Area, key: string) => `${LS_PREFIX}${area}:${key}`;

export async function read<T>(area: Area, key: string): Promise<T | undefined> {
  if (hasChromeStorage) {
    const out = await chrome.storage[area].get(key);
    return out[key] as T | undefined;
  }
  const raw = localStorage.getItem(lsKey(area, key));
  return raw == null ? undefined : (JSON.parse(raw) as T);
}

export async function write<T>(area: Area, key: string, value: T): Promise<void> {
  if (hasChromeStorage) {
    await chrome.storage[area].set({ [key]: value });
    return;
  }
  localStorage.setItem(lsKey(area, key), JSON.stringify(value));
}

/** Subscribe to changes made by *other* contexts (tabs, the service worker, other devices). */
export function watch<T>(area: Area, key: string, cb: (value: T | undefined) => void): () => void {
  if (hasChromeStorage) {
    const listener = (changes: Record<string, chrome.storage.StorageChange>, name: string) => {
      if (name === area && key in changes) cb(changes[key]!.newValue as T | undefined);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }
  const listener = (e: StorageEvent) => {
    if (e.key === lsKey(area, key)) cb(e.newValue == null ? undefined : (JSON.parse(e.newValue) as T));
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}
