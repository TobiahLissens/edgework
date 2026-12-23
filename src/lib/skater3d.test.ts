import { describe, expect, it } from 'vitest';
import { build } from '../skater3d/movement';

const clips = import.meta.glob('../skater3d/assets/s3d-clip-*.json', { import: 'default', eager: true });
const clip = (id: string) => clips[`../skater3d/assets/s3d-clip-${id}.json`];
const BLADE = [[0, -0.108, 0.152], [0, -0.124, 0.138], [0, -0.132, 0.02], [0, -0.122, -0.115]];
const HIGH = [0, 0.25, 0.31, 0.42, 0.52];

describe('3D jumps', () => {
  for (const jump of ['T', 'S', 'Lo', 'F', 'Lz', 'A']) {
    for (const turns of [1, 2, 3, 4]) {
      it(`${turns}${jump} turns the right amount and keeps its blades on the ice, for every call`, () => {
        const c = clip(jump + (jump === 'A' ? Math.min(2, turns) : turns > 2 ? 3 : 2));
        const edges = jump === 'F' || jump === 'Lz' ? [0, 0.4, 1] : [0];
        for (const wrongEdge of edges) for (const short of [0, 0.25, 0.38, 0.55]) {
          const m = build(c, { turns, height: HIGH[turns], short, wrongEdge });
          expect(m.airTurns).toBeLessThan(turns + 0.8 - short);
          let done = 0;
          for (let t = m.START; t <= m.END; t += 1 / 60) {
            const s = m.state(t);
            done = s.done;
            expect(Number.isFinite(s.x + s.z + s.pose.ha.L[1])).toBe(true);
            if (t > 0 && t < m.T) continue;
            const low = Math.min(...(['L', 'R'] as const).flatMap((k) => BLADE.map((q) => s.pose.an[k][1] + s.pose.boot[k].reduce((h, axis, i) => h + axis[1] * q[i], 0))));
            expect(low).toBeGreaterThan(-0.03);
            expect(low).toBeLessThan(0.04);
          }
          expect(Math.abs(done - (turns + (jump === 'A' ? 0.5 : 0)))).toBeLessThan(0.46);
        }
      });
    }
  }

  it('never moves a hand faster than a wrist can', () => {
    for (const id of ['T2', 'T3', 'S2', 'S3', 'Lo2', 'Lo3', 'F2', 'F3', 'Lz2', 'Lz3', 'A1', 'A2']) {
      const m = build(clip(id), { turns: Number(id.slice(-1)), height: HIGH[Number(id.slice(-1))] });
      for (const k of ['L', 'R'] as const) {
        let before: number[][] | undefined;
        for (let t = m.START; t <= m.END; t += 1 / 60) {
          const { palm, spine } = m.state(t).pose;
          const seen = palm[k].slice(0, 2).map((v) => spine[2].q.map((a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]));
          if (before) for (const [i, v] of seen.entries()) {
            const turned = Math.acos(Math.min(1, v.reduce((sum, x, c) => sum + x * before![i][c], 0))) * (180 / Math.PI) * 60;
            expect(turned, `${id} ${k} at ${t.toFixed(2)} s`).toBeLessThan(1250);
          }
          before = seen;
        }
      }
    }
  });
});
