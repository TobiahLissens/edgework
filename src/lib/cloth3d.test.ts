import { describe, expect, it } from 'vitest';
import { bake, KEEP, outside, SKIRT, TAIL, type Baked, type Frame, type Solids } from '../skater3d/cloth';
import { build, type Vec } from '../skater3d/movement';

const clips = import.meta.glob('../skater3d/assets/s3d-clip-*.json', { import: 'default', eager: true });
const { NA, NS, L } = SKIRT;
const n = NA * (NS + 1);
const HIGH = [0, 0.25, 0.31, 0.42];
const TIE: Vec = [0, 0.09, -0.09];
const WAY: Vec = [0, 0.387, -0.922];

/** A plain stand-in for her body around the real recorded movement: round hips, legs, trunk and head. */
function body(id: string) {
  const turns = Number(id.slice(-1));
  const m = build(clips[`../skater3d/assets/s3d-clip-${id}.json`], { turns, height: HIGH[turns] });
  const pose = (t: number): Solids => {
    const s = m.state(t);
    const p = s.pose;
    const at = ([x, y, z]: number[]) => [x + s.x, y, z + s.z];
    const mid = [0, 1, 2].map((c) => (p.kn.L[c] * 0 + p.spine[0].p[c]));
    const hips: Frame = { o: at(mid.map((v, c) => v + 0.09 * p.spine[0].q[1][c])), q: p.spine[0].q };
    const head: Frame = { o: at(p.spine[4].p.map((v, c) => v + 0.07 * p.spine[4].q[1][c])), q: p.spine[4].q };
    const waist = new Float32Array(NA * 3);
    for (let a = 0; a < NA; a++) { const g = (a / NA) * 2 * Math.PI; outside(hips, [0.15 * Math.sin(g), 0, 0.12 * Math.cos(g)], 0, waist, a * 3); }
    const hip = (x: number) => { const o = [0, 0, 0]; outside(hips, [x, -0.1, 0], 0, o, 0); return o; };
    return {
      waist, hips, head,
      legs: [[...hip(0.09), ...at(p.kn.L), 0.09, 0.06], [...hip(-0.09), ...at(p.kn.R), 0.09, 0.06]],
      trunk: [[...at(p.spine[2].p), ...at(p.spine[3].p), 0.1, 0.09]],
      skull: [[...head.o, ...head.o.map((v, c) => v + 0.03 * p.spine[4].q[2][c]), 0.088, 0.086]],
    };
  };
  return { m, pose };
}
function run(id: string): Baked & { pose: (t: number) => Solids; START: number; T: number } {
  const { m, pose } = body(id);
  const job = bake(pose, m.START, m.END, { girth: () => 0.1, tie: TIE, way: WAY });
  let r = job.next();
  while (!r.done) r = job.next();
  return { ...r.value, pose, START: m.START, T: m.T };
}

describe('skirt and ponytail', () => {
  for (const id of ['T3', 'S2', 'Lo3', 'F3', 'Lz3', 'A1', 'A2']) {
    it(`${id}: stays whole, off her legs, and calm`, () => {
      const b = run(id);
      expect(b.resets).toBe(0);
      expect(b.skirt.every(Number.isFinite) && b.tail.every(Number.isFinite)).toBe(true);
      let longest = 0, inside = 0, seen = 0, shake = 0, hair = 0;
      const w = [0, 0, 0];
      for (let f = 0; f < b.frames; f++) {
        const s = b.pose(b.START + f / KEEP);
        for (let a = 0; a < NA; a++) {
          let len = 0;
          for (let r = 1; r <= NS; r++) {
            const i = (f * n + r * NA + a) * 3, up = i - NA * 3;
            len += Math.hypot(b.skirt[i] - b.skirt[up], b.skirt[i + 1] - b.skirt[up + 1], b.skirt[i + 2] - b.skirt[up + 2]);
            outside(s.hips, b.skirt, i, w, 0);
            for (const c of s.legs) {
              const d = [0, 1, 2].map((k) => c[k + 3] - c[k]), u = Math.min(1, Math.max(0, d.reduce((q, v, k) => q + v * (w[k] - c[k]), 0) / d.reduce((q, v) => q + v * v, 0)));
              const gap = Math.hypot(...[0, 1, 2].map((k) => w[k] - c[k] - u * d[k])) - (c[6] + (c[7] - c[6]) * u);
              seen++;
              if (gap < -0.006) inside++;
            }
          }
          longest = Math.max(longest, len);
        }
        // Trembling shows as a point that jumps out and straight back
        if (f > 1) for (let i = NA; i < n; i += 7) { const q = (k: number, c: number) => b.skirt[((f - k) * n + i) * 3 + c]; const e = Math.hypot(...[0, 1, 2].map((c) => q(0, c) - 2 * q(1, c) + q(2, c))); shake += e; }
        for (let k = 0; k < TAIL.K; k++) for (let j = 1; j < TAIL.N; j++) { const i = (f * TAIL.K * TAIL.N + k * TAIL.N + j) * 3; hair = Math.max(hair, Math.hypot(b.tail[i] - b.tail[i - 3], b.tail[i + 1] - b.tail[i - 2], b.tail[i + 2] - b.tail[i - 1]) / (TAIL.L / (TAIL.N - 1))); }
      }
      const calm = shake / (b.frames * Math.ceil((n - NA) / 7));
      expect(longest).toBeLessThan(L * 1.25);
      expect(inside / seen).toBeLessThan(0.005);
      expect(calm).toBeLessThan(0.006);
      expect(hair).toBeLessThan(1.5);
    });
  }

  it('gives the same picture every time', () => {
    const a = run('T2'), b = run('T2');
    expect(a.skirt).toEqual(b.skirt);
    expect(a.tail).toEqual(b.tail);
  });
});
