import { render } from 'preact';
import { effect } from '@preact/signals';
import '@fontsource-variable/nunito';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource/dm-mono/400.css';
import './styles.css';
import { App } from './App';
import { initSettings, settings } from '../lib/settings';
import { themeVars } from '../lib/theme';
import { startMinuteClock } from '../lib/time';
import { initCalendar } from '../calendar/store';
import { initPhotos } from '../photos/engine';
import { refreshUploadList } from '../photos/uploads';

// Theme lives in CSS custom properties on <html>, so a settings change is a
// handful of style writes, not a re-render of every widget.
effect(() => {
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(themeVars(settings.value))) root.setProperty(k, v);
});

startMinuteClock();
render(<App />, document.getElementById('app')!);

// Everything below hydrates after first paint (which used local snapshots).
// Each step is isolated: one failing must not stop the others.
const safe = (name: string, p: Promise<unknown>) => p.catch((err) => console.error(`[init:${name}]`, err));
void safe('settings', initSettings()).then(() => safe('photos', initPhotos()));
void safe('calendar', initCalendar());
void safe('uploads', refreshUploadList());
