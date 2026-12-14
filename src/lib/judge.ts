// "You're the judge": score a player's marks against the real panel of a Grand Prix program.
// Pure functions only, so the game page and the tests share them.

import type { LibEl, LibProgram } from './library';

/** A hand-checked video of one program, keyed in videos.json by the program's `${ev}.${sh}.${rank}`. */
export interface JudgeVideo {
  /** YouTube video id. */
  id: string;
  /** The skater as on the score sheet, so a re-ranked sheet cannot attach the video to someone else. */
  name: string;
  /** Who uploaded it, for the record. */
  channel?: string;
  /** Does the broadcast show a live score box during the skate? Unknown counts as yes. */
  box?: boolean;
  /** Seconds into the video: where the skate starts, and where to stop before the kiss and cry. */
  start?: number;
  end?: number;
  /** Per element, in sheet order: [start, end, when its score appears on screen (score-box videos)]. */
  els?: [number, number, number?][];
  /** Timed by reading the live score box: element start and end are estimates. */
  auto?: boolean;
  /** When the video was checked, as an ISO date. */
  checked: string;
}

/** An official replay of a whole segment (or one group of it), keyed in videos.json by the sheet's `${ev}.${sh}`. */
export interface StreamVideo {
  id: string;
  title: string;
  /** "Group 1" when the segment is split over several videos. */
  label?: string;
  checked: string;
}

/**
 * `streams`: the official replays per segment. `videos`: per program, which replay and where in it the
 * skater is. A program is playable once it has a `videos` entry with a start.
 */
export interface VideoDb { updated: string; streams?: Record<string, StreamVideo[]>; videos: Record<string, JudgeVideo> }

export const sheetKey = (p: Pick<LibProgram, 'ev' | 'sh'>) => `${p.ev}.${p.sh}`;
export const streamsFor = (db: VideoDb | null | undefined, p: LibProgram): StreamVideo[] => db?.streams?.[sheetKey(p)] ?? [];
/** Can the game play this video: does it know where the skater starts? */
export const isPlayable = (v: JudgeVideo | undefined): v is JudgeVideo => !!v && v.start !== undefined;

export const programKey = (p: Pick<LibProgram, 'ev' | 'sh' | 'rank'>) => `${p.ev}.${p.sh}.${p.rank}`;

/** The video for a program, only if it is for the same skater. */
export function videoFor(db: VideoDb | null | undefined, p: LibProgram): JudgeVideo | undefined {
  const v = db?.videos[programKey(p)];
  return v && v.name === p.name ? v : undefined;
}

/** Is the video timed well enough to pause before each score and stop before the kiss and cry? */
export const isTimed = (v: JudgeVideo | undefined, n: number) =>
  !!v && v.end !== undefined && !!v.els && v.els.length === n && v.els.every((e) => e.length >= 2 && (v.box === false || e[2] !== undefined));

/** The code as the player sees it: the calls (q, <, <<, e, !, *) taken off each jump. "4Lzq+3T<" -> "4Lz+3T". */
export const cleanCode = (code: string) =>
  code.split('+').map((part) => part.replace(/(?<=[TSoFzAu])[q<!e*]+$/, '').replace(/<+$/, '')).join('+');

/** The marks a player can flag. */
export const FLAGS = ['F', 'q', '<', '<<', 'e', '!'] as const;
export type Flag = (typeof FLAGS)[number];

/** The technical panel's calls on an element, from the sheet's Info column and the code itself. */
export function callsOf(el: LibEl): Flag[] {
  const out = new Set<Flag>();
  for (const t of el[1].split(/\s+/)) if ((FLAGS as readonly string[]).includes(t)) out.add(t as Flag);
  // Some sheets leave Info empty and only mark the code.
  for (const part of el[0].split('+')) {
    if (/<<$|<<\*?$/.test(part)) out.add('<<');
    else if (/<\*?$/.test(part)) out.add('<');
    if (/q\*?$/.test(part.replace(/<+$/, ''))) out.add('q');
    if (/(F|Lz)e/.test(part)) out.add('e');
    if (/(F|Lz)!/.test(part)) out.add('!');
  }
  return FLAGS.filter((f) => out.has(f));
}

export const isJump = (code: string) => /^\d/.test(cleanCode(code));
/** Edge calls only exist on flips and Lutzes. */
export const hasEdge = (code: string) => /\d(F|Lz)(?![a-z])/.test(cleanCode(code));
/** Which flags make sense for an element. */
export function flagsFor(code: string): Flag[] {
  if (!isJump(code)) return ['F'];
  return hasEdge(code) ? [...FLAGS] : ['F', 'q', '<', '<<'];
}

