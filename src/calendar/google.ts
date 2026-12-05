/// <reference types="chrome" />
/**
 * Google Calendar access. Runs in both the New Tab page and the service
 * worker (no DOM use).
 *
 * Auth, in order of preference:
 *  1. chrome.identity.getAuthToken — Chrome only. Uses the browser's signed-in
 *     Google account, refreshes tokens itself, usually no popup at all.
 *     Needs an OAuth client of type "Chrome extension" (VITE_GOOGLE_CLIENT_ID)
 *     bound to this extension's ID.
 *  2. chrome.identity.launchWebAuthFlow — any Chromium browser (Edge, Brave,
 *     Arc…). Needs a "Web application" OAuth client (VITE_GOOGLE_WEB_CLIENT_ID)
 *     with https://<extension-id>.chromiumapp.org/ as redirect URI. Tokens
 *     last an hour and are renewed silently (prompt=none) while the Google
 *     session is alive.
 */
import type { CalEvent } from './types';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.readonly'];
const CHROME_CLIENT = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const WEB_CLIENT = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined;
const API = 'https://www.googleapis.com/calendar/v3';

export class AuthError extends Error {}

const hasIdentity = () => typeof chrome !== 'undefined' && !!chrome.identity;
export const googleConfigured = () => hasIdentity() && !!(CHROME_CLIENT || WEB_CLIENT);

type Mode = 'chrome' | 'web';
async function preferredMode(): Promise<Mode | null> {
  const { calendarAuthMode } = await chrome.storage.local.get('calendarAuthMode');
  if (calendarAuthMode === 'web' && WEB_CLIENT) return 'web';
  if (CHROME_CLIENT && typeof chrome.identity.getAuthToken === 'function') return 'chrome';
  return WEB_CLIENT ? 'web' : null;
}

async function chromeToken(interactive: boolean): Promise<string | null> {
  try {
    const r: any = await chrome.identity.getAuthToken({ interactive, scopes: SCOPES });
    return typeof r === 'string' ? r : (r?.token ?? null);
  } catch (err) {
    if (interactive) throw err;
    return null;
  }
}

async function webToken(interactive: boolean): Promise<string | null> {
  const cached = await chrome.storage.session?.get('webToken').catch(() => ({}) as Record<string, any>);
  const t = cached?.webToken as { token: string; exp: number } | undefined;
  if (t && t.exp > Date.now() + 60_000) return t.token;
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: WEB_CLIENT!,
    response_type: 'token',
    redirect_uri: chrome.identity.getRedirectURL(),
    scope: SCOPES.join(' '),
    include_granted_scopes: 'true',
    prompt: interactive ? 'select_account' : 'none',
  }).toString();
  try {
    const redirect = await chrome.identity.launchWebAuthFlow({ url: url.toString(), interactive });
    const params = new URLSearchParams(new URL(redirect ?? '').hash.slice(1));
    const token = params.get('access_token');
    if (!token) throw new AuthError(params.get('error') ?? 'No token returned');
    const exp = Date.now() + Number(params.get('expires_in') ?? 3600) * 1000;
    await chrome.storage.session?.set({ webToken: { token, exp } }).catch(() => {});
    return token;
  } catch (err) {
    if (interactive) throw err;
    return null;
  }
}

/** Get an access token. Non-interactive calls never show UI and return null instead. */
export async function getToken(interactive: boolean): Promise<string | null> {
  if (!googleConfigured()) return null;
  const mode = await preferredMode();
  if (mode === 'chrome') {
    try {
      return await chromeToken(interactive);
    } catch (err) {
      // e.g. Edge: "This API is not supported" → fall back to the web flow if configured
      if (WEB_CLIENT && /not supported|unsupported/i.test(String((err as Error).message))) {
        await chrome.storage.local.set({ calendarAuthMode: 'web' });
        return webToken(interactive);
      }
      throw err;
    }
  }
  if (mode === 'web') return webToken(interactive);
  return null;
}

export async function dropToken(token: string) {
  try {
    if (typeof chrome.identity.removeCachedAuthToken === 'function') await chrome.identity.removeCachedAuthToken({ token });
  } catch {
    /* ignore */
  }
  await chrome.storage.session?.remove('webToken').catch(() => {});
}

export async function revokeToken(token: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => {});
  await dropToken(token);
}

async function api(token: string, path: string, params: Record<string, string>) {
  const res = await fetch(`${API}${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new AuthError('Token expired or revoked');
  if (!res.ok) throw new Error(`Calendar API ${res.status}`);
  return res.json();
}

/** Parse a Google all-day date "YYYY-MM-DD" as local midnight. */
export function localDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export function mapEvent(e: any, calId: string): CalEvent | null {
  if (e.status === 'cancelled' || e.eventType === 'workingLocation') return null;
  const me = Array.isArray(e.attendees) ? e.attendees.find((a: any) => a.self) : null;
  if (me?.responseStatus === 'declined') return null;
  const allDay = !!e.start?.date;
  const start = allDay ? localDate(e.start.date) : new Date(e.start?.dateTime);
  const end = allDay ? localDate(e.end?.date ?? e.start.date) : new Date(e.end?.dateTime ?? e.start?.dateTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return { id: `${calId}:${e.id}`, title: e.summary?.trim() || '(No title)', start, end, allDay };
}

/** Fetch events from every visible calendar for [from, to). */
export async function fetchEvents(token: string, from: Date, to: Date): Promise<{ account: string | null; events: CalEvent[] }> {
  const list = await api(token, '/users/me/calendarList', {
    minAccessRole: 'reader',
    fields: 'items(id,primary,selected,hidden)',
  });
  const cals: any[] = (list.items ?? []).filter((c: any) => !c.hidden && (c.selected || c.primary)).slice(0, 12);
  const account = cals.find((c) => c.primary)?.id ?? null;
  const results = await Promise.allSettled(
    cals.map((c) =>
      api(token, `/calendars/${encodeURIComponent(c.id)}/events`, {
        timeMin: from.toISOString(),
        timeMax: to.toISOString(),
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '250',
        fields: 'items(id,status,summary,start,end,eventType,attendees(self,responseStatus))',
      }).then((r) => (r.items ?? []).map((e: any) => mapEvent(e, c.id)).filter(Boolean) as CalEvent[]),
    ),
  );
  const auth = results.find((r) => r.status === 'rejected' && r.reason instanceof AuthError);
  if (auth) throw (auth as PromiseRejectedResult).reason;
  if (cals.length && results.every((r) => r.status === 'rejected')) throw (results[0] as PromiseRejectedResult).reason;
  const events = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  // de-duplicate the same event shared across calendars
  const seen = new Set<string>();
  return {
    account,
    events: events.filter((e) => {
      const k = `${e.title}|${e.start.getTime()}|${e.end.getTime()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }),
  };
}
