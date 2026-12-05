import { signal } from '@preact/signals';
import { hasChromeStorage } from '../lib/storage';
import { mockProvider } from './mock';
import { googleConfigured, getToken, revokeToken } from './google';
import { CACHE_KEY, EMPTY_CACHE, needsSync, readCache, runSync, toEvents, writeCache, type CalendarCache } from './sync';
import type { CalEvent } from './types';

export type CalendarState =
  | { kind: 'unconfigured' } // this build has no Google client ID
  | { kind: 'demo' } // vite dev outside the extension: sample events
  | { kind: 'disconnected' }
  | { kind: 'connecting' }
  | { kind: 'connected'; account: string | null; fetchedAt: number; error: string | null; syncing: boolean };

export const calendarEvents = signal<CalEvent[]>([]);
export const calendarState = signal<CalendarState>({ kind: 'disconnected' });

let syncing = false;
function apply(c: CalendarCache) {
  calendarEvents.value = c.connected ? toEvents(c) : [];
  calendarState.value = c.connected
    ? { kind: 'connected', account: c.account, fetchedAt: c.fetchedAt, error: c.error, syncing }
    : { kind: 'disconnected' };
}

async function maybeSync() {
  const c = await readCache();
  if (!needsSync(c)) return;
  syncing = true;
  apply(c);
  apply(await runSync(false));
  syncing = false;
  apply(await readCache());
}

export async function initCalendar() {
  if (!hasChromeStorage) {
    calendarState.value = { kind: 'demo' };
    calendarEvents.value = await mockProvider.list(new Date(), new Date());
    return;
  }
  if (!googleConfigured()) {
    calendarState.value = { kind: 'unconfigured' };
    return;
  }
  apply(await readCache());
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && CACHE_KEY in changes) apply({ ...EMPTY_CACHE, ...(changes[CACHE_KEY]!.newValue as CalendarCache) });
  });
  void maybeSync();
  setInterval(() => !document.hidden && void maybeSync(), 60_000);
  document.addEventListener('visibilitychange', () => !document.hidden && void maybeSync());
}

/** Must be called from a click: may open Google's account chooser. */
export async function connectCalendar(): Promise<string | null> {
  calendarState.value = { kind: 'connecting' };
  try {
    const c = await runSync(true);
    apply(c);
    return c.connected ? null : 'Google sign-in was cancelled.';
  } catch (err) {
    apply(await readCache());
    const msg = String((err as Error)?.message ?? err);
    return /cancel|closed|did not approve|user denied/i.test(msg) ? 'Google sign-in was cancelled.' : `Couldn't connect: ${msg}`;
  }
}

export async function syncCalendarNow() {
  syncing = true;
  apply(await readCache());
  apply(await runSync(false));
  syncing = false;
  apply(await readCache());
}

export async function disconnectCalendar() {
  const token = await getToken(false).catch(() => null);
  if (token) await revokeToken(token);
  await writeCache(EMPTY_CACHE);
  apply(EMPTY_CACHE);
}
