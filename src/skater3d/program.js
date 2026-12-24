// A whole program, from the first pose to the last. The jumps are the recorded ones (movement.js), the spins the
// hand-set ones (spins.js). Everything in between is worked out here: a line over the ice that reaches every element
// on time, and the strokes, crossovers and turns that carry her along it.
// World frame: x along the rink, z towards the judges, y up, middle of the ice at 0. Written for a counter-clockwise
// skater; the page mirrors it. No three.js in here, so the tests can run it.
import { build as buildJump, kit, D } from './movement.js';
import { CROSS } from './crossovers.js';
import { build as buildSpin, turnY, frame, aim, POSE, hang, arms, legIK, stand, BALL } from './spins.js';

const { blend, BLADE, add, sub, mul, dot, cross, unit, on, off, clamp, smooth } = kit, TAU = Math.PI * 2, G = 9.81, STEP = 1 / 120;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), lerp = (a, b, u) => a + (b - a) * u, mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u)), ease = u => { u = clamp(u, 0, 1); return u * u * u * (u * (6 * u - 15) + 10); };
const loc = (f, v) => f.map(c => dot(c, v)), rel = (f, g) => g.map(c => loc(f, c)), FOOT = ['L', 'R'];
/** Half the rink, less the room a skater keeps from the boards, and its corner radius. */
const EDGE = { x: 28.4, z: 13.4, r: 7 };
/** How far a point lies past that line. */
const past = (x, z) => { const a = Math.abs(x) - EDGE.x + EDGE.r, b = Math.abs(z) - EDGE.z + EDGE.r; return Math.max(0, Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - EDGE.r); };

// ---- One way to write down any moment: hips on the ice, the way they face, and the rest seen from there.
const YAWED = (v, a) => turnY(v, -a);
function read(M, c) {
  const s = M.state(c), p = s.pose, d = sub(p.hi.L, p.hi.R), yaw = Math.atan2(-d[2], d[0]), q = v => YAWED(v, yaw), fr = f => f.map(q), hip = mul(add(p.hi.L, p.hi.R), .5), o = { x: s.x + hip[0], z: s.z + hip[2], h: hip[1], yaw, rise: s.rise, low: fr(p.spine[0].q), rib: fr(p.spine[2].q), head: fr(p.spine[4].q), arm: {}, palm: {}, give: {}, ball: {}, boot: {}, hint: {} };
  const base = hang({ low: o.low, rib: o.rib, head: o.head, boot: {}, leg: { L: [[0, -1, 0], [0, -1, 0]], R: [[0, -1, 0], [0, -1, 0]] } });
  for (const k of FOOT) { const m = k === 'L' ? 1 : -1, leg = q(sub(p.kn[k], p.hi[k])), an = q(sub(p.an[k], hip)); an[1] = p.an[k][1];
    o.arm[k] = [sub(p.el[k], p.sh[k]), sub(p.ha[k], p.el[k])].map(v => loc(o.rib, unit(q(v)))); o.palm[k] = rel(o.rib, fr(p.palm[k])); const sh = q(sub(p.sh[k], [hip[0], hip[1], hip[2]])); o.give[k] = loc(o.rib, sub(sh, add(base.neck, on(o.rib, [m * .168, 0, 0]))));
    o.boot[k] = fr(p.boot[k]); o.ball[k] = add(an, on(o.boot[k], BALL)); o.hint[k] = add(off(leg, unit(q(sub(p.an[k], p.hi[k])))), o.low[2], .02); }
  return o;
}
/** Between two moments. A foot on its way down lands early, one on its way up leaves late, so she never floats. */
function between(a, b, u, plain) {
  if (u <= 0) return a; if (u >= 1) return b;
  const o = { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), h: lerp(a.h, b.h, u), rise: lerp(a.rise, b.rise, u), yaw: a.yaw + wrap(b.yaw - a.yaw) * u, low: blend(a.low, b.low, u), rib: blend(a.rib, b.rib, u), head: blend(a.head, b.head, u), arm: {}, palm: {}, give: {}, ball: {}, boot: {}, hint: {} };
  for (const k of FOOT) { o.arm[k] = a.arm[k].map((d, i) => aim(d, b.arm[k][i], u)); o.palm[k] = blend(a.palm[k], b.palm[k], u); o.give[k] = mix(a.give[k], b.give[k], u); o.ball[k] = mix(a.ball[k], b.ball[k], u); const A = a.ball[k][1], B = b.ball[k][1]; if (!plain) o.ball[k][1] = lerp(A, B, smooth(u, A > B ? 0 : .4, A > B ? .6 : 1)); o.boot[k] = blend(a.boot[k], b.boot[k], u); o.hint[k] = mix(a.hint[k], b.hint[k], u); }
  return o;
}
/** Back to joints in the world, the way the body model wants them. */
function joints(o) {
  const P = { low: o.low, rib: o.rib, head: o.head, arm: o.arm, palm: o.palm, give: o.give, grab: 0, boot: o.boot, leg: { L: [[0, -1, 0], [0, -1, 0]], R: [[0, -1, 0], [0, -1, 0]] } }, b = hang(P); let miss = 0;
  for (const k of FOOT) { const goal = sub(o.ball[k], on(o.boot[k], BALL)); goal[1] -= o.h; miss = Math.max(miss, legIK(b, k, goal, o.hint[k])); } arms(b, P);
  const p = { miss, axis: {}, boot: {}, palm: {} }, put = v => { const q = turnY(v, o.yaw); return [q[0], q[1] + o.h, q[2]]; };
  for (const g of ['hi', 'kn', 'an', 'sh', 'el', 'ha']) { p[g] = {}; for (const k of FOOT) p[g][k] = put(b[g][k]); }
  for (const q in b.axis) p.axis[q] = turnY(b.axis[q], o.yaw); for (const k of FOOT) { p.boot[k] = o.boot[k].map(v => turnY(v, o.yaw)); p.palm[k] = b.palm[k].map(v => turnY(v, o.yaw)); }
  p.spine = b.spine.map(s => ({ p: put(s.p), q: s.q.map(v => turnY(v, o.yaw)) })); p.pel = p.spine[0].p; return p;
}

