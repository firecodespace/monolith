/// <reference types="chrome" />
/**
 * MV3 service worker. Stateless: it wakes for an alarm, refreshes the
 * calendar cache, and goes back to sleep. New tabs then render from a warm
 * cache instantly instead of waiting on the network.
 */
import { googleConfigured } from '../calendar/google';
import { readCache, runSync } from '../calendar/sync';

const CALENDAR_ALARM = 'calendar-sync';

async function ensureAlarm() {
  if (!(await chrome.alarms.get(CALENDAR_ALARM))) {
    await chrome.alarms.create(CALENDAR_ALARM, { periodInMinutes: 15, delayInMinutes: 1 });
  }
}

chrome.runtime.onInstalled.addListener(() => void ensureAlarm());
chrome.runtime.onStartup.addListener(() => void ensureAlarm());

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== CALENDAR_ALARM || !googleConfigured()) return;
  const cache = await readCache();
  if (cache.connected) await runSync(false);
});
