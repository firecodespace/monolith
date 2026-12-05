/**
 * Focus timer as a pure state machine over wall-clock timestamps.
 *
 * Storing `endsAt` (not a ticking counter) is what lets the timer survive
 * closing the tab, opening ten more, or the service worker being killed:
 * every context derives the same remaining time from the same timestamp.
 */
export type Mode = 'focus' | 'short' | 'long';

export const MODE_SECONDS: Record<Mode, number> = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
export const MODE_LABEL: Record<Mode, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const NEXT: Record<Mode, Mode> = { focus: 'short', short: 'long', long: 'focus' };

export interface TimerState {
  mode: Mode;
  running: boolean;
  /** Epoch ms when the running session ends; null while paused/idle. */
  endsAt: number | null;
  /** Seconds left, authoritative only while paused. */
  remaining: number;
}

export const TIMER_KEY = 'timer';
export const TIMER_ALARM = 'focus-timer-end';

export const initialTimer = (): TimerState => ({ mode: 'focus', running: false, endsAt: null, remaining: MODE_SECONDS.focus });

export function remainingAt(s: TimerState, now: number): number {
  if (s.running && s.endsAt != null) return Math.max(0, Math.ceil((s.endsAt - now) / 1000));
  return s.remaining;
}

export function progress(s: TimerState, now: number): number {
  return 1 - remainingAt(s, now) / MODE_SECONDS[s.mode];
}

export function start(s: TimerState, now: number): TimerState {
  const left = remainingAt(s, now) || MODE_SECONDS[s.mode]; // finished -> restart full length
  return { ...s, running: true, endsAt: now + left * 1000, remaining: left };
}

export function pause(s: TimerState, now: number): TimerState {
  return { ...s, running: false, endsAt: null, remaining: remainingAt(s, now) };
}

export const toggle = (s: TimerState, now: number) => (s.running ? pause(s, now) : start(s, now));
export const reset = (s: TimerState): TimerState => ({ ...s, running: false, endsAt: null, remaining: MODE_SECONDS[s.mode] });
export const cycleMode = (s: TimerState): TimerState => {
  const mode = NEXT[s.mode];
  return { mode, running: false, endsAt: null, remaining: MODE_SECONDS[mode] };
};
export const complete = (s: TimerState): TimerState => ({ ...s, running: false, endsAt: null, remaining: 0 });

/** Running past its end time: needs to be marked complete. */
export const isExpired = (s: TimerState, now: number) => s.running && s.endsAt != null && now >= s.endsAt;

export function normalizeTimer(raw: unknown): TimerState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<TimerState>;
  const mode: Mode = r.mode === 'short' || r.mode === 'long' ? r.mode : 'focus';
  const running = r.running === true && typeof r.endsAt === 'number';
  const remaining =
    typeof r.remaining === 'number' && r.remaining >= 0 && r.remaining <= MODE_SECONDS[mode]
      ? Math.round(r.remaining)
      : MODE_SECONDS[mode];
  return { mode, running, endsAt: running ? (r.endsAt as number) : null, remaining };
}
