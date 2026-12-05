import { signal } from '@preact/signals';

/**
 * "My uploads": images live in IndexedDB on this device (they're far too big
 * for chrome.storage). Large photos are downscaled to 3840px once, on import,
 * so every new tab decodes a reasonably sized JPEG.
 */
const DB = 'monolith';
const STORE = 'uploads';
const MAX_EDGE = 3840;
export const MAX_UPLOADS = 40;
const MAX_BYTES = 30 * 1024 * 1024;

export interface Upload {
  id: string;
  blob: Blob;
  name: string;
  width: number;
  height: number;
  addedAt: number;
}
export type UploadMeta = Omit<Upload, 'blob'> & { thumb: string };

let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}
function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const r = fn(d.transaction(STORE, mode).objectStore(STORE));
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      }),
  );
}

export const listUploads = () => tx<Upload[]>('readonly', (s) => s.getAll() as IDBRequest<Upload[]>);
export const getUpload = (id: string) => tx<Upload | undefined>('readonly', (s) => s.get(id) as IDBRequest<Upload | undefined>);
export const deleteUpload = async (id: string) => {
  await tx('readwrite', (s) => s.delete(id));
  await refreshUploadList();
};

async function normalizeImage(file: File): Promise<Omit<Upload, 'id' | 'name' | 'addedAt'>> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  if (scale === 1 && file.type === 'image/jpeg') {
    bmp.close();
    return { blob: file, width: w, height: h };
  }
  const c = new OffscreenCanvas(w, h);
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return { blob: await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 }), width: w, height: h };
}

export async function addUploads(files: FileList | File[]): Promise<{ added: number; skipped: string[] }> {
  const existing = await listUploads();
  const skipped: string[] = [];
  let added = 0;
  for (const file of Array.from(files)) {
    if (existing.length + added >= MAX_UPLOADS) {
      skipped.push(`${file.name} (limit of ${MAX_UPLOADS} photos)`);
      continue;
    }
    if (!file.type.startsWith('image/') || file.size > MAX_BYTES) {
      skipped.push(`${file.name} (not an image under 30 MB)`);
      continue;
    }
    try {
      const img = await normalizeImage(file);
      await tx('readwrite', (s) => s.put({ id: crypto.randomUUID(), name: file.name, addedAt: Date.now(), ...img }));
      added++;
    } catch {
      skipped.push(`${file.name} (couldn't be decoded)`);
    }
  }
  await refreshUploadList();
  return { added, skipped };
}

/** Upload list for the drawer, with small thumbnail object URLs. */
export const uploadList = signal<UploadMeta[]>([]);
let thumbs: string[] = [];
export async function refreshUploadList() {
  try {
    const all = (await listUploads()).sort((a, b) => a.addedAt - b.addedAt);
    thumbs.forEach(URL.revokeObjectURL);
    thumbs = [];
    uploadList.value = all.map(({ blob, ...meta }) => {
      const thumb = URL.createObjectURL(blob);
      thumbs.push(thumb);
      return { ...meta, thumb };
    });
  } catch (err) {
    console.warn('[uploads] list failed', err);
  }
}
