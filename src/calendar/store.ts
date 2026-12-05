import { signal } from '@preact/signals';
import { mockProvider } from './mock';
import type { CalEvent, CalendarProvider } from './types';
import { DAYS_AFTER, DAYS_BEFORE } from '../widgets/weekLayout';
import { addDays, startOfDay } from '../lib/time';

export const calendarEvents = signal<CalEvent[]>([]);

// Google Calendar replaces this in the calendar milestone; the UI won't change.
let provider: CalendarProvider = mockProvider;

export function setCalendarProvider(p: CalendarProvider) {
  provider = p;
  void refreshCalendar();
}

export async function refreshCalendar() {
  const today = startOfDay(new Date());
  try {
    calendarEvents.value = await provider.list(addDays(today, -DAYS_BEFORE), addDays(today, DAYS_AFTER + 1));
  } catch (err) {
    console.warn('[calendar] refresh failed, keeping last events', err);
  }
}
