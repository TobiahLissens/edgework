import { describe, expect, it } from 'vitest';
import { buildProgram, reads, type SkatedItem } from '../skater3d/program';

const clips = import.meta.glob('../skater3d/assets/s3d-clip-*.json', { import: 'default', eager: true });
const clip = async (id: string) => clips[`../skater3d/assets/s3d-clip-${id}.json`];
const DUR: Record<string, number> = { jump: 5, spin: 12, steps: 30, spiral: 12, eagle: 6, glide: 6 };
const cache = new Map();

/** Elements spread over the music and round the rink, the way the planner does it when nothing is set. */
const plan = (codes: string[], length: number): SkatedItem[] => codes.map((code, i) => {
  const a = Math.PI + (i / codes.length) * Math.PI * 2, free = code === code.toLowerCase();
  return { id: String(i), code, free, t: Math.round(8 + (i * (length - 20)) / codes.length), dur: DUR[reads(code, free).kind], x: 21 * Math.cos(a), z: -9 * Math.sin(a) };
});

const PROGRAMS: Record<string, [string[], number, number?]> = {
  'a short program': [['3Lz+3T', 'FSSp4', '3F', '2A', 'CCSp4', 'StSq4', 'CCoSp4'], 160, 120],
  'a free skate': [['3Lz+3T', '2A', '3F', 'FCSp4', '3Lo', 'StSq3', '3Lz', '3S+Eu+3S', 'CCoSp4', 'ChSq1', '3F+2A', 'LSp4'], 240],
  'a show': [['spiral', '2A', 'spread eagle', 'LSp2', 'wave to the crowd'], 100],
  'a plan that is far too tight': [['4T', '3Lo+2T+2Lo', '3A', 'USp1', '2S', 'StSq1', '3Lz<', '3Fe', 'CoSp2'], 60],
  'every kind of spin': [['FCSp4', 'CSSp2', 'FCCoSp4', 'CLSp4', 'FUSp1', 'ina bauer', 'CCSp3', 'ChSq1'], 140],
  'no elements at all': [[], 60]
};

