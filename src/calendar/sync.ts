/// <reference types="chrome" />
/**
 * Calendar cache + sync, shared by the page and the service worker.
 * The cache in chrome.storage.local is the single source the UI renders from;
 * pages subscribe to it, so a sync in any context updates every open tab.
 */
import { addDays, startOfDay } from '../lib/time';
import { AuthError, dropToken, fetchEvents, getToken } from './google';
import type { CalEvent } from './types';

export const CACHE_KEY = 'calendar';
export const STALE_MS = 5 * 60_000;

export interface CalendarCache {
  connected: boolean;
  account: string | null;
  fetchedAt: number;
  windowStart: number;
  events: { id: string; title: string; start: number; end: number; allDay: boolean }[];
  error: string | null;
}

export const EMPTY_CACHE: CalendarCache = { connected: false, account: null, fetchedAt: 0, windowStart: 0, events: [], error: null };

export const toEvents = (c: CalendarCache): CalEvent[] =>
  c.events.map((e) => ({ ...e, start: new Date(e.start), end: new Date(e.end) }));

export async function readCache(): Promise<CalendarCache> {
  const { [CACHE_KEY]: c } = await chrome.storage.local.get(CACHE_KEY);
  return c && typeof c === 'object' ? { ...EMPTY_CACHE, ...(c as CalendarCache) } : EMPTY_CACHE;
}
export const writeCache = (c: CalendarCache) => chrome.storage.local.set({ [CACHE_KEY]: c });

/** Window covers the week strip (today −2 … today +4) with a day of slack either side. */
export function syncWindow(now = new Date()) {
  const today = startOfDay(now);
  return { from: addDays(today, -3), to: addDays(today, 6) };
}

export function needsSync(c: CalendarCache, now = new Date()) {
  return c.connected && (now.getTime() - c.fetchedAt > STALE_MS || c.windowStart !== syncWindow(now).from.getTime());
}

let inflight: Promise<CalendarCache> | null = null;

/** Sync into the cache. Never throws; failures are recorded in `cache.error`. */
export function runSync(interactive = false): Promise<CalendarCache> {
  inflight ??= doSync(interactive).finally(() => (inflight = null));
  return inflight;
}

async function doSync(interactive: boolean): Promise<CalendarCache> {
  const prev = await readCache();
  const { from, to } = syncWindow();
  const attempt = async (token: string) => fetchEvents(token, from, to);
  try {
    let token = await getToken(interactive);
    if (!token) {
      const next = { ...prev, error: prev.connected ? 'reauth' : null };
      await writeCache(next);
      return next;
    }
    let result;
    try {
      result = await attempt(token);
    } catch (err) {
      if (!(err instanceof AuthError)) throw err;
      await dropToken(token); // stale cached token: drop it and try once more
      token = await getToken(interactive);
      if (!token) throw err;
      result = await attempt(token);
    }
    const next: CalendarCache = {
      connected: true,
      account: result.account ?? prev.account,
      fetchedAt: Date.now(),
      windowStart: from.getTime(),
      events: result.events.map((e) => ({ id: e.id, title: e.title, start: e.start.getTime(), end: e.end.getTime(), allDay: e.allDay })),
      error: null,
    };
    await writeCache(next);
    return next;
  } catch (err) {
    const msg = err instanceof AuthError ? 'reauth' : navigator.onLine === false ? 'offline' : String((err as Error)?.message ?? err);
    const next = { ...prev, error: msg }; // keep last good events; connection state unchanged
    await writeCache(next);
    if (interactive) throw err;
    return next;
  }
}
