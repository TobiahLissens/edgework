import { LIBRARY_DIR } from './library';

const base = `${import.meta.env.BASE_URL}${LIBRARY_DIR}/`;
const cache = new Map<string, Promise<unknown>>();

/** Fetch a library file once per page load; a failed fetch is forgotten so it can be retried. */
export function loadLib<T>(file: string): Promise<T> {
  let p = cache.get(file);
  if (!p) {
    p = fetch(base + file).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p as Promise<T>;
}

export const clearLibCache = () => cache.clear();

/** Grand Prix events run in autumn: gpcan2026 is in the 2026-27 season. */
export function seasonOfEvent(ev: string): string | undefined {
  const y = Number(ev.match(/(\d{4})$/)?.[1]);
  return y ? `${y}-${String(y + 1).slice(2)}` : undefined;
}

export type Load<T> = { kind: 'loading' } | { kind: 'error' } | { kind: 'ok'; data: T };
