import { addDays, startOfDay } from '../lib/time';
import type { CalEvent, CalendarProvider } from './types';

/** Sample week from Main.dc.html, anchored to today. Used until Google Calendar is connected. */
const SAMPLE: Record<number, { allDay?: string[]; events?: [string, number, number][] }> = {
  [-1]: { events: [['Design review', 11, 12], ['Evening run', 18.5, 20]] },
  0: {
    allDay: ['Product launch day'],
    events: [
      ['Coffee with Sam', 16, 17],
      ['Evening run', 18.5, 20],
      ['Call with the team', 19.5, 20.5],
      ['Dinner', 20, 21.5],
      ['Side project', 21.5, 25],
    ],
  },
  1: { events: [['Weekly planning', 9.5, 10.25], ['Focus block', 14, 16], ['Evening run', 18.5, 20]] },
  3: { events: [['Deep work', 10, 12]] },
};

const at = (day: Date, h: number) => new Date(day.getTime() + h * 3_600_000);

export const mockProvider: CalendarProvider = {
  id: 'mock',
  async list() {
    const today = startOfDay(new Date());
    const out: CalEvent[] = [];
    for (const [off, spec] of Object.entries(SAMPLE)) {
      const day = addDays(today, Number(off));
      spec.allDay?.forEach((title, i) =>
        out.push({ id: `m${off}a${i}`, title, start: day, end: addDays(day, 1), allDay: true }),
      );
      spec.events?.forEach(([title, s, e], i) =>
        out.push({ id: `m${off}e${i}`, title, start: at(day, s), end: at(day, e), allDay: false }),
      );
    }
    return out;
  },
};
