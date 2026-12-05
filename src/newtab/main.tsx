import { render } from 'preact';
import { effect } from '@preact/signals';
import '@fontsource-variable/nunito';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource/dm-mono/400.css';
import './styles.css';
import { App } from './App';
import { initSettings, settings, updateSettings } from '../lib/settings';
import { themeVars } from '../lib/theme';
import { startMinuteClock } from '../lib/time';
import { initCalendar } from '../calendar/store';
import { initPhotos } from '../photos/engine';
import { effectiveAccent, initAutoColor } from '../photos/autoColor';
import { refreshUploadList } from '../photos/uploads';

// Theme lives in CSS custom properties on <html>, so a settings change is a
// handful of style writes, not a re-render of every widget.
effect(() => {
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(themeVars(settings.value, effectiveAccent(settings.value)))) root.setProperty(k, v);
});

// Dev only: ?settings={...json} patches settings, for screenshot testing of each style.
if (import.meta.env.DEV) {
  const patch = new URLSearchParams(location.search).get('settings');
  if (patch) {
    try {
      const p = JSON.parse(patch);
      updateSettings((s) => ({ ...s, ...p, clock: { ...s.clock, ...p.clock }, photo: { ...s.photo, ...p.photo } }));
    } catch (err) {
      console.warn('bad ?settings', err);
    }
  }
}

startMinuteClock();
render(<App />, document.getElementById('app')!);

// Everything below hydrates after first paint (which used local snapshots).
// Each step is isolated: one failing must not stop the others.
const safe = (name: string, p: Promise<unknown>) => p.catch((err) => console.error(`[init:${name}]`, err));
void safe('settings', initSettings()).then(() => safe('photos', initPhotos()));
void safe('calendar', initCalendar());
void safe('uploads', refreshUploadList());
try {
  initAutoColor();
} catch (err) {
  console.error('[init:auto-colour]', err);
}