// ---- Elements
/** One recorded or hand-set clip with its own line over the ice, which can be shortened or stretched to fit the speed. */
function clipOf(M, kind) {
  const n = Math.round((M.END - M.START) / STEP) + 1, X = new Float64Array(n), Z = new Float64Array(n), raw = c => { const s = M.state(c), h = mul(add(s.pose.hi.L, s.pose.hi.R), .5); return [s.x + h[0], s.z + h[2]]; };
  for (let i = 0; i < n; i++) [X[i], Z[i]] = raw(Math.min(M.END, M.START + i * STEP));
  const down = (c, k) => { const s = M.state(c); return Math.min(...BLADE.map(q => s.pose.an[k][1] + on(s.pose.boot[k], q)[1])) < .035; };
  // The first and last stretch where one foot alone carries her: that is where the skating takes over.
  const alone = (c, k, w) => { for (let u = 0; u <= w; u += .05) if (!down(c + u, k)) return false; return true; };
  let c0 = M.START, foot0 = 'L'; const last = kind === 'jump' ? -.95 : M.START + .2; for (let c = M.START; c <= last; c += .05) { const k = FOOT.find(k => alone(c, k, .4) && !down(c + .2, k === 'L' ? 'R' : 'L')); if (k) { c0 = c; foot0 = k; break; } if (c + .05 > last) foot0 = down(M.START + .2, 'L') ? 'L' : 'R'; }
  return { M, kind, n, X, Z, c0, c1: M.END - .02, foot0, foot1: 'R' };
}
/** The clip's own line with its speed scaled by k(c), starting at 0,0. */
function travel(clip, k) {
  const { n, X, Z, M } = clip, x = new Float64Array(n), z = new Float64Array(n); for (let i = 1; i < n; i++) { const q = k(M.START + i * STEP); x[i] = x[i - 1] + (X[i] - X[i - 1]) * q; z[i] = z[i - 1] + (Z[i] - Z[i - 1]) * q; }
  const at = (A, c) => { const f = clamp((c - M.START) / STEP, 0, n - 1.001), i = Math.floor(f); return lerp(A[i], A[i + 1], f - i); };
  return { at: c => [at(x, c), at(z, c)], vel: c => { const a = Math.max(M.START, c - .08), b = Math.min(M.END, c + .08); return [(at(x, b) - at(x, a)) / (b - a), (at(z, b) - at(z, a)) / (b - a)]; } };
}
const head2 = v => Math.atan2(v[0], v[1]), fast = v => Math.hypot(v[0], v[1]);
const turn2 = (p, a) => [p[0] * Math.cos(a) + p[1] * Math.sin(a), -p[0] * Math.sin(a) + p[1] * Math.cos(a)];
/** An element is one clip, or several joined; its local time runs from `a` to `b` with 0 at the planned moment. */
function element(clips, joins, zero) {
  const parts = []; let vIn = 9;
  clips.forEach((clip, i) => {
    const J = joins[i - 1], T = clip.kind === 'jump' ? clip.M.T : clip.M.TX, own = travel(clip, () => 1), vEnd = fast(own.vel(clip.c1)), k0 = i ? clamp(vIn / fast(own.vel(J.c0 + .1)), .45, 1) : 1, k1 = clamp(3 / Math.max(.6, vEnd), 1, 1.9);
    const line = travel(clip, c => k0 + (Math.max(k0, k1) - k0) * smooth(c, T + .1, T + .8)); let shift = -(i ? 0 : zero), rot = 0, move = [0, 0];
    if (i) { const p = parts[i - 1], at = p.T + J.land, mid = J.c0 + J.g / 2; shift = p.shift + at - J.c0; const c = at + J.g / 2, h = head2(p.line.vel(c)) + p.rot; rot = h - head2(line.vel(mid)); const A = turn2(p.line.at(c), p.rot), B = turn2(line.at(mid), rot); move = [A[0] + p.move[0] - B[0], A[1] + p.move[1] - B[1]]; }
    parts.push({ clip, line, shift, rot, move, T, J }); const nx = joins[i]; if (nx) vIn = fast(line.vel(T + nx.land + nx.g / 2));
  });
  const place = (p, t) => { const c = clamp(t - p.shift, p.clip.M.START, p.clip.M.END), q = turn2(p.line.at(c), p.rot); return [q[0] + p.move[0], q[1] + p.move[1]]; };
  const pick = t => { let i = 0; while (i < parts.length - 1 && t >= parts[i + 1].shift + parts[i + 1].J.c0) i++; const p = parts[i]; return i ? [parts[i - 1], p, clamp((t - p.shift - p.J.c0) / p.J.g, 0, 1)] : [p, p, 1]; };
  const last = parts[parts.length - 1], a = parts[0].shift + clips[0].c0, b = last.shift + last.clip.c1, spot = t => { const [p, q, u] = pick(t); return mix(place(p, t), place(q, t), ease(u)); };
  const vel = t => { const x = Math.max(a, t - .08), y = Math.min(b, t + .08), p = spot(x), q = spot(y); return [(q[0] - p[0]) / (y - x), (q[1] - p[1]) / (y - x)]; }, look = (p, t) => { const o = read(p.clip.M, clamp(t - p.shift, p.clip.M.START, p.clip.M.END)); return { ...o, yaw: o.yaw + p.rot }; };
  const at = t => { const [p, q, u] = pick(t); if (u >= 1) return look(q, t); const o = between(look(p, t), look(q, t), ease(u)); if (q.J.hop) { o.yaw += TAU * ease(u); const up = q.J.hop * 4 * clamp((u - .3) / .45, 0, 1) * (1 - clamp((u - .3) / .45, 0, 1)); o.h += up; o.rise = up; for (const k of FOOT) o.ball[k][1] += up; } return o; };
  const way = (t, foot) => { const o = at(t), z = turnY(o.boot[foot][2], o.yaw), v = vel(t); return z[0] * v[0] + z[2] * v[1] < 0 ? 1 : 0; };
  // Moments when she is in the air: the feet must not be steered along the ice there
  const air = parts.flatMap(p => p.clip.kind === 'jump' ? [[p.shift, p.shift + p.T]] : p.clip.M.hops.map(h => h.map(c => c + p.shift)));
  return { a, b, at, spot, vel, air, foot0: clips[0].foot0, foot1: last.clip.foot1, back0: way(a + .2, clips[0].foot0), back1: way(b - .2, last.clip.foot1), joined: parts.slice(1).map(p => [p.shift + p.J.c0, p.shift + p.J.c0 + p.J.g]) };
}

// ---- The line over the ice
/** A smooth curve through points; the first and last also have a direction. */
function curve(pts, h0, h1, bow = .39) {
  const n = pts.length, dir = pts.map((p, i) => { if (!i) return [Math.sin(h0), Math.cos(h0)]; if (i === n - 1) return [Math.sin(h1), Math.cos(h1)]; const a = pts[i - 1], b = pts[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; }), out = [];
  for (let i = 0; i < n - 1; i++) { const p = pts[i], q = pts[i + 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]) * bow, A = [p[0] + dir[i][0] * d, p[1] + dir[i][1] * d], B = [q[0] - dir[i + 1][0] * d, q[1] - dir[i + 1][1] * d], N = 14;
    for (let j = i ? 1 : 0; j <= N; j++) { const u = j / N, v = 1 - u; out.push([0, 1].map(c => v * v * v * p[c] + 3 * v * v * u * A[c] + 3 * v * u * u * B[c] + u * u * u * q[c])); } }
  return out;
}
/** How good a line is for skating from A to B in `time` seconds: speed, tightness of the curves, distance to the boards. */
function judge(line, A, B, time, want, limit = 1500) {
  let L = 0; for (let i = 1; i < line.length; i++) L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  const r = Math.min(2.4, time * .45), v = (L - (A.v + B.v) * r / 2) / (time - r); let cost = ((v - want) / .8) ** 2 * .6; if (v < 1.2) cost += 30 * (1.2 - v) ** 2 + 6; if (v > 6.5) cost += 25 * (v - 6.5) ** 2;
  if (cost > limit) return { cost, v, r }; let gone = 0;
  for (let i = 1; i < line.length - 1; i++) { const a = line[i - 1], b = line[i], c = line[i + 1], x = b[0] - a[0], y = b[1] - a[1], p = c[0] - b[0], q = c[1] - b[1], d = (Math.hypot(x, y) + Math.hypot(p, q)) / 2 || 1e-6, bend = Math.abs(Math.atan2(x * q - y * p, x * p + y * q)) / d, top = clamp(Math.max(gone < 5 ? lerp(A.v, v, gone / 5) : v, L - gone < 5 ? lerp(B.v, v, (L - gone) / 5) : 0), 1.5, 7), lean = top * top * bend / G; gone += d; cost += 40 * Math.max(0, lean - .27) ** 2 * d + 12 * Math.max(0, bend - .45) ** 2 * d; const e = past(b[0], b[1]); if (e) cost += 6 * e * e + 2 * e; if (cost > limit) break; }
  return { cost, v, r };
}
/** The plain line between two moments close together. */
const bowed = (A, B, time) => { const line = curve([[A.x, A.z], [B.x, B.z]], A.h, B.h); return { line, ...judge(line, A, B, time, 3), cost: 0 }; };
/** The best line between two places, going round the rink if there is time to fill. */
function connect(A, B, time, want, limit = 1e9) {
  let best = { cost: limit }; const go = (pts, bow) => { const line = curve([[A.x, A.z], ...pts, [B.x, B.z]], A.h, B.h, bow), j = judge(line, A, B, time, want, Math.min(1500, best.cost)); if (j.cost < best.cost) best = { ...j, line }; };
  go([]); go([], .7); go([], 1.1); const need = want * time, a0 = Math.atan2(A.z / 9, A.x / 21), a1 = Math.atan2(B.z / 9, B.x / 21);
  if (time > 2.5) for (const s of [1, -1]) for (const lap of [0, 1]) { const span = ((a1 - a0) * s % TAU + TAU) % TAU + lap * TAU, rough = span * 14.5; if (rough > need * 1.9 || rough < need * .35) continue; const n = Math.max(1, Math.round(span / 1.15) - 1);
    for (const k of [1, .84, .66, .46]) { const pts = []; for (let i = 1; i <= n; i++) { const a = a0 + s * span * i / (n + 1); pts.push([23 * k * Math.cos(a), 10.6 * k * Math.sin(a)]); } go(pts); if (n > 1) go(pts.slice(0, -1), .45); if (n > 1) go(pts.slice(1), .45); } }
  // Out to one side and back, for places close together
  const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2; if (time > 2.5) for (const [x, z] of [[-19, 0], [19, 0], [0, 8], [0, -8]]) { const d = Math.hypot(x - mx, z - mz); if (d * 2.2 < need * 1.5) { go([[x, z]]); go([[lerp(mx, x, .5), lerp(mz, z, .5)]]); } }
  // A loop from where she is, when the next place is near but not due yet
  if (time > 2.5 && best.cost > 4) for (const a of [.5, -.5, 1.1, -1.1]) for (const d of [.2, .32]) { const l = Math.min(14, need * d), p = [A.x + l * Math.sin(A.h + a), A.z + l * Math.cos(A.h + a)], q = [B.x - l * Math.sin(B.h + a), B.z - l * Math.cos(B.h + a)]; go([p]); go([p, q]); go([q]); }
  return best;
}