describe('a whole program in 3D', () => {
  for (const [name, [codes, length, bpm]] of Object.entries(PROGRAMS)) {
    it(`${name}: stays on the rink, on the ice, and never jumps from one place to another`, async () => {
      const items = plan(codes, length);
      const p = await buildProgram({ items, length, bpm, clip, high: [0, 0.25, 0.31, 0.42, 0.52], cache });
      expect(p.END).toBeGreaterThanOrEqual(length);
      let before: number[] | undefined;
      const joints = ['an', 'kn', 'ha', 'el'] as const;
      for (let t = 0; t <= p.END; t += 1 / 30) {
        const s = p.state(t);
        expect(Math.abs(s.x), `x at ${t.toFixed(1)}`).toBeLessThan(30);
        expect(Math.abs(s.z), `z at ${t.toFixed(1)}`).toBeLessThan(15);
        const now = joints.flatMap((j) => (['L', 'R'] as const).flatMap((k) => [s.pose[j][k][0] + s.x, s.pose[j][k][1], s.pose[j][k][2] + s.z]));
        // Even a hand or a skate in a fast jump stays under 20 metres a second
        if (before) for (let i = 0; i < now.length; i += 3) expect(Math.hypot(now[i] - before[i], now[i + 1] - before[i + 1], now[i + 2] - before[i + 2]) * 30, `joint ${i / 3} at ${t.toFixed(2)}`).toBeLessThan(20);
        before = now;
        const flying = p.takeoffs.some((a, i) => t > a - 0.1 && t < p.landings[i] + 0.1) || codes.some((c) => c.includes('Eu'));
        if (!flying) expect(Math.min(s.pose.an.L[1], s.pose.an.R[1]), `feet at ${t.toFixed(2)}`).toBeLessThan(0.24);
      }
    }, 30000);
  }

  it('takes off when it was planned, when there is time', async () => {
    const items = plan(PROGRAMS['a short program'][0], 160);
    const p = await buildProgram({ items, length: 160, clip, high: [0, 0.25, 0.31, 0.42, 0.52], cache });
    expect(p.late).toEqual([]);
    for (const i of items) if (reads(i.code).kind === 'jump') expect(p.takeoffs).toContain(i.t);
  }, 30000);

  it('flies into a flying spin and changes foot when the code says so', async () => {
    const down = async (code: string) => {
      const p = await buildProgram({ items: [{ id: 'a', code, t: 15, dur: 14, x: 0, z: 0 }], length: 45, clip, high: [0, 0.25, 0.31, 0.42, 0.52], cache });
      const e = p.placed[0], feet: string[] = [];
      for (let t = e.at + 2.2; t < e.b - 3; t += 0.2) { const L = !!p.touch(t, 'L'), R = !!p.touch(t, 'R'), f = L === R ? '' : L ? 'L' : 'R'; if (f && feet[feet.length - 1] !== f) feet.push(f); }
      return [p.takeoffs.length, feet.join('')];
    };
    expect(await down('CSp3')).toEqual([0, 'L']);
    expect(await down('FCSp3')).toEqual([1, 'R']);
    expect(await down('CCoSp4')).toEqual([0, 'LR']);
    expect(await down('FCCoSp4')).toEqual([1, 'RL']);
  }, 30000);

  it('crosses the outside foot in front, forwards and backwards', async () => {
    const items = plan(PROGRAMS['a free skate'][0], 240);
    const p = await buildProgram({ items, length: 240, clip, high: [0, 0.25, 0.31, 0.42, 0.52], cache });
    const runs = p.steps.filter((s) => s.hold === 'cross');
    expect(runs.some((s) => s.back)).toBe(true);
    expect(runs.some((s) => !s.back)).toBe(true);
    for (const s of runs) {
      let crossed = 0, wide = 0;
      for (let t = s.t0 + 0.45; t < s.t1 - 0.2; t += 1 / 30) {
        const { pose } = p.state(t), { h, lean } = p.path(t), left = [Math.cos(h), -Math.sin(h)], ahead = [Math.sin(h), Math.cos(h)];
        const outer = lean > 0 ? 'R' : 'L', inner = lean > 0 ? 'L' : 'R', d = [pose.an[outer][0] - pose.an[inner][0], pose.an[outer][2] - pose.an[inner][2]];
        const across = (d[0] * left[0] + d[1] * left[1]) * Math.sign(lean), front = (d[0] * ahead[0] + d[1] * ahead[1]) * (s.back ? -1 : 1);
        if (across > 0.08 && front > 0.1) crossed++;
        if (across < -0.25) wide++;
      }
      expect(crossed, `crossed at ${s.t0.toFixed(1)}`).toBeGreaterThan(3);
      expect(wide, `wide at ${s.t0.toFixed(1)}`).toBeGreaterThan(3);
    }
  }, 30000);

  it('glides on its blades, not across them', async () => {
    const items = plan(PROGRAMS['a free skate'][0], 240);
    const p = await buildProgram({ items, length: 240, clip, high: [0, 0.25, 0.31, 0.42, 0.52], cache });
    const slip: number[] = [];
    for (let t = 1; t < p.END - 1; t += 1 / 30) {
      if (p.placed.some((e) => t > e.a - 0.1 && t < e.b + 0.1) || p.steps.some((s) => s.twizzle && t > s.t0 && t < s.t1)) continue;
      for (const k of ['L', 'R'] as const) {
        const a = p.touch(t, k), b = p.touch(t + 1 / 60, k), z = p.state(t).pose.boot[k][2];
        if (a && b) slip.push(Math.abs((b[0] - a[0]) * z[2] - (b[1] - a[1]) * z[0]) * 60);
      }
    }
    slip.sort((a, b) => a - b);
    expect(slip[Math.floor(slip.length * 0.95)]).toBeLessThan(0.3);
  }, 30000);
});
