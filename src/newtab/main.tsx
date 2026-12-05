import { render } from 'preact';
import { effect } from '@preact/signals';
import '@fontsource-variable/nunito';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource/dm-mono/400.css';
import '@fontsource/dm-mono/500.css';
import './styles.css';
import { App } from './App';
import { initSettings, settings } from '../lib/settings';
import { themeVars } from '../lib/theme';
import { initTimer } from '../lib/timerStore';
import { startMinuteClock } from '../lib/time';
import { refreshCalendar } from '../calendar/store';

// Theme lives in CSS custom properties on <html>, so a settings change is a
// handful of style writes, not a re-render of every widget.
effect(() => {
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(themeVars(settings.value))) root.setProperty(k, v);
});

startMinuteClock();
render(<App />, document.getElementById('app')!);

// Hydrate from chrome.storage after first paint (first paint uses the local snapshot).
void initSettings();
void initTimer();
void refreshCalendar();
