import { signal } from '@preact/signals';
import { read, watch, write } from './storage';
import { TIMER_ALARM, TIMER_KEY, initialTimer, normalizeTimer, type TimerState } from './timer';

/** Shared focus-timer state, persisted in storage.local and mirrored across tabs. */
export const timer = signal<TimerState>(initialTimer());

const hasAlarms = typeof chrome !== 'undefined' && typeof chrome.alarms?.create === 'function';

async function syncAlarm(s: TimerState) {
  if (!hasAlarms) return;
  if (s.running && s.endsAt != null) await chrome.alarms.create(TIMER_ALARM, { when: s.endsAt });
  else await chrome.alarms.clear(TIMER_ALARM);
}

export function dispatchTimer(fn: (s: TimerState, now: number) => TimerState) {
  const next = fn(timer.value, Date.now());
  timer.value = next;
  void write('local', TIMER_KEY, next);
  void syncAlarm(next);
}

export async function initTimer() {
  timer.value = normalizeTimer(await read('local', TIMER_KEY));
  watch('local', TIMER_KEY, (v) => (timer.value = normalizeTimer(v)));
}
