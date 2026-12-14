// Timing a segment replay from its live TES box. The broadcast shows a running TES total that goes up as
// each element is scored; the score sheet gives every element's panel score, so the totals to expect are
// known. Readings of that number over the video's time tell which skater is on the ice, when each
// element's score appears, and where the skate starts and stops. Pure functions, shared with the tests.

import type { LibProgram } from './library';
import type { JudgeVideo } from './judge';

/** [seconds into the video, the number read or null when there is none]. */
export type Reading = [number, number | null];

export interface Run {
  /** First and last time the box was read in this stretch. */
  start: number;
  end: number;
  /** Each new value and when it first held steady. */
  seen: [number, number][];
}

const TOL = 0.015;

/** "TES 45.67" -> 45.67. */
export function parseTes(text: string): number | null {
  const m = text.replace(/\s+/g, '').match(/(\d{1,3})[.,](\d{2})/);
  return m ? Math.round((Number(m[1]) + Number(m[2]) / 100) * 100) / 100 : null;
}

/**
 * Stretches where the live box is on screen. A value counts once it is read `stable` times in a row;
 * a gap of `gap` seconds without one ends the stretch.
 */
export function findRuns(readings: Reading[], stable = 2, gap = 25): Run[] {
  const sorted = [...readings].sort((a, b) => a[0] - b[0]);
  // Every reading of a value that has held steady: [when it first showed, now, value].
  const steady: [number, number, number][] = [];
  let streak: Reading[] = [];
  for (const r of sorted) {
    if (streak.length && streak[streak.length - 1][1] === r[1]) streak.push(r);
    else streak = [r];
    if (r[1] !== null && streak.length >= stable) steady.push([streak[0][0], r[0], r[1]]);
  }
  const runs: Run[] = [];
  let cur: [number, number, number][] = [];
  const close = () => {
    if (!cur.length) return;
    const seen: [number, number][] = [];
    for (const [first, , v] of cur) if (!seen.length || seen[seen.length - 1][1] !== v) seen.push([first, v]);
    runs.push({ start: cur[0][0], end: cur[cur.length - 1][1], seen });
    cur = [];
  };
  for (const s of steady) {
    if (cur.length && s[1] - cur[cur.length - 1][1] > gap) close();
    cur.push(s);
  }
  close();
  return runs;
}

/** The running TES after each element: el1, el1+el2, ... */
export function cumulative(p: LibProgram): number[] {
  let tot = 0;
  return p.els.map((el) => (tot = Math.round((tot + el[6]) * 100) / 100));
}

/** How well a stretch fits a program: expected totals that were seen, plus one if the final total matches. */
export function fit(run: Run, cum: number[]): number {
  const vals = run.seen.map(([, v]) => v);
  const hits = cum.filter((c) => vals.some((v) => Math.abs(v - c) <= TOL)).length;
  return hits + (vals.length && cum.length && Math.abs(Math.max(...vals) - cum[cum.length - 1]) <= TOL ? 1 : 0);
}

const LEAD = 2, LAG = 3;
const duration = (code: string) =>
  /^\d/.test(code) ? 3 + 2.5 * (code.split('+').length - 1) : code.includes('StSq') ? 35 : code.includes('ChSq') ? 25 : 12;
const r1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Times for one program from its stretch: start, stop and per element [start, end, score shown].
 * Score times are read; element start and end are estimated back from them. Null if they don't line up.
 */
export function timesFor(p: LibProgram, run: Run): Pick<JudgeVideo, 'start' | 'end' | 'els'> | null {
  const cum = cumulative(p);
  let after = run.start;
  let at: (number | undefined)[] = cum.map((c) => {
    const hit = run.seen.find(([t, v]) => t >= after && Math.abs(v - c) <= TOL);
    if (hit) after = hit[0];
    return hit?.[0];
  });
  if (at.some((t) => t === undefined)) {
    // A score changed after a review: use the order of the changes if their count fits.
    const changes = run.seen.filter(([, v]) => v > 0).map(([t]) => t);
    if (changes.length !== cum.length) return null;
    at = changes;
  }
  let prev = run.start;
  const els = p.els.map((el, i) => {
    const score = at[i]!;
    const end = Math.max(prev + 1, score - LAG);
    const start = Math.max(prev, end - duration(el[0]));
    prev = score;
    return [r1(start), r1(end), r1(score)] as [number, number, number];
  });
  return { start: r1(Math.max(0, run.start - LEAD)), end: r1(run.end), els };
}

export interface AutoResult { key: string; p: LibProgram; times: NonNullable<ReturnType<typeof timesFor>> }

/** Pair stretches with the segment's programs, best fits first, each used once. */
export function assign(runs: Run[], programs: LibProgram[]): { found: AutoResult[]; missing: LibProgram[]; unclear: LibProgram[] } {
  const cums = programs.map(cumulative);
  const pairs: { s: number; i: number; j: number }[] = [];
  runs.forEach((r, i) => programs.forEach((_, j) => pairs.push({ s: fit(r, cums[j]), i, j })));
  pairs.sort((a, b) => b.s - a.s);
  const usedR = new Set<number>(), usedP = new Set<number>();
  const found: AutoResult[] = [], unclear: LibProgram[] = [];
  for (const { s, i, j } of pairs) {
    const p = programs[j];
    if (usedR.has(i) || usedP.has(j) || s < Math.max(2, Math.floor(p.els.length / 2))) continue;
    usedR.add(i);
    usedP.add(j);
    const times = timesFor(p, runs[i]);
    if (times) found.push({ key: `${p.ev}.${p.sh}.${p.rank}`, p, times });
    else unclear.push(p);
  }
  return { found, unclear, missing: programs.filter((_, j) => !usedP.has(j)) };
}

/** Otsu's threshold for 8-bit gray values: the cut that best splits text from background. */
export function otsu(gray: Uint8ClampedArray | number[]): number {
  const hist = new Array(256).fill(0);
  for (const g of gray) hist[g]++;
  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, cut = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; cut = i; }
  }
  return cut;
}
