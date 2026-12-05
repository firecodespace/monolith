import { signal } from '@preact/signals';

export const pad2 = (n: number) => String(n).padStart(2, '0');
export const DOW_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
export const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * Minute-resolution clock shared by every widget. One timer for the whole
 * page, aligned to the minute boundary, so the page does no work between
 * minutes. Re-syncs when the tab becomes visible (timers are throttled in
 * background tabs).
 */
export const minuteNow = signal(new Date());

let started = false;
export function startMinuteClock() {
  if (started) return;
  started = true;
  const tick = () => {
    minuteNow.value = new Date();
    const d = new Date();
    setTimeout(tick, 60_000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 15);
  };
  tick();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) minuteNow.value = new Date();
  });
}
