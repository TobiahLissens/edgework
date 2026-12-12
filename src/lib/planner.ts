import { useSyncExternalStore } from 'react';
import { EXAMPLES, halfway, lengthRule, normalise, score, totals, type Category, type Level, type ProgramItem, type Scored, type Segment } from './program';

/** One element (or, in a show, a free move) in a planned program. */
export interface PlanItem {
  id: string;
  code: string;
  grade: number;
  /** A show move with no ISU code and no score, such as "Spiral" or "Backflip". */
  free?: boolean;
  /** Start time in the music, in seconds. Unset: spread evenly. */
  t?: number;
  /** How long it lasts, in seconds. Unset: a typical length for its kind. */
  dur?: number;
  /** Place on the rink in metres: x along the 60 m length, y across the 30 m width, judges at y = 30. */
  x?: number;
  y?: number;
}

export interface Program {
  id: string;
  name: string;
  segment: Segment;
  level: Level;
  category: Category;
  /** Rules check on or off. Show programs never check rules. */
  rules: boolean;
  items: PlanItem[];
  /** The music's name and length. The file itself stays on this device. */
  music?: { name: string; duration: number };
  /** Beats per minute and the time of the first beat, for snapping. */
  bpm?: number;
  beat0?: number;
  created: number;
  updated: number;
}

export const RINK_W = 60;
export const RINK_H = 30;
const KEY = 'edgework.programs.v1';
const OLD_KEY = 'edgework.calculator.v1';
const BACKUP_KEY = 'edgework.lastBackup.v1';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function newItem(code: string, grade = 0, free = false): PlanItem {
  return { id: uid(), code: free ? code.trim() : normalise(code), grade, ...(free ? { free: true } : {}) };
}

export function blankProgram(segment: Segment, name: string, opts: Partial<Program> = {}): Program {
  const now = Date.now();
  return {
    id: uid(),
    name,
    segment,
    level: 'senior',
    category: 'women',
    rules: segment !== 'show',
    items: [],
    created: now,
    updated: now,
    ...opts
  };
}

export const SHOW_EXAMPLE: PlanItem[] = [
  newItem('Opening pose', 0, true),
  newItem('3T', 1),
  newItem('Spiral', 0, true),
  newItem('2A', 1),
  newItem('LSp4', 1),
  newItem('Ina Bauer', 0, true),
  newItem('StSq3', 1),
  newItem('3S', 0),
  newItem('Spread eagle', 0, true),
  newItem('CCoSp4', 1),
  newItem('Final pose', 0, true)
];

export function typicalItems(segment: Segment): PlanItem[] {
  if (segment === 'show') return SHOW_EXAMPLE.map((i) => ({ ...i, id: uid() }));
  return (EXAMPLES[segment] as ProgramItem[]).map((i) => newItem(i.code, i.grade));
}

// ---------- Store (localStorage, shared by every view) ----------

let cache: Program[] | null = null;
const listeners = new Set<() => void>();

function read(): Program[] {
  if (cache) return cache;
  cache = [];
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) cache = (JSON.parse(raw) as unknown[]).map(sanitize).filter((p): p is Program => !!p);
    else cache = migrate();
  } catch {
    /* no storage (pre-rendering, private mode) */
  }
  return cache;
}

/** Programs made in the old calculator become the first two programs. */
function migrate(): Program[] {
  const raw = localStorage.getItem(OLD_KEY);
  if (!raw) return [];
  try {
    const old = JSON.parse(raw) as { items?: Record<string, ProgramItem[]> };
    const out: Program[] = [];
    for (const seg of ['sp', 'fs'] as const) {
      const items = old.items?.[seg];
      if (items?.length) out.push(blankProgram(seg, seg === 'sp' ? 'Short program' : 'Free skate', { items: items.map((i) => newItem(i.code, i.grade)) }));
    }
    write(out);
    return out;
  } catch {
    return [];
  }
}

function write(list: Program[]) {
  cache = list;
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
}

const EMPTY: Program[] = [];
export function usePrograms(): Program[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function getProgram(id: string): Program | undefined {
  return read().find((p) => p.id === id);
}

export function saveProgram(p: Program) {
  const list = read();
  const next = { ...p, updated: Date.now() };
  write(list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? next : x)) : [next, ...list]);
}

