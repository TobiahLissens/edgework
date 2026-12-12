// Music files stay on this device, in IndexedDB, keyed by program id. They are never uploaded or shared.

const DB = 'edgework';
const STORE = 'music';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const putMusic = (id: string, file: Blob) => tx('readwrite', (s) => s.put(file, id));
export const getMusic = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id)).catch(() => undefined);
export const deleteMusic = (id: string) => tx('readwrite', (s) => s.delete(id)).catch(() => undefined);

export async function copyMusic(from: string, to: string) {
  const blob = await getMusic(from);
  if (blob) await putMusic(to, blob);
}

/** Length of an audio file in seconds. */
export function audioDuration(blob: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(a.duration);
    };
    a.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read the audio file'));
    };
    a.src = url;
  });
}

/** Loudness per slice, 0 to 1, for drawing the waveform. */
export async function peaks(blob: Blob, n = 400): Promise<number[]> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return [];
  const ctx = new Ctx();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const data = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / n));
    const out: number[] = [];
    for (let i = 0; i < n; i++) {
      let m = 0;
      for (let k = i * step, end = Math.min(data.length, k + step); k < end; k += 8) m = Math.max(m, Math.abs(data[k]));
      out.push(m);
    }
    const top = Math.max(0.01, ...out);
    return out.map((v) => v / top);
  } catch {
    return [];
  } finally {
    ctx.close().catch(() => {});
  }
}
