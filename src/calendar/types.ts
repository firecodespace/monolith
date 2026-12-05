export interface CalEvent {
  id: string;
  title: string;
  start: Date;
  /** Exclusive end. For all-day events, midnight after the last day. */
  end: Date;
  allDay: boolean;
}

/**
 * Anything that can supply events for a date range. The week strip only
 * knows this interface, so Google Calendar, an ICS feed or local events can
 * be swapped in without touching the UI.
 */
export interface CalendarProvider {
  readonly id: string;
  list(from: Date, to: Date): Promise<CalEvent[]>;
}
