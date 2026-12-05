import { describe, expect, it } from 'vitest';
import { buildWeek } from './weekLayout';
import type { CalEvent } from '../calendar/types';

const NOW = new Date(2026, 11, 5, 18, 49); // Sat 5 Dec 2026, 18:49
const at = (dayOff: number, h: number) => new Date(2026, 11, 5 + dayOff, Math.floor(h), Math.round((h % 1) * 60));
let n = 0;
const ev = (dayOff: number, s: number, e: number, title = `e${n}`): CalEvent => ({ id: String(n++), title, start: at(dayOff, s), end: at(dayOff, e), allDay: false });

describe('buildWeek', () => {
  it('returns today-2 … today+4', () => {
    const days = buildWeek(NOW, []);
    expect(days.map((d) => d.offset)).toEqual([-2, -1, 0, 1, 2, 3, 4]);
    expect(days[2]!.date.getDate()).toBe(5);
    expect(days[2]!.isWeekend).toBe(true);
  });

  it("today's window starts 3h before now and spans 9h with a now line", () => {
    const today = buildWeek(NOW, [])[2]!;
    expect(today.window).toEqual({ start: 15, end: 24 });
    expect(today.hours).toHaveLength(9);
    expect(today.nowPct).toBeCloseTo(((18 + 49 / 60 - 15) / 9) * 100, 1);
  });

  it('classifies past / live / upcoming and stacks overlaps into two lanes', () => {
    const events = [ev(0, 16, 17, 'past'), ev(0, 18.5, 20, 'live'), ev(0, 19.5, 20.5, 'overlap'), ev(0, 21, 22, 'later')];
    const bars = buildWeek(NOW, events)[2]!.bars;
    expect(bars.map((b) => [b.title, b.phase, b.lane])).toEqual([
      ['past', 'past', 0],
      ['live', 'live', 0],
      ['overlap', 'upcoming', 1],
      ['later', 'upcoming', 0],
    ]);
  });

  it('clips events to the window and other days start an hour before the first event', () => {
    const tomorrow = buildWeek(NOW, [ev(1, 9.5, 10.25), ev(1, 14, 16)])[3]!;
    expect(tomorrow.window.start).toBe(8);
    expect(tomorrow.bars).toHaveLength(2);
    const empty = buildWeek(NOW, [])[4]!;
    expect(empty.window.start).toBe(9);
    expect(empty.nowPct).toBeNull();
  });

  it('puts all-day events in their own row and caps dots at three', () => {
    const allDay: CalEvent = { id: 'a', title: 'Hackathon', start: at(0, 0), end: at(1, 0), allDay: true };
    const today = buildWeek(NOW, [allDay, ev(0, 20, 21), ev(0, 21, 22), ev(0, 22, 23)])[2]!;
    expect(today.allDay.map((e) => e.title)).toEqual(['Hackathon']);
    expect(today.dotCount).toBe(3);
    expect(buildWeek(NOW, [allDay])[3]!.allDay).toHaveLength(0);
  });
});
