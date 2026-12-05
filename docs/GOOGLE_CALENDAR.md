# Connect Google Calendar

Monolith reads your calendar directly from Google in your browser (read-only).
There is no Monolith server. To make that possible, Google needs an **OAuth
client** that belongs to *you* and is tied to *your* copy of the extension.
It's free and takes about 10 minutes, once.

## 0. Pin your extension ID

```bash
npm run setup
```

This prints your **extension ID** and **redirect URI**. Keep the terminal open.
(It also creates `.keys/monolith.pem`. Back it up: it keeps the same ID on any computer.)

## 1. Create a Google Cloud project

1. Go to <https://console.cloud.google.com/> and sign in.
2. Project picker (top left) → **New project** → name it `Monolith` → **Create**.

## 2. Enable the Calendar API

**APIs & Services → Library** → search **Google Calendar API** → **Enable**.

## 3. Configure the consent screen

**Google Auth Platform** (or *APIs & Services → OAuth consent screen*):

1. **Branding:** app name `Monolith`, your email as support and developer contact.
2. **Audience:** user type **External**. Leave it in **Testing** and, under **Test users**,
   add the Google account(s) whose calendar you want to see (up to 100).
3. **Data access:** **Add or remove scopes** → tick
   `https://www.googleapis.com/auth/calendar.readonly` → **Update** → **Save**.

> Testing mode is fine for personal use. You don't need Google verification unless you
> publish your copy for other people.

## 4. Create the OAuth client (Chrome)

**Clients → Create client**:

- **Application type:** Chrome extension
- **Item ID:** your extension ID from step 0

Copy the **Client ID** (ends in `.apps.googleusercontent.com`) into `.env.local`:

```ini
VITE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
```

## 5. (Optional) Edge, Brave, Arc, Opera

These browsers don't support Chrome's built-in Google sign-in, so Monolith falls back
to a standard OAuth pop-up, which needs a second client:

**Clients → Create client** → **Web application** → **Authorized redirect URIs** →
add your redirect URI from step 0 (`https://<extension-id>.chromiumapp.org/`).

```ini
VITE_GOOGLE_WEB_CLIENT_ID=1234567890-xyz.apps.googleusercontent.com
```

You can set both; Chrome uses the first, other browsers the second.

## 6. Build and connect

```bash
npm run build
```

Reload the extension on `chrome://extensions`, open a new tab → **Customize** →
**Google Calendar** → **Sign in with Google**.

Events from every calendar you have ticked in Google Calendar are shown (up to 12
calendars). They refresh every 15 minutes in the background and whenever you
open a tab after 5 minutes; **Sync now** forces it.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| No "Sign in with Google" button | The build has no client ID. Check `.env.local`, rebuild, reload the extension. |
| `bad client id` / `invalid_client` | The client's Item ID doesn't match the ID on your extension card. Run `npm run setup` (without `--force`), rebuild, and compare. |
| `Access blocked: app has not completed verification` | Add your account under **Audience → Test users**. |
| `redirect_uri_mismatch` (Edge/Brave) | The Web client's redirect URI must be exactly `https://<id>.chromiumapp.org/`, trailing slash included. |
| Signed in but no events | Check the calendars are ticked in Google Calendar's left sidebar, then **Sync now**. |
| Extension ID changed | You ran `setup --force` or lost `.keys/`. Update the Item ID / redirect URI in Google Cloud, or restore the old key. |

## What Monolith can access

Only `calendar.readonly`: event titles, times and colours of calendars you can see.
It cannot create, change or delete anything. The token stays in your browser.
**Disconnect** in the drawer revokes it; you can also remove access at
<https://myaccount.google.com/permissions>.
