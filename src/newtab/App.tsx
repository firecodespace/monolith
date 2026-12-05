import { useRef, useState } from 'preact/hooks';
import { settings } from '../lib/settings';
import { CustomizeDrawer } from '../drawer/CustomizeDrawer';
import { Boundary } from '../ui/Boundary';
import { SlidersIcon } from '../ui/icons';
import { Backdrop, Credit } from '../widgets/Backdrop';
import { Clock } from '../widgets/Clock';
import { DateBlock } from '../widgets/DateBlock';
import { WeekStrip } from '../widgets/WeekStrip';

export function App() {
  const s = settings.value;
  // dev only: ?drawer opens the drawer on load (screenshot testing)
  const [drawerOpen, setDrawerOpen] = useState(() => import.meta.env.DEV && new URLSearchParams(location.search).has('drawer'));
  const opener = useRef<HTMLButtonElement>(null);
  const { layout, widgets } = s;
  const showDate = widgets.date && layout === 'default';
  const compact = layout === 'compact';

  const closeDrawer = () => {
    setDrawerOpen(false);
    opener.current?.focus();
  };

  return (
    <div class="app" data-layout={layout}>
      <Boundary name="backdrop">
        <Backdrop />
      </Boundary>

      <div class="layout">
        <header class="top">
          <Boundary name="date">{showDate ? <DateBlock /> : <span />}</Boundary>
          <button
            ref={opener}
            type="button"
            class="icon-btn surface"
            aria-label="Customize"
            title="Customize"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <SlidersIcon />
          </button>
        </header>

        <main class="center">
          <Boundary name="clock">{widgets.clock && <Clock compact={compact} />}</Boundary>
        </main>

        <div class="credit-row">
          <Boundary name="credit">
            <Credit />
          </Boundary>
        </div>

        <Boundary name="calendar">{widgets.calendar && <WeekStrip rail={compact} />}</Boundary>
      </div>

      <Boundary name="drawer">
        <CustomizeDrawer open={drawerOpen} onClose={closeDrawer} />
      </Boundary>
    </div>
  );
}
