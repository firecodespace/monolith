import { minuteNow } from '../lib/time';

const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'long' });

/** Top-left date: "Dec 5, 2026" over "Saturday". Light, no surface. */
export function DateBlock() {
  const now = minuteNow.value;
  return (
    <time class="date-block" dateTime={now.toISOString().slice(0, 10)}>
      <span class="date-main">{dateFmt.format(now)}</span>
      <span class="date-day">{dayFmt.format(now)}</span>
    </time>
  );
}