export function deleteProgram(id: string) {
  write(read().filter((p) => p.id !== id));
}

/** Add programs from a file or link. Returns them as stored (an id already in use gets a new one). */
export function addPrograms(ps: Program[]): Program[] {
  const list = read();
  const ids = new Set(list.map((p) => p.id));
  const fresh = ps.map((p) => (ids.has(p.id) ? { ...p, id: uid() } : p));
  write([...fresh, ...list]);
  return fresh;
}

/** Restore a backup: programs with the same id are replaced, the rest added. */
export function restorePrograms(ps: Program[]) {
  const byId = new Map(read().map((p) => [p.id, p]));
  for (const p of ps) byId.set(p.id, p);
  write([...byId.values()].sort((a, b) => b.updated - a.updated));
}

export function lastBackup(): number | null {
  try {
    const v = Number(localStorage.getItem(BACKUP_KEY));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function markBackup() {
  try {
    localStorage.setItem(BACKUP_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

// ---------- Validation of stored, shared and imported programs ----------

const num = (v: unknown, lo: number, hi: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined;
const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' ? v.slice(0, max) : undefined);

export function sanitize(raw: unknown): Program | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const segment = (['sp', 'fs', 'show'] as const).find((s) => s === r.segment);
  if (!segment || !Array.isArray(r.items)) return null;
  const items: PlanItem[] = [];
  for (const it of r.items.slice(0, 60)) {
    if (!it || typeof it !== 'object') continue;
    const o = it as Record<string, unknown>;
    const code = str(o.code, 40)?.trim();
    if (!code) continue;
    const free = o.free === true;
    const item: PlanItem = { id: str(o.id, 24) || uid(), code: free ? code : normalise(code), grade: Math.round(num(o.grade, -5, 5) ?? 0) };
    if (free) item.free = true;
    const t = num(o.t, 0, 600), dur = num(o.dur, 1, 120), x = num(o.x, 0, RINK_W), y = num(o.y, 0, RINK_H);
    if (t !== undefined) item.t = t;
    if (dur !== undefined) item.dur = dur;
    if (x !== undefined && y !== undefined) Object.assign(item, { x, y });
    items.push(item);
  }
  const m = r.music as Record<string, unknown> | undefined;
  const duration = m ? num(m.duration, 1, 900) : undefined;
  const now = Date.now();
  return {
    id: str(r.id, 24) || uid(),
    name: str(r.name, 80)?.trim() || 'Program',
    segment,
    level: r.level === 'junior' ? 'junior' : 'senior',
    category: r.category === 'men' ? 'men' : 'women',
    rules: segment === 'show' ? false : r.rules !== false,
    items,
    ...(m && duration ? { music: { name: str(m.name, 120) || 'Music', duration } } : {}),
    ...(num(r.bpm, 30, 300) ? { bpm: num(r.bpm, 30, 300) } : {}),
    ...(num(r.beat0, 0, 60) !== undefined ? { beat0: num(r.beat0, 0, 60) } : {}),
    created: num(r.created, 0, 1e14) ?? now,
    updated: num(r.updated, 0, 1e14) ?? now
  };
}

// ---------- Timing and placement ----------

export type ItemKind = Scored['kind'] | 'move';

export function kindOf(item: PlanItem): ItemKind {
  return item.free ? 'move' : score(item).kind;
}

const DUR: Record<ItemKind, number> = { jump: 5, spin: 12, stsq: 40, chsq: 30, chsp: 10, unknown: 6, move: 6 };
export const durationOf = (item: PlanItem) => item.dur ?? DUR[kindOf(item)];

/** Length of the program: the music if there is any, else the nominal time for the segment. */
export function programLength(p: Program): number {
  return p.music?.duration ?? lengthRule(p.segment, p)?.nominal ?? 180;
}

/** Start time of each item: its own, or spread evenly through the program. */
export function startTimes(p: Program): number[] {
  const len = programLength(p);
  const n = p.items.length;
  return p.items.map((it, i) => it.t ?? Math.round(8 + (i * (len - 20)) / Math.max(1, n)));
}

/** Give every item its spread-out time, so later moves keep the rest in place. */
export function fixTimes(p: Program): Program {
  const ts = startTimes(p);
  return { ...p, items: p.items.map((it, i) => (it.t === undefined ? { ...it, t: ts[i] } : it)) };
}

/** Keep the list in the order the elements happen. */
export function sortByTime(p: Program): Program {
  const ts = startTimes(p);
  const order = p.items.map((it, i) => ({ it, t: ts[i], i })).sort((a, b) => a.t - b.t || a.i - b.i);
  return { ...p, items: order.map((o) => (o.it.t === undefined ? { ...o.it, t: o.t } : o.it)) };
}

/**
 * Move an element in the list. Times stay with their slots, so the element takes the time of
 * the place it moves to; its spot on the rink stays with it.
 */
export function moveItem(p: Program, from: number, to: number): Program {
  if (from === to || to < 0 || to >= p.items.length) return p;
  const ts = startTimes(p);
  const items = [...p.items];
  const [it] = items.splice(from, 1);
  items.splice(to, 0, it);
  const timed = p.items.some((i) => i.t !== undefined);
  return { ...p, items: timed ? items.map((x, i) => ({ ...x, t: ts[i] })) : items };
}

/** Default place on the rink: around an oval, in order. */
export function positions(p: Program): { x: number; y: number }[] {
  const n = p.items.length;
  return p.items.map((it, i) => {
    if (it.x !== undefined && it.y !== undefined) return { x: it.x, y: it.y };
    const a = Math.PI + (i / Math.max(1, n)) * Math.PI * 2;
    return { x: round1(30 + 21 * Math.cos(a)), y: round1(15 - 9 * Math.sin(a)) };
  });
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Snap a time to the nearest beat, when the tempo is known. */
export function snap(p: Program, t: number): number {
  if (!p.bpm) return Math.round(t);
  const beat = 60 / p.bpm;
  const b0 = p.beat0 ?? 0;
  return Math.max(0, round1(b0 + Math.round((t - b0) / beat) * beat));
}

// ---------- Files and links ----------

const FILE_FORMAT = 'edgework-program';
const BACKUP_FORMAT = 'edgework-backup';

export function programFile(p: Program): string {
  return JSON.stringify({ format: FILE_FORMAT, version: 1, program: p }, null, 2);
}

export function backupFile(ps: Program[]): string {
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, saved: new Date().toISOString(), programs: ps }, null, 2);
}

/** Programs from a downloaded program or backup file. */
export function parseFile(text: string): { programs: Program[]; backup: boolean } | null {
  try {
    const o = JSON.parse(text) as Record<string, unknown>;
    if (o.format === FILE_FORMAT) {
      const p = sanitize(o.program);
      return p ? { programs: [p], backup: false } : null;
    }
    if (o.format === BACKUP_FORMAT && Array.isArray(o.programs)) {
      return { programs: o.programs.slice(0, 500).map(sanitize).filter((p): p is Program => !!p), backup: true };
    }
  } catch {
    /* not JSON */
  }
  return null;
}

export function fileName(name: string, ext = '.edgework.json'): string {
  return (name.trim().replace(/[^\p{L}\p{N}\- ]+/gu, '').replace(/\s+/g, '-').slice(0, 60) || 'program') + ext;
}

export function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const b64url = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** The program packed into the part of a link after #: everything but the music, no server needed. */
export async function shareCode(p: Program): Promise<string> {
  const { id: _id, created: _c, updated: _u, ...rest } = p;
  const json = new TextEncoder().encode(JSON.stringify(rest));
  if (typeof CompressionStream !== 'undefined') return 'z' + b64url(await pipe(json, new CompressionStream('deflate-raw')));
  return 'j' + b64url(json);
}

export async function readShareCode(code: string): Promise<Program | null> {
  try {
    const bytes = code[0] === 'z' ? await pipe(unb64url(code.slice(1)), new DecompressionStream('deflate-raw')) : unb64url(code.slice(1));
    const p = sanitize(JSON.parse(new TextDecoder().decode(bytes)));
    return p ? { ...p, id: uid() } : null;
  } catch {
    return null;
  }
}

/** Technical score of a program, with the bonus for the last jump elements done in the second half. */
export function programTotals(p: Program) {
  const ts = startTimes(p);
  const rows = p.items.map((it, i) => ({ i, it })).filter((r) => !r.it.free);
  const scored = rows.map((r) => score(r.it));
  const tot = totals(scored, p.segment, rows.map((r) => ts[r.i]), halfway(p.segment, p));
  return { rows, scored, tot };
}