/** Flags that cannot go together: picking one clears the others in its group. */
export function toggleFlag(on: Flag[], f: Flag): Flag[] {
  if (on.includes(f)) return on.filter((x) => x !== f);
  const rot: Flag[] = ['q', '<', '<<'], edge: Flag[] = ['e', '!'];
  const group = rot.includes(f) ? rot : edge.includes(f) ? edge : [f];
  return [...on.filter((x) => !group.includes(x)), f];
}

export const judgesOf = (el: LibEl) => el[5].split(/\s+/).map(Number).filter((n) => Number.isFinite(n));

/** Highest and lowest dropped, the rest averaged: how the panel's GOE is worked out. */
export function trimmedMean(marks: number[]): number {
  if (marks.length < 3) return marks.reduce((a, b) => a + b, 0) / Math.max(1, marks.length);
  const s = [...marks].sort((a, b) => a - b).slice(1, -1);
  return s.reduce((a, b) => a + b, 0) / s.length;
}

export type Persona = 'grandma' | 'coach' | 'tenth' | 'cocoa' | 'police' | 'dizzy' | 'commuter';
export const PERSONA_ICON: Record<Persona, string> = { grandma: '👵', coach: '⏰', tenth: '🪑', cocoa: '☕', police: '🚨', dizzy: '🌀', commuter: '🔁' };

export interface ElementResult {
  you: number;
  panel: number;
  diff: number;
  judges: number[];
  calls: Flag[];
  flagged: Flag[];
}

export interface JudgeResult {
  els: ElementResult[];
  /** Average distance from the panel, in GOE steps. */
  mad: number;
  /** Average signed difference: above (+) or below (−) the panel. */
  bias: number;
  closeness: number;
  /** You and each real judge, closest to the rest of the panel first. */
  ranking: { judge: number | null; d: number }[];
  /** Your place on that list, from 1. */
  place: number;
  within: number;
  persona: Persona;
  calls: { hit: number; miss: number; extra: number };
}

/** Score the player's GOE and flags against the panel. Every element must have a GOE. */
export function scoreJudge(els: LibEl[], goe: number[], flags: Flag[][]): JudgeResult {
  const res: ElementResult[] = els.map((el, i) => {
    const judges = judgesOf(el);
    const panel = trimmedMean(judges);
    return { you: goe[i], panel, diff: goe[i] - panel, judges, calls: callsOf(el), flagged: flags[i] ?? [] };
  });
  const n = Math.max(1, res.length);
  const mad = res.reduce((a, r) => a + Math.abs(r.diff), 0) / n;
  const bias = res.reduce((a, r) => a + r.diff, 0) / n;
  const sd = Math.sqrt(res.reduce((a, r) => a + (r.diff - bias) ** 2, 0) / n);
  const avg = (rs: ElementResult[]) => (rs.length ? rs.reduce((a, r) => a + r.diff, 0) / rs.length : 0);
  const jumps = res.filter((_, i) => isJump(els[i][0])), rest = res.filter((_, i) => !isJump(els[i][0]));
  const split = jumps.length && rest.length ? avg(jumps) - avg(rest) : 0;
  const persona: Persona = sd >= 1.1 ? 'cocoa' : bias >= 0.5 ? 'grandma' : bias <= -0.5 ? 'coach' : mad <= 0.5 ? 'tenth'
    : split <= -0.8 ? 'police' : split >= 0.8 ? 'dizzy' : 'commuter';

  // Each real judge against the trimmed mean of the others; you against the whole panel.
  const panelSize = Math.min(...res.map((r) => r.judges.length));
  const ranking: { judge: number | null; d: number }[] = [];
  for (let j = 0; j < panelSize; j++) {
    const d = res.reduce((a, r) => a + Math.abs(r.judges[j] - trimmedMean(r.judges.filter((_, k) => k !== j))), 0) / n;
    ranking.push({ judge: j + 1, d });
  }
  ranking.push({ judge: null, d: mad });
  ranking.sort((a, b) => a.d - b.d || (a.judge === null ? -1 : b.judge === null ? 1 : 0));

  let hit = 0, miss = 0, extra = 0;
  for (const r of res) {
    for (const c of r.calls) if (r.flagged.includes(c)) hit++; else miss++;
    for (const f of r.flagged) if (!r.calls.includes(f)) extra++;
  }
  return {
    els: res, mad, bias, closeness: Math.round(100 * Math.max(0, 1 - mad / 2.5)),
    ranking, place: ranking.findIndex((r) => r.judge === null) + 1,
    within: res.filter((r) => Math.abs(r.diff) <= 1).length, persona, calls: { hit, miss, extra }
  };
}

/** Where the game stops the video next: just before element i's score shows, else at its end. */
export function pauseAt(v: JudgeVideo, i: number): number | undefined {
  const e = v.els?.[i];
  if (!e) return undefined;
  return e[2] !== undefined ? e[2] - 1 : e[1];
}
