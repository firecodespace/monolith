import { addDays, pad2, startOfDay } from '../lib/time';
import type { CalEvent } from '../calendar/types';

/** Hours shown in the expanded day's timeline. */
export const WINDOW_HOURS = 9;
export const DAYS_BEFORE = 2;
export const DAYS_AFTER = 4;

export type EventPhase = 'past' | 'live' | 'upcoming';

export interface TimelineBar {
  id: string;
  title: string;
  /** Tooltip: "Title · 18:30–20:00". */
  full: string;
  leftPct: number;
  widthPct: number;
  /** 0 or 1. The design caps the strip at two visual lanes. */
  lane: 0 | 1;
  phase: EventPhase;
}

export interface DayModel {
  offset: number;
  date: Date;
  isToday: boolean;
  isPast: boolean;
  isWeekend: boolean;
  allDay: CalEvent[];
  timed: CalEvent[];
  /** Up to three dots on the compact card. */
  dotCount: number;
  window: { start: number; end: number };
  hours: { leftPct: number; label: string }[];
  bars: TimelineBar[];
  /** Position of the "now" line, or null when outside the window / not today. */
  nowPct: number | null;
}

const hoursSince = (day: Date, t: Date) => (t.getTime() - day.getTime()) / 3_600_000;
const fmt = (h: number) => `${pad2(Math.floor(h) % 24)}:${pad2(Math.round((h % 1) * 60))}`;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Group events into the 7-day window (today −2 … today +4) and lay each day out. */
export function buildWeek(now: Date, events: CalEvent[]): DayModel[] {
  const today = startOfDay(now);
  const days: DayModel[] = [];
  for (let off = -DAYS_BEFORE; off <= DAYS_AFTER; off++) {
    const date = addDays(today, off);
    const next = addDays(date, 1);
    const allDay = events.filter((e) => e.allDay && e.start < next && e.end > date);
    const timed = events
      .filter((e) => !e.allDay && e.start >= date && e.start < next)
      .sort((a, b) => a.start.getTime() - b.start.getTime());
    days.push(layoutDay({ off, date, now, allDay, timed }));
  }
  return days;
}

function layoutDay(p: { off: number; date: Date; now: Date; allDay: CalEvent[]; timed: CalEvent[] }): DayModel {
  const { off, date, now, allDay, timed } = p;
  const isToday = off === 0;
  const nowH = hoursSince(date, now);
  const spans = timed.map((e) => ({ e, s: hoursSince(date, e.start), en: hoursSince(date, e.end) }));

  // Window: today starts 3h before now; other days 1h before their first event; empty days at 09:00.
  let start: number;
  if (isToday) start = Math.max(0, Math.floor(nowH) - 3);
  else if (spans.length) start = Math.max(0, Math.floor(Math.min(...spans.map((x) => x.s))) - 1);
  else start = 9;
  const end = start + WINDOW_HOURS;
  const pct = (h: number) => ((h - start) / WINDOW_HOURS) * 100;

  // Greedy lane assignment in start order; anything beyond lane 1 overlaps lane 1 (design cap).
  const laneEnds: number[] = [];
  const bars: TimelineBar[] = spans
    .filter((x) => x.en > start && x.s < end)
    .map(({ e, s, en }) => {
      let lane = laneEnds.findIndex((t) => t <= s);
      if (lane < 0) {
        lane = laneEnds.length;
        laneEnds.push(0);
      }
      laneEnds[lane] = en;
      const s0 = Math.max(s, start);
      const e0 = Math.min(en, end);
      const phase: EventPhase = isToday
        ? en <= nowH ? 'past' : s <= nowH ? 'live' : 'upcoming'
        : off < 0 ? 'past' : 'upcoming';
      return {
        id: e.id,
        title: e.title,
        full: `${e.title} · ${fmt(s)}–${fmt(en)}`,
        leftPct: round2(pct(s0)),
        widthPct: round2(pct(e0) - pct(s0) - 0.4),
        lane: (lane > 0 ? 1 : 0) as 0 | 1,
        phase,
      };
    });

  const hours = [];
  for (let h = start; h < end; h++) hours.push({ leftPct: round2(pct(h)), label: pad2(h % 24) });

  const dow = date.getDay();
  return {
    offset: off,
    date,
    isToday,
    isPast: off < 0,
    isWeekend: dow === 0 || dow === 6,
    allDay,
    timed,
    dotCount: Math.min(3, allDay.length + timed.length),
    window: { start, end },
    hours,
    bars,
    nowPct: isToday && nowH >= start && nowH <= end ? round2(pct(nowH)) : null,
  };
}
