# Google sign-in: one-time setup for the project owner

**Users never do this.** This is for whoever owns the repository (or an independent
fork). You register Monolith with Google once; after that, everyone who builds or
downloads Monolith just clicks **Sign in with Google**.

How it works: Google ties an OAuth client to one extension ID, and a Chrome
extension's ID comes from its public key. Committing the public key and the client
IDs in [`monolith.config.json`](../monolith.config.json) gives every copy the same
ID, so your one client serves everyone. None of those values are secret. The
private key stays in `.keys/` and is never committed.

Time: about 15 minutes, plus waiting for Google's review (step 8).

---

## 1. Pin the extension ID

```bash
npm run setup -- --owner
```

It prints your **Extension ID** and **Redirect URI**, and writes the public key into
`monolith.config.json`. Back up `.keys/monolith.pem` (password manager, private
drive): it's the only way to keep this ID if you lose this folder.

## 2. Create a Google Cloud project

<https://console.cloud.google.com/> → project picker → **New project** → `Monolith` → **Create**.

## 3. Enable the Google Calendar API

**APIs & Services → Library** → **Google Calendar API** → **Enable**.

## 4. Consent screen

In **Google Auth Platform** (older consoles: *APIs & Services → OAuth consent screen*):

- **Branding:** app name `Monolith`, user support email, developer contact email.
  Homepage `https://github.com/<you>/<repo>` for now (see step 8 for verification).
- **Audience:** **External**.
- **Data access → Add or remove scopes:** tick
  `https://www.googleapis.com/auth/calendar.readonly` → **Update** → **Save**.

## 5. Create the OAuth clients

**Clients → Create client**, twice:

| Application type | Field | Value |
| --- | --- | --- |
| **Chrome extension** | Item ID | your Extension ID |
| **Web application** (for Edge, Brave, Arc, Opera) | Authorized redirect URIs | your Redirect URI, e.g. `https://abcd….chromiumapp.org/` (trailing slash included) |

Save both client IDs into the config:

```bash
npm run setup -- --owner --client-id=<chrome client id> --web-client-id=<web client id>
```

## 6. Commit and test

```bash
npm run build
```

Load `dist/` in `chrome://extensions` (check the card shows your Extension ID), open a
new tab → **Customize → Google Calendar → Sign in with Google**. Then:

```bash
git add monolith.config.json
git commit -m "Configure shared Google sign-in"
git push
```

From now on every clone and every release zip has working sign-in.

## 7. Let people in (Audience)

While the app is in **Testing**, only accounts listed under **Audience → Test users**
(max 100) can sign in; everyone else sees *"Access blocked"*. Add yourself and a few
friends to try it out.

When you're ready for anyone to use it: **Audience → Publish app** (status *In production*).
Until Google verifies the app (step 8), users see a **"Google hasn't verified this app"**
screen and must click **Advanced → Go to Monolith**, and there's a cap of 100 users.

## 8. Get verified (removes the warning and the cap)

`calendar.readonly` is a *sensitive* scope: verification is free and needs no security
audit, but Google reviews the app. You need:

1. **A homepage and privacy policy on a domain you own.** Easiest is GitHub Pages:
   repo **Settings → Pages → Deploy from a branch → `main` / root**. Then
   - homepage: `https://<you>.github.io/<repo>/` (renders the README)
   - privacy policy: `https://<you>.github.io/<repo>/PRIVACY.html` (renders `PRIVACY.md`)
2. **Verify that domain** in [Google Search Console](https://search.google.com/search-console)
   (URL-prefix property, HTML-tag method via the README is fine), and add it under
   **Branding → Authorized domains**. If Google won't accept the `github.io` address,
   use a custom domain for Pages.
3. **Update Branding** with the homepage and privacy-policy URLs.
4. **A short demo video** (unlisted YouTube is fine): open a new tab, Customize →
   Sign in with Google, show the consent screen with the scope, then events appearing
   in the week strip.
5. **Scope justification**, for example:
   > Monolith is a New Tab page that shows the user's upcoming events in a week strip.
   > It needs calendar.readonly to list the user's calendars and read event titles and
   > times. It never modifies calendars, and data stays on the user's device.
6. **Data access → Verification center → Submit**. Google replies by email; review
   usually takes a few days to a few weeks.

## Notes

- **Chrome Web Store:** if you publish there, the store assigns the listed item its own
  ID. Add one more *Chrome extension* client with that ID (and a Web client redirect for
  it); unpacked copies keep working with the existing ones.
- **Forks:** a fork shares your ID and sign-in automatically. A fork that wants its own
  Google project runs `npm run setup -- --owner --force` (new key, new ID) and repeats
  steps 2–8. Personal overrides without touching the config can go in `.env.local`
  (`EXTENSION_KEY`, `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_WEB_CLIENT_ID`).
- **Lost `.keys/monolith.pem`?** Existing copies keep working (the public key is in the
  config). You only need it to package a signed `.crx` with the same ID.
