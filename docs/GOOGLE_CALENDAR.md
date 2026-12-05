# Google Calendar

Open a new tab → **Customize** (top-right icon) → **Google Calendar** →
**Sign in with Google** → pick your account → **Allow**.

That's it. Your events appear in the week strip at the bottom.

## What you'll see from Google

Google shows a consent screen asking to let Monolith **view your calendars**.
That's the only access it gets: read-only, no changes, no email, no contacts.

If you see **"Google hasn't verified this app"**, the project's Google review is still
in progress. Click **Advanced → Go to Monolith** to continue. The access requested is
the same read-only calendar scope either way.

## How it works

- Events from every calendar ticked in Google Calendar's sidebar are shown (up to 12 calendars).
- They refresh every 15 minutes in the background, and when you open a tab after 5 minutes.
  **Sync now** in the drawer forces a refresh.
- Events are cached on your device so new tabs show them instantly, even offline.
- Nothing goes to a Monolith server; there isn't one. See [PRIVACY.md](../PRIVACY.md).

**Disconnect** in the drawer revokes access. You can also remove it any time at
<https://myaccount.google.com/permissions>.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "Google sign-in hasn't been set up for this copy" | The copy you built has no shared sign-in configured. Use the latest code from the main repository, or, if you run your own fork, follow [GOOGLE_OWNER_SETUP.md](GOOGLE_OWNER_SETUP.md). |
| "Access blocked: … has not completed the Google verification process" | The app is still in Google's testing mode, which only allows listed testers. Ask the project owner to add your account, or wait for the public release. |
| "Google hasn't verified this app" | Click **Advanced → Go to Monolith** (see above). |
| Signed in but no events | Make sure the calendars are ticked in Google Calendar's left sidebar, then **Sync now**. |
| Edge, Brave, Arc, Opera | Supported: a sign-in window opens instead of Chrome's built-in prompt. |
| `bad client id` / ID mismatch | You built with an `EXTENSION_KEY` in `.env.local` that overrides the shared one. Remove it (or set up your own client) and rebuild. |
