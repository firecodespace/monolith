#!/usr/bin/env node
/**
 * Google sign-in setup for the project OWNER (you only do this once).
 * Users of the repo never run this: they just build and click "Sign in with Google".
 *
 *   npm run setup                                    show the current state
 *   npm run setup -- --owner                         create the signing key, pin the shared extension ID
 *   npm run setup -- --owner --client-id=<id>        save the Chrome OAuth client ID
 *   npm run setup -- --owner --web-client-id=<id>    save the Web OAuth client ID (Edge, Brave, Arc…)
 *   npm run setup -- --owner --force                 replace an existing key (changes the ID: forks only!)
 *
 * Why: Google ties an OAuth client to one extension ID, and the ID comes from
 * the extension's public key. Committing the public key + client IDs in
 * monolith.config.json gives every copy built from this repo the same ID, so
 * one OAuth client serves everyone. None of these values are secret. The
 * private key stays in .keys/ (gitignored): back it up, it's what lets you
 * keep the same ID if you ever publish to the Chrome Web Store.
 */
import { createHash, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const keyFile = resolve(root, '.keys/monolith.pem');
const configFile = resolve(root, 'monolith.config.json');
const DOC = 'docs/GOOGLE_OWNER_SETUP.md';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3).trim();

/** Chrome extension ID: sha256 of the DER public key, first 32 hex chars mapped 0-f -> a-p. */
export function extensionId(publicKeyBase64) {
  const der = Buffer.from(publicKeyBase64, 'base64');
  const hex = createHash('sha256').update(der).digest('hex').slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

const CLIENT_ID = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/;

function readConfig() {
  try {
    return JSON.parse(readFileSync(configFile, 'utf8'));
  } catch {
    return {};
  }
}
function writeConfig(cfg) {
  const ordered = {
    $comment:
      'Shared, public build settings. Safe to commit: a public key and OAuth client IDs are not secrets. ' +
      'Filled in by the project owner with `npm run setup -- --owner`. See docs/GOOGLE_OWNER_SETUP.md.',
    extensionKey: cfg.extensionKey ?? '',
    googleClientId: cfg.googleClientId ?? '',
    googleWebClientId: cfg.googleWebClientId ?? '',
  };
  writeFileSync(configFile, JSON.stringify(ordered, null, 2) + '\n');
}
function fail(msg) {
  console.error(`\n${msg}\n`);
  process.exit(1);
}

const cfg = readConfig();

if (flag('owner')) {
  // 1. key → shared extension ID
  const force = flag('force');
  let pub;
  if (existsSync(keyFile)) {
    pub = createPublicKey(readFileSync(keyFile)).export({ type: 'spki', format: 'der' }).toString('base64');
    if (cfg.extensionKey && cfg.extensionKey !== pub && !force) {
      fail(
        'monolith.config.json already has a different key than .keys/monolith.pem.\n' +
          'If this is your fork and you want your own Google sign-in, re-run with --force\n' +
          '(that changes the extension ID; you will need your own OAuth clients).',
      );
    }
  } else if (cfg.extensionKey && !force) {
    if (!value('client-id') && !value('web-client-id')) {
      fail(
        'This repo already has a shared extension key, owned by whoever set it up.\n' +
          'You do not need to run setup: npm run build, load dist/, click "Sign in with Google".\n' +
          'Making an independent fork with your own Google project? Re-run with --force.',
      );
    }
  } else {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'der' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    mkdirSync(resolve(root, '.keys'), { recursive: true });
    writeFileSync(keyFile, privateKey, { mode: 0o600 });
    pub = Buffer.from(publicKey).toString('base64');
    console.log('Created .keys/monolith.pem (private, gitignored). Back it up somewhere safe.');
  }
  if (pub) cfg.extensionKey = pub;

  // 2. OAuth client IDs
  for (const [arg, key] of [['client-id', 'googleClientId'], ['web-client-id', 'googleWebClientId']]) {
    const v = value(arg);
    if (v === undefined) continue;
    if (v && !CLIENT_ID.test(v)) fail(`--${arg} doesn't look like an OAuth client ID (…apps.googleusercontent.com): ${v}`);
    cfg[key] = v;
  }
  writeConfig(cfg);
}

// Status
const id = cfg.extensionKey ? extensionId(cfg.extensionKey) : null;
const yes = (v) => (v ? `set (${v.slice(0, 18)}…)` : 'not set');
console.log(`
Shared Google sign-in (monolith.config.json)
  Extension ID:      ${id ?? 'not pinned'}
  Redirect URI:      ${id ? `https://${id}.chromiumapp.org/` : '-'}
  Chrome client:     ${yes(cfg.googleClientId)}
  Web client:        ${yes(cfg.googleWebClientId)}  (Edge, Brave, Arc; optional)
`);

if (!id) {
  console.log(`Not set up yet. Project owner: npm run setup -- --owner   (guide: ${DOC})`);
} else if (!cfg.googleClientId && !cfg.googleWebClientId) {
  console.log(`Next: create the OAuth client(s) for the ID above, then
  npm run setup -- --owner --client-id=<id> [--web-client-id=<id>]
Step by step: ${DOC}`);
} else {
  console.log(`Ready. Commit monolith.config.json, then everyone who builds this repo gets "Sign in with Google".
  git add monolith.config.json && git commit -m "Configure shared Google sign-in"`);
}
