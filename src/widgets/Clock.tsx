import { settings } from '../lib/settings';
import { clockLook } from '../lib/theme';
import { DAY_NAME, MONTH, minuteNow, pad2 } from '../lib/time';

export function Clock() {
  const now = minuteNow.value;
  const look = clockLook(settings.value);
  const time = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const day = DAY_NAME[now.getDay()];
  const date = `${now.getDate()} ${MONTH[now.getMonth()]}`;

  return (
    <div class="clock" role="timer" aria-label={`${time}, ${day} ${date} ${now.getFullYear()}`}>
      <div class="clock-time" style={{ fontWeight: look.weight }} aria-hidden="true">
        {look.frostLayer && <div class="clock-frost" style={{ color: look.frostLayer }}>{time}</div>}
        <h1 class="clock-face" style={look.style}>{time}</h1>
      </div>
      <div class="clock-date" aria-hidden="true">
        <span class="rule" />
        <span class="clock-day">{day}</span>
        <span class="dot" />
        <span>{date}</span>
        <span class="dot" />
        <span class="clock-year">{now.getFullYear()}</span>
        <span class="rule" />
      </div>
    </div>
  );
}
