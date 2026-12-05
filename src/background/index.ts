/// <reference types="chrome" />
/**
 * MV3 service worker. Ephemeral by design: it holds no state and wakes only
 * for alarms. Everything it needs is in chrome.storage.
 */
import { MODE_LABEL, TIMER_ALARM, TIMER_KEY, complete, normalizeTimer } from '../lib/timer';

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== TIMER_ALARM) return;
  const { [TIMER_KEY]: raw } = await chrome.storage.local.get(TIMER_KEY);
  const state = normalizeTimer(raw);
  if (!state.running) return; // paused/reset after the alarm was scheduled

  await chrome.storage.local.set({ [TIMER_KEY]: complete(state) });
  const wasFocus = state.mode === 'focus';
  chrome.notifications.create(`timer-${Date.now()}`, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
    title: `${MODE_LABEL[state.mode]} complete`,
    message: wasFocus ? 'Nice work. Time for a break.' : 'Break is over. Ready to focus?',
    priority: 2,
  });
});

// Clicking the notification opens a New Tab (our workspace) to pick up the next session.
chrome.notifications.onClicked.addListener((id) => {
  chrome.notifications.clear(id);
  void chrome.tabs.create({});
});
