import { useRef, useState } from 'preact/hooks';
import { settings } from '../lib/settings';
import { CustomizeDrawer } from '../drawer/CustomizeDrawer';
import { Clock } from '../widgets/Clock';
import { FocusTab } from '../widgets/FocusTab';
import { WeekStrip } from '../widgets/WeekStrip';
import { RefreshIcon, SlidersIcon } from '../ui/icons';
import fallbackPhoto from '../assets/mountain-wall.jpg';

export function App() {
  const s = settings.value;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  const closeDrawer = () => {
    setDrawerOpen(false);
    opener.current?.focus();
  };

  return (
    <div class="app" data-layout={s.layout}>
      <div class="backdrop" aria-hidden="true">
        <img src={fallbackPhoto} alt="" decoding="async" fetchpriority="high" />
        <div class="scrim" />
        <div class="dim" />
      </div>

      <div class="layout">
        <header class="top">
          {s.widgets.timer ? <FocusTab /> : <span />}
          <div class="top-actions">
            <button
              type="button"
              class="icon-btn surface"
              aria-label="Next background photo"
              title="Photo sources arrive in the next milestone"
              disabled
            >
              <RefreshIcon />
            </button>
            <button
              ref={opener}
              type="button"
              class="customize-btn surface"
              aria-label="Open customize menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <SlidersIcon />
              Customize
            </button>
          </div>
        </header>

        <main class="center">{s.widgets.clock && <Clock />}</main>

        {s.widgets.calendar && <WeekStrip />}
      </div>

      <CustomizeDrawer open={drawerOpen} onClose={closeDrawer} />
    </div>
  );
}
