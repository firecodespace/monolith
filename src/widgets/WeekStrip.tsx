import { Fragment } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { calendarEvents } from '../calendar/store';
import { DAY_NAME, DOW_SHORT, MONTH, minuteNow } from '../lib/time';
import { viewport } from '../lib/viewport';
import { buildWeek, type DayModel } from './weekLayout';

const ariaFor = (d: DayModel) =>
  `${DAY_NAME[d.date.getDay()]} ${d.date.getDate()} ${MONTH[d.date.getMonth()]}, ${d.allDay.length + d.timed.length} events`;

/** Which day offsets fit at this width. */
function visibleOffsets(w: number): Set<number> {
  if (w >= 1100) return new Set([-2, -1, 0, 1, 2, 3, 4]);
  if (w >= 640) return new Set([-1, 0, 1, 2, 3]);
  return new Set([-1, 0, 1, 2]);
}

/**
 * Week strip. `rail` is the compact layout: just the dates, no timeline.
 * Small windows (narrow or short) switch to the rail automatically.
 */
export function WeekStrip({ rail: railPreset }: { rail: boolean }) {
  const now = minuteNow.value;
  const events = calendarEvents.value;
  const vp = viewport.value;
  const [selected, setSelected] = useState(0);
  const days = useMemo(() => buildWeek(now, events), [now, events]);
  const rail = railPreset || vp.w < 640 || vp.h < 520;
  const show = visibleOffsets(vp.w);

  return (
    <section class="week surface" data-rail={rail || undefined} aria-label="This week">
      {days
        .filter((d) => show.has(d.offset))
        .map((d) =>
          !rail && d.offset === selected ? (
            <OpenDay key={d.offset} d={d} />
          ) : (
            <button
              key={d.offset}
              type="button"
              class="day"
              data-today={d.isToday || undefined}
              data-past={d.isPast || undefined}
              data-weekend={d.isWeekend || undefined}
              aria-label={ariaFor(d)}
              aria-pressed={rail ? undefined : false}
              onClick={() => !rail && setSelected(d.offset)}
            >
              <span class="day-dow">{DOW_SHORT[d.date.getDay()]}</span>
              <span class="day-num">{d.date.getDate()}</span>
              <span class="day-dots">
                {Array.from({ length: d.dotCount }, (_, i) => (
                  <span key={i} />
                ))}
              </span>
            </button>
          ),
        )}
    </section>
  );
}

function OpenDay({ d }: { d: DayModel }) {
  return (
    <div class="day-open" role="region" aria-label={ariaFor(d)} data-today={d.isToday || undefined}>
      <div class="day-head">
        <span class="day-dow">{DOW_SHORT[d.date.getDay()]}</span>
        <span class="day-head-num">{d.date.getDate()}</span>
      </div>
      <div class="day-body">
        <div class="allday">
          {d.allDay.map((e) => (
            <span key={e.id} class="allday-chip" title={e.title}>
              {e.title}
            </span>
          ))}
        </div>
        <div class="timeline">
          {d.hours.map((h) => (
            <Fragment key={h.leftPct}>
              <span class="tick" aria-hidden="true" style={{ left: `${h.leftPct}%` }} />
              <span class="tick-label" style={{ left: `${h.leftPct}%` }}>
                {h.label}
              </span>
            </Fragment>
          ))}
          {d.bars.map((b) => (
            <span
              key={b.id}
              class="bar"
              data-phase={b.phase}
              title={b.full}
              style={{ left: `${b.leftPct}%`, width: `${b.widthPct}%`, top: `${b.lane * 26}px` }}
            >
              {b.title}
            </span>
          ))}
          {d.nowPct != null && (
            <>
              <span class="now-line" aria-hidden="true" style={{ left: `${d.nowPct}%` }} />
              <span class="now-dot" aria-hidden="true" style={{ left: `${d.nowPct}%` }} />
            </>
          )}
          {d.timed.length === 0 && <span class="free">Free day</span>}
        </div>
      </div>
    </div>
  );
}
