import { describe, expect, it } from 'vitest';
import type { LibProgram } from './library';
import { assign, cumulative, findRuns, otsu, parseTes, timesFor, type Reading } from './autotime';

const prog = (rank: number, scores: number[]): LibProgram => ({
  ev: 'gpx2026', sh: 0, rank, name: 'S' + rank, nat: '', tot: 0, tes: 0, pcs: 0, ded: 0,
  els: scores.map((s, i) => [i % 2 ? 'CCoSp4' : '3A', '', 0, 0, 0, '', s])
});

/** Readings every 0.5 s: the box shows 0.00 from `from`, then each total from its time, until `to`. */
function skate(from: number, to: number, totals: [number, number][], noise = false): Reading[] {
  const out: Reading[] = [];
  for (let t = from; t <= to; t += 0.5) {
    let v = 0;
    for (const [at, total] of totals) if (t >= at) v = total;
    out.push([t, noise && Math.round(t * 2) % 37 === 0 ? 88.88 : v]);
  }
  return out;
}

describe('autotime', () => {
  it('reads a TES number from OCR text', () => {
    expect(parseTes('TES 45.67')).toBe(45.67);
    expect(parseTes(' 8,10 ')).toBe(8.1);
    expect(parseTes('TES')).toBeNull();
  });

  it('finds which skater is on the ice and when each score shows', () => {
    const a = prog(1, [11.2, 5.5, 14.07]);
    const b = prog(2, [9.0, 4.25, 12.5]);
    // b skates first, then a gap (kiss and cry, warm-up), then a. A misread now and then.
    const readings: Reading[] = [
      ...skate(100, 260, [[130, 9.0], [170, 13.25], [240, 25.75]], true),
      ...Array.from({ length: 200 }, (_, i): Reading => [261 + i * 0.5, null]),
      ...skate(400, 560, [[425, 11.2], [470, 16.7], [530, 30.77]], true)
    ];
    const runs = findRuns(readings);
    expect(runs).toHaveLength(2);
    const { found, missing, unclear } = assign(runs, [a, b]);
    expect(missing).toEqual([]);
    expect(unclear).toEqual([]);
    const ta = found.find((f) => f.p === a)!.times;
    expect(ta.start).toBe(398);
    expect(ta.end).toBe(560);
    // A misread at 425.5 s holds the first score back half a second.
    expect(ta.els!.map((e) => e[2])).toEqual([426, 470, 530]);
    // Estimated element times end before the score and never overlap.
    for (const [s, e, at] of ta.els!) expect(s < e && e < at!).toBe(true);
    expect(found.find((f) => f.p === b)!.times.els!.map((e) => e[2])).toEqual([130, 170, 241]); // misread at 240.5 s
  });

  it('falls back to the order of changes when a score was changed after review', () => {
    const a = prog(1, [10, 5, 7]);
    expect(cumulative(a)).toEqual([10, 15, 22]);
    // The live total showed 9.5 for the first element, later reviewed to 10.
    const runs = findRuns(skate(0, 200, [[20, 9.5], [60, 14.5], [150, 21.5]]));
    expect(timesFor(a, runs[0])!.els!.map((e) => e[2])).toEqual([20, 60, 150]);
  });

  it('splits gray values with Otsu', () => {
    const cut = otsu([...Array(50).fill(20), ...Array(50).fill(230)]);
    expect(cut).toBeGreaterThanOrEqual(20);
    expect(cut).toBeLessThan(230);
  });
});
