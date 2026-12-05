import { useState } from 'preact/hooks';
import type { PhotoSource } from '../lib/settings';
import { apiKeys, hasBuiltInKey, photoStatus, requestProviderAccess, setApiKey } from '../photos/engine';
import { PROVIDERS } from '../photos/providers';
import { MAX_UPLOADS, addUploads, deleteUpload, uploadList } from '../photos/uploads';
import { ExternalIcon, PlusIcon, TrashIcon } from '../ui/icons';

/** Source-specific setup under the source picker: API keys or the uploads manager. */
export function PhotoSourceSetup({ source }: { source: PhotoSource }) {
  if (source === 'unsplash' || source === 'pexels') return <KeySetup id={source} />;
  if (source === 'uploads') return <Uploads />;
  return <p class="note">The photo bundled with the extension. Works offline.</p>;
}

function KeySetup({ id }: { id: 'unsplash' | 'pexels' }) {
  const p = PROVIDERS[id];
  const saved = apiKeys.value[id] ?? '';
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const value = draft ?? saved;
  const status = photoStatus.value;
  const builtIn = hasBuiltInKey(id);

  const save = async () => {
    setBusy(true);
    await requestProviderAccess(id); // inside the click: Chrome may show a permission prompt
    await setApiKey(id, value);
    setDraft(null);
    setBusy(false);
  };

  return (
    <div class="setup">
      <div class="key-row">
        <input
          class="input"
          type="password"
          autocomplete="off"
          spellcheck={false}
          placeholder={builtIn ? 'Using the key built into this copy' : `${p.label} API key`}
          aria-label={`${p.label} API key`}
          value={value}
          onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
        <button type="button" class="btn btn-small" disabled={busy || draft === null} onClick={save}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
      <p class="note">
        Free key, stored only in this browser.{' '}
        <a href={p.keyUrl} target="_blank" rel="noopener noreferrer">
          Get your {p.label} key <ExternalIcon />
        </a>
      </p>
      {status.kind !== 'ok' && <p class="note note-warn" role="status">{status.message}</p>}
    </div>
  );
}

function Uploads() {
  const list = uploadList.value;
  const [msg, setMsg] = useState<string | null>(null);
  const status = photoStatus.value;
  return (
    <div class="setup">
      <div class="uploads">
        {list.map((u) => (
          <div key={u.id} class="upload">
            <img src={u.thumb} alt={u.name} loading="lazy" />
            <button type="button" class="upload-remove" aria-label={`Remove ${u.name}`} onClick={() => void deleteUpload(u.id)}>
              <TrashIcon />
            </button>
          </div>
        ))}
        {list.length < MAX_UPLOADS && (
          <label class="upload upload-add">
            <PlusIcon />
            <span>Add</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={async (e) => {
                const input = e.target as HTMLInputElement;
                if (!input.files?.length) return;
                const { added, skipped } = await addUploads(input.files);
                input.value = '';
                setMsg(skipped.length ? `Added ${added}. Skipped: ${skipped.join(', ')}` : null);
              }}
            />
          </label>
        )}
      </div>
      <p class="note">Stored on this device only. Large photos are resized to 4K.</p>
      {msg && <p class="note note-warn">{msg}</p>}
      {!msg && status.kind === 'empty' && <p class="note">{status.message}</p>}
    </div>
  );
}
