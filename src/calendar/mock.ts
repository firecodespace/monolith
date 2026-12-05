import { addDays, startOfDay } from '../lib/time';
import type { CalEvent, CalendarProvider } from './types';

/** Sample week from Main.dc.html, anchored to today. Used until Google Calendar is connected. */
const SAMPLE: Record<number, { allDay?: string[]; events?: [string, number, number][] }> = {
  [-1]: { events: [['Lab record submission', 11, 12], ['Evening gym', 18.5, 20]] },
  0: {
    allDay: ['WFEO Hackathon 2027'],
    events: [
      ['F1 Abu Dhabi GP · Practice 3', 16, 17],
      ['Evening gym', 18.5, 20],
      ['F1 Abu Dhabi GP · Qualifying', 19.5, 20.5],
      ['Dinner', 20, 21.5],
      ['Work', 21.5, 25],
    ],
  },
  1: { events: [['Lab project review', 9.5, 10.25], ['OS study block', 14, 16], ['Evening gym', 18.5, 20]] },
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