// ---- Skating. Arms, seen from the ribs: [upper, lower] for left and right.
const ARMS = {
  open: { L: [[.88, -.30, .28], [.90, -.06, .42]], R: [[-.88, -.30, .28], [-.90, -.06, .42]] },
  wide: { L: [[.95, -.10, .02], [.96, .10, .16]], R: [[-.95, -.10, .02], [-.96, .10, .16]] },
  low: { L: [[.62, -.76, .10], [.66, -.55, .50]], R: [[-.62, -.76, .10], [-.66, -.55, .50]] },
  liftL: { L: [[.62, .66, .36], [.28, .94, .16]], R: [[-.88, -.34, .10], [-.92, -.10, .30]] },
  liftR: { L: [[.88, -.34, .10], [.92, -.10, .30]], R: [[-.62, .66, .36], [-.28, .94, .16]] },
  reachL: { L: [[.34, -.12, .92], [.16, .12, .98]], R: [[-.84, -.26, -.42], [-.86, -.06, -.46]] },
  reachR: { L: [[.84, -.26, -.42], [.86, -.06, -.46]], R: [[-.34, -.12, .92], [-.16, .12, .98]] },
  both: { L: [[.46, .74, .44], [.10, .98, .12]], R: [[-.46, .74, .44], [-.10, .98, .12]] },
  heart: { L: [[.42, -.82, .38], [-.60, .52, .60]], R: [[-.42, -.82, .38], [.60, .50, .58]] },
  in: { L: [[.30, -.90, .34], [-.62, .50, .60]], R: [[-.30, -.90, .34], [.62, .50, .50]] }
};
const GLIDE = ['open', 'wide', 'open', 'liftL', 'open', 'reachR', 'wide', 'liftR', 'low', 'reachL'], DANCE = ['liftL', 'low', 'reachR', 'wide', 'both', 'heart', 'liftR', 'reachL', 'wide', 'low'];
const palmOf = d => { const pz = unit(d), px = unit(off([0, .45, .8], pz)); return [px, pz, cross(px, pz)]; };
/** A moment u (0 to 1) of a crossover cycle, for a curve to the left (dir 1) or right (-1), before she leans into it. */
function cross0(kind, u, dir) {
  const { wave, off: away } = CROSS[kind], back = kind === 'back'; u -= Math.floor(u); const c = [], s = []; for (let k = 1; k * 2 < wave[0].length; k++) { c.push(Math.cos(TAU * k * u)); s.push(Math.sin(TAU * k * u)); }
  let i = 0; const num = () => { const w = wave[i++]; let v = w[0]; for (let k = 0; k < c.length; k++) v += w[2 * k + 1] * c[k] + w[2 * k + 2] * s[k]; return v; }, vec = () => { const x = num(), y = num(), z = num(); return [x * dir, y, z]; };
  const two = () => { const y = unit(vec()), z = unit(off(vec(), y)); return [cross(y, z), y, z]; }, r = { turn: num() * dir, h: num(), rise: 0, arm: {}, palm: {}, give: {}, ball: {}, boot: {}, hint: {}, firm: {} }, side = dir > 0 ? FOOT : ['R', 'L'];
  for (const k of side) r.ball[k] = vec(); r.low = two(); r.rib = two(); r.head = two();
  for (const k of side) { r.boot[k] = two(); r.hint[k] = vec(); r.arm[k] = [unit(vec()), unit(vec())]; const x = vec(), z = unit(vec()), px = unit(off(x, z)); r.palm[k] = [px, z, cross(px, z)]; r.give[k] = vec(); }
  // On the ice or off it, with a short moment in which the blade comes down or leaves
  side.forEach((k, n) => { const a = away[FOOT[n]]; let up = 0; if (a) { const L = (a[1] - a[0] + 1) % 1, q = (u - a[0] + 1) % 1; up = q < L ? smooth(q, 0, .06) * (1 - smooth(q, L - .06, L)) : 0; } r.firm[k] = 1 - up; r.ball[k][1] = Math.max(0, r.ball[k][1]) * up; });
  // The arms are ours: the recorded skaters are warming down or already preparing a jump. The chest turns into the curve, the
  // outside arm leads across the front and the inside arm lies along the circle behind.
  { const a = (back ? -.3 : .42) * dir, q = Math.cos(a), w = Math.sin(a), m = back ? -dir : dir, inn = back ? side[1] : side[0], out = back ? side[0] : side[1]; r.rib = [add(mul(r.rib[0], q), r.rib[2], -w), r.rib[1], add(mul(r.rib[2], q), r.rib[0], w)];
    r.arm[inn] = [[.88 * m, -.22, -.30], [.92 * m, 0, -.20]].map(unit); r.arm[out] = [[-.70 * m, -.18, .64], [-.50 * m, .04, .86]].map(unit); for (const k of FOOT) { r.palm[k] = palmOf(r.arm[k][1]); r.give[k] = [0, 0, 0]; } }
  return r;
}
const MOVES = ['line', 'bauer', 'line', 'eagle'];
const HELD = {}; for (const [k, P] of [['spiral', POSE.C], ['line', POSE.line]]) { const s = stand(P, 'L', 0), R = hang(P); HELD[k] = { P, ball: [-s.hip[0], -s.hip[2]], h: s.hip[1], free: add(R.an.R, on(P.boot.R, BALL)) }; }

/** What a planned item becomes: jump codes, a spin, steps, or something to do while gliding. */
export function reads(code, free) {
  if (free) return /spiral|arabesque/i.test(code) ? { kind: 'spiral' } : /bauer/i.test(code) ? { kind: 'bauer' } : /eagle/i.test(code) ? { kind: 'eagle' } : { kind: 'glide' };
  if (/^StSq|^StSpq/.test(code)) return { kind: 'steps' }; if (/^ChSq/.test(code)) return { kind: 'spiral', more: true };
  const spin = /^(F)?(C)?(Co|U|S|C|L)Sp([1-4B])?/.exec(code); if (spin) return { kind: 'spin', spin: spin[3] === 'L' && +spin[4] >= 3 ? 'B' : spin[3], flying: !!spin[1], change: !!spin[2] };
  const jumps = code.split('+').map(p => p === 'Eu' ? { eu: true } : /^([1-5])(T|S|Lo|F|Lz|A)(e|!)?(q|<<|<)?/.exec(p)).filter(Boolean).map(m => m.eu ? m : { jump: m[2], turns: Math.min(4, +m[1]), edge: m[3] === 'e' ? 1 : 0, short: { q: .25, '<': .38, '<<': .55 }[m[4]] || 0 });
  return jumps.some(j => j.jump) ? { kind: 'jump', jumps } : { kind: 'glide' };
}

/**
 * o: items [{ id, code, free, t, dur, x, z }], in metres from the middle of the rink; length in seconds; bpm and beat0
 * if known; clip(name) gives a recording; high: jump heights. `rest` lets the page breathe in between.
 * Gives back something with a state(t), just as one jump does.
 */
