# Contributing

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Setup

```bash
npm install
npm run dev      # http://localhost:5173/newtab.html
```

Before opening a pull request:

```bash
npm run typecheck
npm test
npm run build
```

CI runs the same three steps.

## Guidelines

- **Keep it light.** New runtime dependencies need a good reason; the whole page is ~20 kB of JS.
- **Never block first paint.** The New Tab must render from local state; network work happens after.
- **Treat storage and APIs as untrusted.** Validate in `normalize()` or the provider; fall back, don't throw.
- **Wrap new widgets in `<Boundary>`.**
- **Pure logic gets a test.** Layout, colour, time and settings code lives in plain functions with Vitest tests next to them.
- **No secrets in commits.** `.env.local`, `.keys/` and `*.pem` are gitignored; keep it that way.
- **MV3 rules:** no inline scripts, no remote code, no `eval`.

## Reporting bugs

Include the browser and version, what you expected, what happened, and any errors from
the page console (right-click the New Tab → Inspect → Console) or the service worker
(`chrome://extensions` → Monolith → *service worker*).
