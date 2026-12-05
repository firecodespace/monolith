import { useState } from 'preact/hooks';
import { calendarState, connectCalendar, disconnectCalendar, syncCalendarNow } from '../calendar/store';
import { minuteNow } from '../lib/time';
import { ExternalIcon, GoogleMark } from '../ui/icons';
import { Panel } from './controls';

const DOCS = __REPO_URL__ ? `${__REPO_URL__}/blob/main/docs/GOOGLE_OWNER_SETUP.md` : null;

function ago(ts: number, now: number) {
  const m = Math.round((now - ts) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

export function CalendarPanel() {
  const st = calendarState.value;
  const now = minuteNow.value.getTime();
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <Panel title="Google Calendar">
      {st.kind === 'unconfigured' && (
        <p class="note">
          Google sign-in hasn't been set up for this copy yet, so the week strip has no events.{' '}
          {DOCS ? (
            <a href={DOCS} target="_blank" rel="noopener noreferrer">
              How to set it up <ExternalIcon />
            </a>
          ) : (
            'See docs/GOOGLE_OWNER_SETUP.md in the source.'
          )}
        </p>
      )}
      {st.kind === 'demo' && <p class="note">Showing sample events. Load the extension in Chrome to connect your calendar.</p>}

      {(st.kind === 'disconnected' || st.kind === 'connecting') && (
        <>
          <p class="note">Read-only access. Events are cached on this device and never leave it.</p>
          <button
            type="button"
            class="btn btn-google"
            disabled={st.kind === 'connecting'}
            onClick={async () => setMsg(await connectCalendar())}
          >
            <GoogleMark />
            {st.kind === 'connecting' ? 'Waiting for Google…' : 'Sign in with Google'}
          </button>
        </>
      )}

      {st.kind === 'connected' && (
        <>
          <div class="account">
            <GoogleMark />
            <div class="account-text">
              <span class="account-name">{st.account ?? 'Google account'}</span>
              <span class="account-meta">
                {st.syncing
                  ? 'Syncing…'
                  : st.error === 'reauth'
                    ? 'Access expired'
                    : st.error === 'offline'
                      ? `Offline · synced ${ago(st.fetchedAt, now)}`
                      : st.error
                        ? `Sync failed · ${ago(st.fetchedAt, now)}`
                        : `Synced ${ago(st.fetchedAt, now)}`}
              </span>
            </div>
          </div>
          <div class="btn-row">
            {st.error === 'reauth' ? (
              <button type="button" class="btn btn-small" onClick={async () => setMsg(await connectCalendar())}>
                Reconnect
              </button>
            ) : (
              <button type="button" class="btn btn-small" disabled={st.syncing} onClick={() => void syncCalendarNow()}>
                Sync now
              </button>
            )}
            <button type="button" class="btn btn-small" onClick={() => void disconnectCalendar()}>
              Disconnect
            </button>
          </div>
        </>
      )}
      {msg && <p class="note note-warn" role="status">{msg}</p>}
    </Panel>
  );
}