export async function buildProgram(o, rest = async () => {}) {
  const { length, high } = o, built = o.cache || new Map(), late = [];
  const jumpClip = async j => { const name = j.jump + (j.jump === 'A' ? Math.min(2, j.turns) : j.turns > 2 ? 3 : 2), key = [name, j.turns, j.short, j.edge].join(); if (!built.has(key)) { const c = await o.clip(name); await rest(); built.set(key, clipOf(buildJump(c, { turns: j.turns, height: high[j.turns], short: j.short, wrongEdge: j.edge, lines: false }), 'jump')); await rest(); } return built.get(key); };
  const spinClip = async ({ spin: kind, flying, change }, seconds) => { const key = [kind, flying, change, seconds.toFixed(1)].join(); if (!built.has(key)) { const c = await o.clip('A2'); await rest(); built.set(key, clipOf(buildSpin({ kind, flying, change, turns: 8, seconds, clip: c, lines: false }), 'spin')); await rest(); } return built.get(key); };

  // 1. What happens when. Nodes are the places she must be at a set moment; notes say what she does on the way.
  const items = o.items.map((it, i) => ({ ...it, i, ...reads(it.code, it.free) })).sort((a, b) => a.t - b.t || a.i - b.i), nodes = [], notes = [], el = new Map();
  for (const [n, it] of items.entries()) { const next = items[n + 1]?.t ?? length;
    if (it.kind === 'jump') { const clips = [], joins = []; let hop = 0; for (const j of it.jumps) { if (j.eu) { hop = .13; continue; } const c = await jumpClip(j); if (clips.length) { const same = j.jump === 'T' || j.jump === 'Lo'; joins.push(hop ? { land: .2, g: .72, c0: -1.05, hop } : same ? { land: .16, g: .3, c0: -.58 } : { land: .3, g: .55, c0: -1.0 }); } hop = 0; clips.push(c); } it.el = element(clips, joins, 0); }
    if (it.kind === 'spin') { const s = clamp(Math.min(it.dur, next - it.t - 1.2), 5.5, 30), c = await spinClip(it, s + 1.2); it.el = element([c], [], c.M.TB); }
    if (it.el) el.set(it.id, it.el); }
  let free = 3.2;                                            // the first moment she can be somewhere else
  for (const it of items) { if (!it.el) continue; const at = Math.max(it.t, free - it.el.a); if (at - it.t > .3) late.push({ id: it.id, by: at - it.t }); it.at = at; free = at + it.el.b + 1; }
  const busy = items.filter(i => i.el);
  const clear = (a, b) => { for (const e of busy) { const x = e.at + e.el.a, y = e.at + e.el.b; if (x < b && y > a) { if (x > a + 1) b = Math.min(b, x); else a = Math.max(a, y); } } return b - a > 1.5 ? [a, b] : null; };
  const start = { t: .9, x: 0, z: 0, v: 0, still: true }; nodes.push(start);
  for (const it of items) {
    if (it.el) { nodes.push({ t: it.at + it.el.a, el: it.el, it, x: it.x, z: it.z }); continue; }
    const w = clear(Math.max(1.5, it.t), Math.min(length - 3, it.t + it.dur)); if (!w) { late.push({ id: it.id, by: 0 }); continue; } const [a, b] = w; if (it.more && b - a > 7) { const m = (a + b) / 2; notes.push({ a, b: m - .3, kind: 'spiral', id: it.id }, { a: m + .4, b, kind: 'bauer', id: it.id }); } else notes.push({ a, b, kind: it.kind, id: it.id });
    if (it.kind === 'steps') { // up the rink in lobes, from side to side, and back again if there is time
      const n = Math.max(1, Math.round((b - a) / 5.2)); let x = clamp(it.x, -24, 24), way = x > 0 ? -1 : 1, side = it.z > 0 ? -1 : 1; nodes.push({ t: a, x, z: clamp(it.z, -9, 9), v: 3.4, soft: true });
      for (let i = 1; i <= n; i++) { x += way * 8.2; if (Math.abs(x) > 24) { way = -way; x += way * 12; } nodes.push({ t: a + (b - a) * i / n, x, z: side * 6.5, v: 3.4, soft: true }); side = -side; }
    } else nodes.push({ t: it.kind === 'spiral' ? a + .8 : (a + b) / 2, x: it.x, z: it.z, v: 4.6, soft: true });
  }
  nodes.sort((a, b) => a.t - b.t); for (let i = nodes.length - 1; i > 0; i--) { const p = nodes[i - 1], end = p.el ? p.it.at + p.el.b : p.t; if (nodes[i].soft && (nodes[i].t - end < 1.6 || (nodes[i + 1]?.el && nodes[i + 1].t - end < 6))) nodes.splice(i, 1); else if (p.soft && nodes[i].t - p.t < 1.6) nodes.splice(i - 1, 1); }
  const lastNode = nodes[nodes.length - 1], over = lastNode.el ? lastNode.it.at + lastNode.el.b : lastNode.t, stop = Math.max(over + 1.8, Math.min(length - 2.6, over + 14)); nodes.push({ t: stop, x: 0, z: 2, v: 0, still: true, end: true });

  // Places she could not reach in time are brought nearer
  nodes.slice(1).forEach((N, i) => { const p = nodes[i], end = p.el ? p.it.at + p.el.b : p.t, far = Math.hypot(N.x - p.x, N.z - p.z), can = 4.6 * (N.t - end) + (N.el ? 6 : 1) + (p.el ? 3 : 0); if (far > can) { N.x = lerp(p.x, N.x, can / far); N.z = lerp(p.z, N.z, can / far); if (N.el && far - can > 4 && !late.some(l => l.id === N.it.id)) late.push({ id: N.it.id, by: 0 }); } });

  // 2. Which way she goes through each of them: every direction is tried, and the smoothest whole wins.
  const K = 16, ways = nodes.map(N => Array.from({ length: K }, (_, k) => { const h = k / K * TAU;
    if (!N.el) return { cost: N.still ? 5 * (1 - (o.cw ? -1 : 1) * Math.cos(h)) : 0, in: { x: N.x, z: N.z, h, v: N.v }, out: { x: N.x, z: N.z, h, v: N.v } };
    const E = N.el, c0 = E.spot(0), pts = []; for (let t = E.a; t < E.b; t += .25) pts.push(E.spot(t)); pts.push(E.spot(E.b)); let x = N.x, z = N.z; const where = p => { const q = turn2([p[0] - c0[0], p[1] - c0[1]], h); return [q[0] + x, q[1] + z]; };
    for (let n = 0; n < 12; n++) { let dx = 0, dz = 0; for (const p of pts) { const [a, b] = where(p); if (past(a, b) > .01) { const mx = Math.sign(a) * Math.max(0, Math.abs(a) - EDGE.x + 2), mz = Math.sign(b) * Math.max(0, Math.abs(b) - EDGE.z + 1.5), l = Math.hypot(mx, mz) || 1, e = past(a, b); if (e > Math.hypot(dx, dz)) { dx = mx / l * e; dz = mz / l * e; } } } if (!dx && !dz) break; x -= dx * 1.05; z -= dz * 1.05; }
    const v0 = E.vel(E.a), v1 = E.vel(E.b), A = where(E.spot(E.a)), B = where(E.spot(E.b)); return { cost: .25 * Math.hypot(x - N.x, z - N.z) ** 2, shape: pts.map(where), x, z, h, c0, in: { x: A[0], z: A[1], h: head2(v0) + h, v: fast(v0) }, out: { x: B[0], z: B[1], h: head2(v1) + h, v: fast(v1) } }; }));
  const ends = nodes.map(N => N.el ? N.it.at + N.el.b : N.t); let best = ways[0].map(w => ({ cost: w.cost, w, trail: [] }));
  for (let i = 1; i < nodes.length; i++) { const time = nodes[i].t - ends[i - 1], want = nodes[i].soft && nodes[i - 1].soft ? 3.2 : 4.5, now = [];
    // Two elements right after each other: the second one simply starts where the first leaves her
    const tight = nodes[i].el && nodes[i - 1].el ? time < 3.6 : nodes[i].end ? time < 6 : nodes[i - 1] === start && nodes[i].el && time < 4;
    for (let k = 0; k < K; k++) { let top = { cost: 1e9 }; const W = ways[i][k]; for (let j = 0; j < K; j++) { const out = best[j].w.out; let w = W, more = W.cost;
      if (tight) { const bend = wrap(W.in.h - out.h), h = out.h + bend / 2, d = (out.v + W.in.v) / 2 * time * .97, dx = out.x + d * Math.sin(h) - W.in.x, dz = out.z + d * Math.cos(h) - W.in.z; if (Math.abs(bend) > 2.4) continue; more = .03 * (dx * dx + dz * dz) + 12 * bend * bend + 90 * Math.max(0, Math.abs(bend) - 1.2) ** 2 + (W.shape ? 0 : W.cost); for (const p of W.shape || [[W.in.x, W.in.z]]) { const e = past(p[0] + dx, p[1] + dz); more += 8 * e * e; } w = { ...W, x: W.x + dx, z: W.z + dz, in: { ...W.in, x: W.in.x + dx, z: W.in.z + dz }, out: { ...W.out, x: W.out.x + dx, z: W.out.z + dz } }; }
      if (best[j].cost + more >= top.cost) continue; const c = tight ? { cost: 0, ...bowed(out, w.in, time) } : connect(out, w.in, time, want, top.cost - best[j].cost - more), cost = best[j].cost + c.cost + more; if (cost < top.cost && c.line) top = { cost, j, c, w }; } now.push({ cost: top.cost, w: top.w, trail: [...best[top.j].trail, [best[top.j].w, top.c]] }); }
    best = now; await rest(); }
  const won = best.reduce((a, b) => b.cost < a.cost ? b : a), pick = [...won.trail.map(t => t[0]), won.w], gaps = won.trail.map((t, i) => ({ t0: ends[i], t1: nodes[i + 1].t, ...t[1], A: pick[i].out, B: pick[i + 1].in, from: nodes[i], to: nodes[i + 1] }));
  const END = Math.max(length, stop + 1.5), placed = nodes.flatMap((N, i) => { if (!N.el) return []; const w = pick[i]; return [{ E: N.el, id: N.it.id, at: N.it.at, a: N.it.at + N.el.a, b: N.it.at + N.el.b, spot: T => { const p = N.el.spot(T - N.it.at), q = turn2([p[0] - w.c0[0], p[1] - w.c0[1]], w.h); return [q[0] + w.x, q[1] + w.z]; }, look: T => { const r = N.el.at(T - N.it.at); return { ...r, yaw: r.yaw + w.h }; }, land: [w.x, w.z] }]; });

  // 3. Where her hips are at every moment, which way she travels, how fast, and how far she leans into the curve.
  const N = Math.ceil(END / STEP) + 2, X = new Float64Array(N), Z = new Float64Array(N), H = new Float64Array(N), V = new Float64Array(N), LEAN = new Float64Array(N);
  { let g = 0, e = 0; for (const G0 of gaps) { const l = G0.line; G0.len = [0]; for (let i = 1; i < l.length; i++) G0.len.push(G0.len[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const T = G0.t1 - G0.t0, L = G0.len[l.length - 1], r = G0.r; G0.v = Math.max(0, (L - (G0.A.v + G0.B.v) * r / 2) / (T - r)); const got = (G0.A.v + G0.B.v) * r / 2 + G0.v * (T - r), fix = L / got, S = u => u * u * u - u * u * u * u / 2; G0.dist = t => fix * (t < r ? G0.A.v * t + (G0.v - G0.A.v) * r * S(t / r) : t < T - r ? (G0.A.v + G0.v) * r / 2 + G0.v * (t - r) : L / fix - (G0.B.v * (T - t) + (G0.v - G0.B.v) * r * S((T - t) / r))); }
    for (let i = 0; i < N; i++) { const t = i * STEP; while (e < placed.length - 1 && t > placed[e].b) e++; while (g < gaps.length - 1 && t > gaps[g].t1) g++; const P = placed[e]; if (P && t >= P.a && t <= P.b) { [X[i], Z[i]] = P.spot(t); continue; }
      const q = gaps[g], l = q.line, s = clamp(q.dist(clamp(t - q.t0, 0, q.t1 - q.t0)), 0, q.len[l.length - 1]); let a = 0, b = l.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (q.len[m] <= s) a = m; else b = m; } const u = (s - q.len[a]) / (q.len[b] - q.len[a] || 1), p = k => l[clamp(k, 0, l.length - 1)]; for (const [A, c] of [[X, 0], [Z, 1]]) { const p0 = a ? p(a - 1)[c] : 2 * p(0)[c] - p(1)[c], p1 = p(a)[c], p2 = p(b)[c], p3 = b < l.length - 1 ? p(b + 1)[c] : 2 * p2 - p1; A[i] = .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); } X[i] = clamp(X[i], -29.4, 29.4); Z[i] = clamp(Z[i], -14.4, 14.4); } }
  // Take the last kinks out where elements meet the skating in between
  const soften = (A, r, from = 0, to = N) => { const c = A.slice(); for (let i = from; i < to; i++) { let s = 0, w = 0; for (let d = -r; d <= r; d++) { const k = r + 1 - Math.abs(d); s += c[clamp(i + d, 0, N - 1)] * k; w += k; } A[i] = s / w; } };
  for (const q of gaps) if (q.t1 - q.t0 > .8) for (const t of [q.t0, q.t1]) { const i = Math.round(t / STEP); soften(X, 12, Math.max(0, i - 16), Math.min(N, i + 16)); soften(Z, 12, Math.max(0, i - 16), Math.min(N, i + 16)); }
  { let h = gaps[0].A.h; const w = 6; for (let i = 0; i < N; i++) { const a = Math.max(0, i - w), b = Math.min(N - 1, i + w), x = X[b] - X[a], z = Z[b] - Z[a], v = Math.hypot(x, z) / ((b - a) * STEP); V[i] = v; if (v > .12) h += wrap(Math.atan2(x, z) - h); H[i] = h; }
    for (let i = 0; i < N; i++) { const a = Math.max(0, i - 5), b = Math.min(N - 1, i + 5); LEAN[i] = clamp(V[i] * (H[b] - H[a]) / ((b - a) * STEP) / G, -.42, .42); } soften(LEAN, 40); }
  const tab = (A, T) => { const f = clamp(T / STEP, 0, N - 1.001), i = Math.floor(f); return lerp(A[i], A[i + 1], f - i); }; await rest();

  // 4. The strokes: which foot, forwards or backwards, from when to when.
  const WIN = .42, strokes = [], turns = [], beat = o.bpm ? 60 / o.bpm : 0, pace = want => beat ? beat * Math.max(1, Math.round(want / beat)) : want, other = k => k === 'L' ? 'R' : 'L';
  const stretches = []; { let from = { t: 0, foot: 'L', back: 0, first: true }; for (const P of placed) { stretches.push([from, { t: P.a, foot: P.E.foot0, back: P.E.back0 }]); from = { t: P.b, foot: P.E.foot1, back: P.E.back1 }; } stretches.push([from, { t: stop, foot: 'R', back: 0, final: true }]); }
  let turnsSoFar = 0, moves = 0;
  for (const [A, B] of stretches) { const run = [], a = A.first ? .5 : A.t + .38, b = B.final ? B.t - .8 : B.t - .28, T = b - a; const own = notes.filter(n => n.a < b && n.b > a), span = B.t - A.t, ta = B.final ? A.t + Math.min(3, span * .3) : A.t + span * (.24 + .1 * ((turnsSoFar * 7) % 3)), tb = B.final ? B.t : B.t - (B.back && span > 11 ? 5.2 : 2.4);
    // Room enough and nothing planned: one long held edge on the way
    if (!own.length && T > 7.5 && !B.final && !A.first) { const m = (A.t + B.t) / 2 + .2; own.push({ a: m - 1.5, b: m + 1.5, kind: MOVES[moves++ % MOVES.length] }); }
    // Crossovers wherever she follows a curve for long enough: backwards out of an element and into the next jump, forwards in between
    if (span >= 6) for (const [x, y, back] of [[A.t + (A.first ? 2.6 : .7), ta - .25, A.back], [ta + .35, tb - .3, 0], [tb + .3, B.t - (B.final ? 1.6 : .95), B.back]]) {
      const taken = own.filter(n => n.kind !== 'cross').map(n => [n.a - .5, n.b + .3]); let from = null, dir = 0;
      for (let t = x; t <= y + .05; t += .05) { const l = tab(LEAN, t), d = Math.abs(l) > .05 ? Math.sign(l) : 0, ok = d && t < y && !taken.some(([p, q]) => t > p && t < q); if (from !== null && (!ok || d !== dir)) { if (t - from > 2.3) own.push({ a: from, b: Math.min(t - .05, from + 1.3 * 5 + .2), kind: 'cross', back, dir, need: dir > 0 ? 'L' : 'R' }); from = null; } if (ok && from === null) { from = t; dir = d; } } }
    // Boundaries, on the beat when the tempo is known
    const cuts = []; if (T > .35) { let t = a; cuts.push(t); while (t < b) { const n = own.find(n => t >= n.a - .3 && t < n.b - .8), hold = n && n.kind !== 'steps' && n.kind !== 'glide'; if (hold) { const e = Math.min(n.b, n.a + 9, b); if (e - t > 2) { cuts.push([t, e, n]); t = e; if (t < b - .4) cuts.push(t); continue; } } let s = pace(n ? .62 : .92); if (s < .42) s *= 2; let x = t + s; if (beat) { const g = ((x - (o.beat0 || 0)) / beat); x = (o.beat0 || 0) + Math.round(g) * beat; if (x - t < .4) x += beat; } if (x > b - .3) break; cuts.push(x); t = x; } }
    let list = []; for (const c of cuts) list.push(Array.isArray(c) ? { t0: c[0], hold: c[2].kind, need: c[2].need, dir: c[2].dir, want: c[2].back } : { t0: c }); list = list.filter((s, i) => !(list[i + 1] && list[i + 1].t0 === s.t0));
    list = [{ t0: A.first ? -1 : A.t - WIN - .3, begin: true }, ...list]; if (A.first) list[0].still = true;
    // Feet alternate; a held position stands on the left. If the count does not come out, one glide is made longer.
    const settle = () => { let f = A.foot; list[0].foot = f; for (let i = 1; i < list.length; i++) { f = other(f); if (list[i].hold && f !== (list[i].need || 'L')) return i; list[i].foot = f; } return f === B.foot || B.final ? 0 : -1; };
    for (let guard = 0; guard < 40; guard++) { const r = settle(); if (!r) break; if (list.length === 1) { list.push({ t0: (A.t + B.t) / 2 }); continue; } if (r > 0) { if (r > 1 && list[r - 1].hold) list.splice(r, 0, { t0: list[r].t0 }), list[r + 1].t0 += .5; else if (r > 1) list.splice(r - 1, 1); else list.splice(1, 0, { t0: Math.max(A.t + .05, list[1].t0 - .4) }), list[2].t0 = Math.max(list[2].t0, list[1].t0 + .4); } else { let k = list.length - 1; const z = list[k], y = list[k - 1]; if (k > 1 && !z.hold && y.hold === 'cross' && z.t0 - y.t0 > 1.9) { z.t0 = Math.min(z.t0, B.t - .95); list.push({ t0: (z.t0 + B.t) / 2 }); continue; } while (k > 1 && list[k].hold) k--; if (list[k].hold) { list.push({ t0: lerp(list[k].t0, B.t, .8) }); } else list.splice(k, 1); } if (list.length === 1 && A.foot !== B.foot) list.push({ t0: (A.t + B.t) / 2 }); if (list.length === 1) break; }
    list.forEach((s, i) => { s.t1 = i < list.length - 1 ? list[i + 1].t0 : B.final ? B.t : B.t + WIN + .3; s.finish = i === list.length - 1; });
    // Forwards or backwards: she leaves an element backwards, comes round when there is room, and turns back in time.
    list.forEach((s, i) => { const m = s.t0; let back = A.back; if (i) { if (s.hold === 'cross') back = s.want; else if (s.hold || B.final) back = m > ta || s.hold ? 0 : A.back; else if (span < 6) back = m > A.t + span * .45 ? B.back : A.back; else { back = m < ta ? A.back : m < tb ? 0 : B.back; } } const n = own.find(n => n.kind === 'steps' && m >= n.a && m < n.b - 1.2); if (n && i) { const k = (i * 5 + 3) % 7; back = k < 3 ? 0 : 1; if (!s.finish && s.t1 - s.t0 > .5 && i % 9 === 5) { s.twizzle = 2; } s.dance = true; } if (s.finish && !B.final) back = B.back; s.back = back; });
    turnsSoFar++; for (const s of list) strokes.push(s); if (B.final) strokes.push({ t0: B.t, t1: END + 5, foot: 'L', back: 0, still: true, finish: true, begin: true, last: true }); }
  strokes.sort((a, b) => a.t0 - b.t0);
  // A twizzle needs a longer glide on one foot: it takes over the next two strokes
  for (let i = 0; i < strokes.length - 3; i++) { const s = strokes[i]; if (!s.twizzle) continue; if (strokes.slice(i, i + 3).some(q => !q.dance || q.finish || q.hold) || strokes[i + 1].twizzle) { delete s.twizzle; continue; } s.t1 = strokes[i + 2].t1; strokes.splice(i + 1, 2); }
  // Her facing against the way she travels, added up over all the turns, all the same way round
  let face = strokes[0].back * Math.PI; strokes.forEach((s, i) => { const p = strokes[i - 1]; if (p && s.back !== p.back) { turns.push({ t: s.t0, d: .3, by: Math.PI }); face += Math.PI; } if (s.twizzle) { turns.push({ t: (s.t0 + s.t1) / 2 + .1, d: (s.t1 - s.t0) / 2 - .22, by: s.twizzle * TAU }); face += s.twizzle * TAU; } s.face = face; });
  const f0 = strokes[0].back * Math.PI, facing = T => { let a = f0; for (const q of turns) { if (T <= q.t - q.d) break; a += q.by * ease((T - q.t + q.d) / (2 * q.d)); } return a; };
  strokes.forEach((s, i) => { const p = strokes[i - 1], n = strokes[i + 1], swap = p && p.face !== s.face - (s.twizzle || 0) * TAU, next = n && n.back !== s.back; s.on = s.t0 - (swap ? .03 : .09); s.off = s.t1 + (next ? .04 : .11); s.quick = next; });
  // Where each foot is set down and where it leaves, seen from the hips along her line: [to the left, ahead]
  strokes.forEach((s, i) => { const mid = clamp((s.t0 + s.t1) / 2, 0, END), L = tab(LEAN, mid), side = (s.foot === 'L' ? 1 : -1) * (s.back ? -1 : 1), i0 = Math.sign(L) || 1, x = 0, fw = s.back ? -1 : 1, inner = side === i0; s.x = x; s.side = side; s.lean = L;
    const line = [[side * .05, .10], [side * .085, .06], [side * .36, -.16]], over0 = inner ? [[i0 * .17, .05], [i0 * .05, .02], [-i0 * .24, -.14]] : [[i0 * .11, .19], [-i0 * .05, .06], [-i0 * .37, -.12]]; s.path = line.map((p, k) => mix(p, over0[k], x)); if (s.dance) s.path[2] = [side * .2, -.12]; if (s.twizzle) s.path = [[0, 0], [0, 0], [side * .1, -.05]]; if (s.finish) s.path[2] = s.path[1]; if (s.still) s.path = [[side * .11, .03], [side * .11, .03], s.last ? [side * .11, .03] : [side * .3, -.1]]; if (HELD[s.hold]) s.path = [HELD[s.hold].ball, HELD[s.hold].ball, [side * .1, -.1]].map((p, k) => k < 2 ? [p[0] * fw, p[1] * fw] : p); });
  const byFoot = { L: strokes.filter(s => s.foot === 'L'), R: strokes.filter(s => s.foot === 'R') };
  /** A foot at a moment: [left, ahead, height], and how firmly it is on the ice. */
  function foot(T, k) {
    const all = byFoot[k]; let i = all.length - 1; while (i >= 0 && all[i].on > T) i--; const s = all[i], n = all[i + 1], lead = -Math.tan(tab(LEAN, T)) * .84;
    const during = (s, T) => { const push = clamp((s.t1 - s.t0) * .34, .16, .34), g = smooth(T, s.on, s.t1 - push), p = ease((T - s.t1 + push) / (push + s.off - s.t1 + .02)) * (s.quick ? .45 : 1); return mix(mix(s.path[0], s.path[1], g), s.path[2], p); }, up = s ? s.off : -9;
    let p, y = 0, firm = 1, out = 0; if (s && T <= up) p = during(s, T);
    else { const A = s ? during(s, up) : n.path[0], B = n ? n.path[0] : A, e = n ? n.on : up + 1.2, u = clamp((T - up) / (e - up), 0, 1), w = smooth(u, .3, 1), rise = Math.min(1, (e - up) / .5), sup = strokes.find(q => q.foot !== k && T >= q.on && T <= q.off); out = smooth(u, 0, .42) * (1 - smooth(u, .55, .95)) * rise; p = mix(A, B, w); p = [p[0], p[1] - .54 * out * (sup?.back ? -.85 : 1) * (1 - .4 * (s?.x || 0))]; y = (.25 * Math.sin(Math.PI * clamp(u * 1.05, 0, 1)) ** .8 + .02 * Math.sin(Math.PI * u)) * rise; firm = 1 - Math.min(1, smooth(u, 0, .16) * (1 - smooth(u, .86, 1)) * 1.0); }
    return { at: [p[0] + lead, p[1], y], firm, out };
  }
  // Still at the start and the end: both feet on the ice
  const stands = T => Math.max(1 - smooth(T, .35, .8), smooth(T, stop - .35, stop + .35));

  // 5. The rest of the body, following the feet.
  const looks = []; { let n = 0, d = 0; for (const s of strokes) { if (s.still && s.last) looks.push([s.t0 - .2, 'both']); else if (s.still) looks.push([-9, 'heart']); else if (s.twizzle) looks.push([s.t0, 'in']); else if (s.dance) looks.push([s.t0, DANCE[d++ % DANCE.length]]); else if (s.begin || s.finish) looks.push([s.t0, 'open']); else if (n++ % 2 === 0) looks.push([s.t0, GLIDE[(n >> 1) % GLIDE.length]]); } looks.sort((a, b) => a[0] - b[0]); }
  const armsAt = T => { let i = looks.length - 1; while (i > 0 && looks[i][0] > T) i--; const [t0, b] = looks[i], a = i ? looks[i - 1][1] : b, room = i < looks.length - 1 ? looks[i + 1][0] - t0 : 2, d = clamp(room * .95, .45, 1.1), o2 = {}; for (const k of FOOT) o2[k] = ARMS[a][k].map((v, j) => aim(v, ARMS[b][k][j], ease((T - t0 - (j ? .08 : 0)) / d))); return o2; };
  const footNow = T => { let i = strokes.length - 1; while (i > 0 && strokes[i].t0 > T) i--; return i; };
  function skate(T) {
    const h = tab(H, T), v = tab(V, T), lean = tab(LEAN, T), o1 = facing(T), yaw = h + o1, back = (1 - Math.cos(o1)) / 2, sgn = Math.cos(o1), i = footNow(T), s = strokes[i], p = strokes[i - 1] || s, u = clamp((T - s.t0) / .42, 0, 1), S = mix([p.foot === 'L' ? 1 : -1, p.dance ? 1 : 0, p.x || 0, p.twizzle ? 1 : 0], [s.foot === 'L' ? 1 : -1, s.dance ? 1 : 0, s.x || 0, s.twizzle ? 1 : 0], ease(u)), st = stands(T);
    const g = clamp((T - s.t0) / Math.max(.3, s.t1 - s.t0), 0, 1), long = s.begin || s.finish || s.hold ? .5 : 1, dip = (s.finish || s.last ? 0 : smooth(g, .55, 1)) * (1 - 0) + (s.begin && s.t0 >= 0 ? 0 : 1 - smooth(g, 0, .45));     // knee: deep at the change of foot, tall in between
    const h0 = lerp(.925, .815, dip * long * (1 + .15 * S[1])) - .02 * S[1] - .025 * S[2] * (1 - .5 * back); const inside = Math.tanh(lean * 9), deg = lean * 57.3;
    const pitch = lerp(6, 3, back) + 5 * dip * long + 4 * S[1] * Math.sin(T * 1.3), roll = deg * sgn, sway = S[0] * (1 - S[2] * .6);
    const r = { x: tab(X, T), z: tab(Z, T), rise: 0, h: lerp(h0, .948, st) - .86 * (1 - Math.cos(lean)), yaw, low: frame([pitch * (1 - st), roll * .8 + 2.5 * sway * (1 - st), (6 * sway + 10 * inside * sgn * S[2]) * (1 - st)]), arm: armsAt(T), palm: {}, give: { L: [0, 0, 0], R: [0, 0, 0] }, ball: {}, boot: {}, hint: {} };
    const twist = 9 * sway * (1 - S[3]) + 20 * inside * (sgn * (1 - .0 * back)) * S[2] + 16 * S[1] * Math.sin(T * 1.9 + 1); r.rib = frame([(pitch * .45 - 2) * (1 - st) - 5 * st, roll * .75 - 3 * sway * (1 - st) + 5 * S[1] * Math.sin(T * 1.4), twist * (1 - st)]);
    r.head = frame([-1 - 9 * S[1] * Math.max(0, Math.sin(T * .9)) - 6 * st * (T > stop ? 1 : 0), roll * .35, clamp(lerp(14 * inside, 62 * Math.sign(inside * sgn || 1) * smooth(Math.abs(inside), 0, .25) , back) * (1 - S[3]) + twist * .35, -78, 78) * (1 - st)]);
    for (const k of FOOT) { const f = foot(T, k), m = k === 'L' ? 1 : -1, at = f.at.slice(); const own = [m * .105 * Math.cos(o1), k === 'L' ? .03 : -.02]; const x = lerp(at[0], own[0], st), z = lerp(at[1], own[1], st), y = lerp(at[2], 0, st);
      const bend = .04 + pitch / 57.3 * .30, q = turnY([x, 0, z], -o1); r.ball[k] = [q[0], y, q[2] + bend * (1 - st)]; r.firm = r.firm || {}; r.firm[k] = Math.max(f.firm, st);
      const out = .5 * f.out + .1, tip = (.75 * f.out + .06) * (1 - r.firm[k]), a = m * out, c = Math.cos(tip), sn = Math.sin(tip), z0 = [Math.sin(a) * c, -sn, Math.cos(a) * c], x0 = [Math.cos(a), 0, -Math.sin(a)]; r.boot[k] = [x0, cross(z0, x0), z0]; r.hint[k] = [m * (.12 + .5 * f.out * (1 - r.firm[k])), .1, 1]; r.palm[k] = palmOf(r.arm[k][1]); }
    // Arms that never hang quite still
    settleHeight(r); for (const k of FOOT) { const m = k === 'L' ? 1 : -1, lift = .06 * Math.sin(T * 1.55 + (m > 0 ? 0 : 1.1)) * (1 - st); r.arm[k] = r.arm[k].map((v, j) => unit([v[0], v[1] + lift * (j ? 1.3 : 1), v[2]])); }
    const hold = [s, p].find(q => q.hold && T < q.t1); if (hold?.hold === 'cross') return crossing(r, hold, T, lean); if (hold) { const d = Math.min(1.6, (hold.t1 - hold.t0) * .38), w = ease((T - hold.t0 - .1) / d) * (1 - ease((T - hold.t1 + d + .15) / d)); if (w > 0) return held(r, hold, w, lean); }
    return r;
  }
  // Which way the chest opens is settled once for the whole position, from the curve in the middle of it
  const sideOf = s => s.open || (s.open = tab(LEAN, (s.t0 + s.t1) / 2) > 0 ? -1 : 1);
  // No higher than the leg on the ice can reach
  const settleHeight = r => { for (const k of FOOT) { const m = k === 'L' ? 1 : -1, an = sub(r.ball[k], on(r.boot[k], BALL)), top = Math.sqrt(Math.max(.2, (D.thigh + D.shin - .008) ** 2 - (an[0] - m * D.hip) ** 2 - an[2] ** 2)) + an[1]; if (top < r.h) r.h = lerp(r.h, top, smooth(r.firm[k], .1, .9)); } return r; };
  /** Crossovers: whole cycles from the first to the last moment of the stroke, leaning as the curve asks. */
  function crossing(r, s, T, lean) {
    const n = Math.max(1, Math.round((s.t1 - s.t0 - .2) / 1.3)), u = clamp((T - s.t0 - .12) / (s.t1 - s.t0 - .12), 0, 1) * n, t = cross0(s.back ? 'back' : 'ahead', u, s.dir), face = t.turn + (s.back ? Math.PI : 0), ax = turnY([0, 0, 1], -face), left = turnY([1, 0, 0], -face), c = Math.cos(lean), q = Math.sin(lean);
    const tip = f => f.map(v => { const x = dot(v, left), y = v[1], z = dot(v, ax); return add(add([0, y * c - x * q, 0], left, x * c + y * q), ax, z); });
    for (const g of ['low', 'rib', 'head']) t[g] = tip(t[g]); for (const k of FOOT) t.ball[k] = add(t.ball[k], left, -Math.tan(lean) * .84);
    t.h -= .86 * (1 - c); t.x = r.x; t.z = r.z; t.yaw = r.yaw + t.turn; settleHeight(t);
    const w = ease((T - s.t0 + .06) / .42) * (1 - ease((T - s.t1 + .4) / .42)), m = between(r, t, w, true); m.firm = w >= 1 ? t.firm : w <= 0 ? r.firm : { L: lerp(r.firm.L, t.firm.L, w), R: lerp(r.firm.R, t.firm.R, w) }; return m;
  }
  function held(r, s, w, lean) {
    if (HELD[s.hold]) { const Q = HELD[s.hold], P = Q.P, t = { ...r, h: Q.h - .95 * (1 - Math.cos(lean)) - .01, low: tilt(P.low, lean * .8), rib: tilt(P.rib, lean * .8), head: tilt(P.head, lean * .3), arm: P.arm, palm: P.palm, ball: { L: [Q.ball[0] - Math.tan(lean) * .84, 0, Q.ball[1]], R: [Q.free[0], Q.h + Q.free[1], Q.free[2]] }, boot: { L: r.boot.L, R: P.boot.R }, hint: { L: [.02, 0, 1], R: [-.2, -.6, .3] } }; return { ...between(r, t, w, true), firm: { L: 1, R: r.firm.R * (1 - w) } }; }
    // Ina Bauer: the same open hips, but one knee deep in front, the other leg long behind, and the back arched
    if (s.hold === 'bauer') { const side = sideOf(s), a = side * Math.PI / 2, lead = side > 0 ? 'R' : 'L', m = side > 0 ? -1 : 1, dir = q => { const z = [q, 0, 0]; return [cross([0, 1, 0], z), [0, 1, 0], z]; }, z = .03 + Math.tan(-side * lean) * .8, t = { ...r, h: .80, yaw: r.yaw + a, low: frame([-8, m * -4, 0]), rib: frame([-26, m * -3, 0]), head: frame([-20, 0, -side * 30]), arm: { L: ARMS.wide.L, R: ARMS.wide.R }, ball: { L: [], R: [] }, boot: { L: dir(1), R: dir(-1) }, hint: { L: [1, 0, .5], R: [-1, 0, .5] } }; for (const k of FOOT) { const q = k === 'L' ? 1 : -1; t.ball[k] = k === lead ? [q * .27, 0, z + .09] : [q * .52, 0, z - .07]; t.palm[k] = palmOf(t.arm[k][1]); } return { ...between(r, t, w, true), firm: { L: 1, R: Math.max(r.firm.R * (1 - w), smooth(w, .6, 1)) }, eagle: w }; }
    // Spread eagle: both blades on one line, heels together, chest open to the outside of the curve
    const side = sideOf(s), a = side * Math.PI / 2, dir = q => { const z = [q, 0, 0]; return [cross([0, 1, 0], z), [0, 1, 0], z]; }, t = { ...r, h: .885, yaw: r.yaw + a, low: frame([-6, 0, 0]), rib: frame([-14, 0, 0]), head: frame([-4, 0, -side * 35]), arm: { L: ARMS.wide.L, R: ARMS.wide.R }, ball: { L: [.30, 0, .03 + Math.tan(-side * lean) * .84], R: [-.30, 0, .03 + Math.tan(-side * lean) * .84] }, boot: { L: dir(1), R: dir(-1) }, hint: { L: [1, 0, .5], R: [-1, 0, .5] } }; return { ...between(r, t, w, true), firm: { L: 1, R: Math.max(r.firm.R * (1 - w), smooth(w, .6, 1)) }, eagle: w };
  }
  const tilt = (f, a) => { const c = Math.cos(a), s = Math.sin(a); return f.map(v => [v[0] * c + v[1] * s, -v[0] * s + v[1] * c, v[2]]); };

  // 6. Put together: elements where they are, skating everywhere else, melted into each other in between.
  const find = T => placed.find(P => T >= P.a && T <= P.b);
  function bare(T) {
    const P = find(T); if (!P) return skate(T); const w = T < P.a + WIN ? 1 - ease((T - P.a) / WIN) : T > P.b - WIN ? ease((T - P.b + WIN) / WIN) : 0, r = P.look(T); r.x = tab(X, T); r.z = tab(Z, T); r.firm = { L: 0, R: 0 }; const l = T - P.at; r.join = P.E.joined.some(([a, b]) => l > a && l < b); if (!w) return r;
    const s = skate(T), m = between(r, s, w); m.firm = { L: s.firm.L * w, R: s.firm.R * w }; return m;
  }
  const spot = (r, k) => { const q = turnY(r.ball[k], r.yaw); return [q[0] + r.x, q[2] + r.z]; };
  function whole(T) {
    const r = bare(T), need = FOOT.filter(k => r.firm[k] > .01); if (!need.length) return r;
    // A blade on the ice points the way it slides, whatever the body above it does
    const e = .012, a = bare(Math.max(0, T - e)), b = bare(Math.min(END, T + e)), h = tab(H, T); for (const k of need) { const p = spot(a, k), q = spot(b, k), i = footNow(T), s = strokes[i]; if (s.twizzle && s.foot === k) { const w = smooth(T, s.t0 + .1, s.t0 + .35) * (1 - smooth(T, s.t1 - .3, s.t1 - .08)); if (w > .99) continue; }
      const vx = (q[0] - p[0]) / (2 * e) + Math.sin(h) * .25, vz = (q[1] - p[1]) / (2 * e) + Math.cos(h) * .25, z = turnY(r.boot[k][2], r.yaw), mine = s.hold === 'cross' ? s : byFoot[k].filter(q => q.on <= T + .1).pop() || byFoot[k][0]; let to = wrap(Math.atan2(vx, vz) + mine.back * Math.PI - Math.atan2(z[0], z[2])); const tw = s.twizzle && s.foot === k ? 1 - smooth(T, s.t0 + .1, s.t0 + .35) * (1 - smooth(T, s.t1 - .3, s.t1 - .08)) : 1; to *= r.firm[k] * tw * (1 - stands(T)); r.boot[k] = r.boot[k].map(v => turnY(v, to)); }
    return r;
  }
  const cache = new Map();
  function state(T) {
    T = clamp(T, 0, END); const key = Math.round(T * 1920); if (cache.has(key)) return cache.get(key); const r = whole(T), pose = joints(r); let low = 9; for (const k of FOOT) for (const q of BLADE) low = Math.min(low, pose.an[k][1] + on(pose.boot[k], q)[1]); pose.low = low;
    const s = { t: T, x: r.x, z: r.z, done: 0, spin: 0, rise: r.rise, pose }; for (const g of ['hi', 'kn', 'an', 'sh', 'el', 'ha']) for (const k of FOOT) pose[g][k] = pose[g][k]; if (cache.size > 400) cache.clear(); cache.set(key, s); return s;
  }
  const land = placed.flatMap(P => P.E.air.map(([, b]) => P.at + b)), off0 = placed.flatMap(P => P.E.air.map(([a]) => P.at + a));
  return { program: true, START: 0, END, T: END, PRE: 0, short: 0, strokes: [], state, late, placed: placed.map(P => ({ id: P.id, at: P.at, a: P.a, b: P.b })), gaps: gaps.map(q => ({ t0: q.t0, t1: q.t1, v: q.v, cost: q.cost })), steps: strokes, takeoffs: off0, landings: land,
    path: T => ({ x: tab(X, T), z: tab(Z, T), h: tab(H, T), v: tab(V, T), lean: tab(LEAN, T) }),
    /** Where a blade touches the ice now, for the line it leaves. */
    touch(T, k) { const p = state(T), b = Math.min(...BLADE.map(q => p.pose.an[k][1] + on(p.pose.boot[k], q)[1])); if (b > .02) return null; const q = add(p.pose.an[k], on(p.pose.boot[k], BALL)); return [q[0] + p.x, q[2] + p.z]; } };
}
