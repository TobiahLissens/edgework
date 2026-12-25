// Spins. The held positions, the change of foot, the moves from one position to the next and the speeds are measured from broadcasts of
// the 2026 Grand Prix (spinposes.js). The way in and out follows a recorded skater, and the flying entry and the rise are set by hand.
// The body is always balanced over the blade, and the speed follows from how far its weight is from the axis.
// Body frame: x to the skater's left, y up, z the way she faces. Turns counter-clockwise on the left foot.
import { build as buildJump, kit, D } from './movement.js';
import { SEEN, BETWEEN } from './spinposes.js';

const { reach, blend, MIX, SPINE, BLADE, add, sub, mul, dot, cross, unit, len, on, off, clamp, smooth } = kit, TAU = Math.PI * 2, R = Math.PI / 180;
const turnY = (v, a) => { const s = Math.sin(a), c = Math.cos(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
const frame = ([p, r, y]) => { const a = p * R, b = r * R, X = v => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)], Z = v => [v[0] * Math.cos(b) + v[1] * Math.sin(b), -v[0] * Math.sin(b) + v[1] * Math.cos(b), v[2]]; return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => turnY(X(Z(v)), y * R)); };

// pel, rib, head: [forward pitch, side lean to the left, turn to the left] in degrees. h: hip height.
// legL / legR: thigh direction, shin direction, toe point, turn-out. armL / armR: upper and lower arm, seen from the ribs. grab: hands hold the free blade.
const K = {
  // free leg swings wide around while the skating knee is still deep
  swing: { pel: [16, 0, 4], rib: [16, 4, 14], head: [6, 0, 18], h: .77, legL: [[.04, -.85, .55], [0, -1, -.32], 0, 6], legR: [[-.9, -.4, .16], [-.88, -.46, .1], 50, 40], armL: [[.8, -.28, .52], [.55, .0, .84]], armR: [[-.88, -.3, .1], [-.95, -.02, .2]] },
  open: { pel: [4, 0, 0], rib: [0, 0, 0], head: [3, 0, 6], h: .915, legL: [[.02, -1, .14], [0, -1, -.08], 0, 6], legR: [[-.42, -.42, .8], [-.22, -.62, .75], 55, 35], armL: [[.82, -.22, .52], [.2, .08, .97]], armR: [[-.9, -.3, .3], [-.5, -.02, .86]] },
  U: { pel: [1, 0, 0], rib: [-3, 0, 0], head: [2, 0, 5], h: .945, legL: [[.0, -1, .02], [0, -1, 0], 0, 4], legR: [[.12, -.93, .34], [.2, -.97, .02], 58, 20], armL: [[.34, -.9, .34], [-.62, .62, .56]], armR: [[-.34, -.9, .34], [.62, .62, .46]] },
  L: { pel: [-2, 0, 0], rib: [-44, 0, 0], head: [-84, 0, 0], h: .925, legL: [[0, -1, .14], [0, -1, -.1], 0, 6], legR: [[-.42, -.78, -.46], [-.1, -.32, -.94], 58, 50], armL: [[.42, .72, .62], [-.62, .66, .42]], armR: [[-.42, .72, .62], [.62, .66, .42]] },
  B: { pel: [62, 0, 0], rib: [10, 0, 0], head: [-14, 0, 0], h: .935, legL: [[0, -1, .02], [0, -1, 0], 0, 4], legR: [[-.08, .89, -.45], [.08, .93, .36], 38, 10], armL: [[.3, .85, -.2], [-.3, .9, -.3]], armR: [[-.3, .85, -.2], [.3, .9, -.3]], grab: 1 },
  S: { pel: [38, 0, 0], rib: [66, 0, 0], head: [34, 0, 0], h: .475, legL: [[0, 0, 1], [0, -1, -.4], 0, 6], legR: [[-.1, -.2, .97], [.1, -.28, .95], 50, 32], armL: [[.42, -.34, .84], [-.12, .16, .97]], armR: [[-.22, -.5, .84], [.42, -.1, .9]] },
  C: { pel: [84, 0, 0], rib: [76, 0, 6], head: [30, 0, 8], h: .935, legL: [[0, -1, .03], [0, -1, 0], 0, 4], legR: [[-.08, .14, -.98], [-.02, .22, -.97], 56, 34], armL: [[.93, -.12, .1], [.9, .1, .36]], armR: [[-.86, .06, -.5], [-.8, .12, -.6]] },
  S0: { h: .69, pel: [20, 0, 0], rib: [44, 0, 0], legR: [[-.12, -.42, .9], [.08, -.56, .82], 45, 30] },
  C0: { pel: [46, 0, 0], rib: [38, 0, 5], head: [8, 0, 8], legR: [[-.1, -.42, -.9], [-.06, -.3, -.95], 50, 34] },
  L0: { rib: [-14, 0, 0], head: [-24, 0, 0] },
  B0: { pel: [34, 0, 0], rib: [10, 0, 0], head: [0, 0, 0], legR: [[-.3, -.25, -.92], [-.05, .7, -.7], 45, 25], grab: 0, armL: [[.9, -.1, .3], [.85, .2, .4]], armR: [[-.6, -.45, -.65], [-.2, .15, -.97]] },
  // in the air on the way into a flying camel: chest down, both legs open behind her
  fly: { pel: [58, 0, 0], rib: [46, 0, 0], head: [10, 0, 0], h: .9, legL: [[.16, -.62, -.77], [.12, -.55, -.83], 45, 25], legR: [[-.22, -.72, -.5], [-.1, -.8, -.55], 45, 25], armL: [[.9, -.1, .3], [.85, .1, .5]], armR: [[-.9, -.1, .3], [-.85, .1, .5]] },
  // a long line on one foot while gliding: chest up, free leg stretched low behind
  line: { pel: [26, 0, 0], rib: [2, 0, -8], head: [-8, 0, -6], h: .925, legL: [[.01, -1, .03], [0, -1, 0], 0, 6], legR: [[-.2, -.6, -.78], [-.14, -.5, -.86], 58, 40], armL: [[.62, .3, .72], [.42, .42, .8]], armR: [[-.88, -.22, -.3], [-.92, .02, -.3]] },
  rise: { pel: [2, 0, 0], rib: [-2, 0, 0], head: [2, 0, 4], h: .935, legL: [[0, -1, .06], [0, -1, -.03], 0, 5], legR: [[-.16, -.93, .3], [-.1, -.98, -.08], 55, 25], armL: [[.62, -.62, .48], [.05, .1, 1]], armR: [[-.7, -.6, .4], [-.25, .05, .97]] }
};
for (const k of ['S', 'C', 'L', 'B']) K[k + 0] = { ...K[k], ...K[k + 0] };
// One way to write down any pose, set by hand or taken from a recording: frames for pelvis, ribs and head, directions for the limbs.
const FLAT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], BALL = [0, -.132, .045], loc = (f, v) => f.map(c => dot(c, v)), rel = (f, g) => g.map(c => loc(f, c));
const aim = (x, y, u) => { const p = unit(x), q = unit(y), g = Math.acos(clamp(dot(p, q), -1, 1)); return g < .02 || g > 3.1 ? unit(add(mul(p, 1 - u), q, u)) : unit(add(mul(p, Math.sin((1 - u) * g)), q, Math.sin(u * g))); };
const NONE = [0, 0], pose = P => { const low = frame(P.pel), rib = frame(P.rib), o = { low, rib, head: frame(P.head), h: P.h, grab: P.grab ? [1, 1] : NONE, grabL: NONE, leg: {}, boot: {}, arm: {}, palm: {}, free: 1 };
  for (const s of ['L', 'R']) { const m = s === 'L' ? 1 : -1, [a, b, pf, to] = P['leg' + s], S2 = unit(b); o.leg[s] = [unit(a), S2]; o.arm[s] = P['arm' + s].map(unit);
    if (s === 'L') { const zz = turnY([0, 0, 1], to * R); o.boot.L = [cross([0, 1, 0], zz), [0, 1, 0], zz]; } else { let f = unit(off(low[2], S2)); const c = cross(S2, f), q = -m * to * R; f = add(mul(f, Math.cos(q)), c, Math.sin(q)); const p = pf * R, z = add(mul(f, Math.cos(p)), S2, Math.sin(p)), y = add(mul(S2, -Math.cos(p)), f, Math.sin(p)); o.boot.R = [cross(y, z), y, z]; }
    const pz = o.arm[s][1], px = unit(off([0, .45, .8], pz)); o.palm[s] = [px, pz, cross(px, pz)]; }
  return o; };
const POSE = {}; for (const k in K) POSE[k] = pose(K[k]);
/** The same position on the other foot. */
const flip = v => [-v[0], v[1], v[2]], flipF = f => [mul(flip(f[0]), -1), flip(f[1]), flip(f[2])];
const mirrored = P => { const o = { low: flipF(P.low), rib: flipF(P.rib), head: flipF(P.head), h: P.h, grab: [P.grabL[1], P.grabL[0]], grabL: [P.grab[1], P.grab[0]], leg: {}, boot: {}, arm: {}, palm: {}, free: 1, rate: P.rate }; for (const [a, b] of [['L', 'R'], ['R', 'L']]) { o.leg[a] = P.leg[b].map(flip); o.boot[a] = flipF(P.boot[b]); o.arm[a] = P.arm[b].map(flip); const px = flip(P.palm[b][0]), pz = flip(P.palm[b][1]); o.palm[a] = [px, pz, cross(px, pz)]; } return o; };
// What was measured, as numbers: x and y of the pelvis, ribs and head frames, hip height, thigh and shin, each boot, upper and
// lower arm, how firmly each hand holds the free blade, and turns a second. Always written as if she stands on the left foot.
const unpack = n => { let i = 0; const v = () => unit([n[i++], n[i++], n[i++]]), two = () => { const x = v(), y = unit(off(v(), x)); return [x, y, cross(x, y)]; }, o = { low: two(), rib: two(), head: two(), h: n[i++], grabL: NONE, leg: {}, boot: {}, arm: {}, palm: {}, free: 1 };
  for (const s of 'LR') o.leg[s] = [v(), v()]; for (const s of 'LR') o.boot[s] = two(); for (const s of 'LR') { o.arm[s] = [v(), v()]; const pz = o.arm[s][1], px = unit(off([0, .45, .8], pz)); o.palm[s] = [px, pz, cross(px, pz)]; }
  o.grab = [n[i++], n[i++]]; o.rate = n[i]; return o; };
for (const k in SEEN) POSE[k] = unpack(SEEN[k]);
const WAY = {}; for (const k in BETWEEN) { const [a, b] = k.split('>'), l = BETWEEN[k].poses.map(unpack); WAY[k] = { seconds: BETWEEN[k].seconds, poses: l }; WAY[a + '~>' + b + '~'] = { seconds: BETWEEN[k].seconds, poses: l.map(P => mirrored(P)) }; }
for (const k of Object.keys(POSE)) POSE[k + '~'] = mirrored(POSE[k]);
// Legs lead, the trunk follows, arms and head come last: nobody moves every limb at once.
const ease = u => { u = clamp(u, 0, 1); return u * u * u * (u * (6 * u - 15) + 10); };
const grips = (a, b, u) => [0, 1].map(i => ((a || NONE)[i]) * (1 - u) + ((b || NONE)[i]) * u);
const mix = (a, b, v, lag = .16) => { const u = ease(v / (1 - lag)), w = ease((v - lag * .4) / (1 - lag)), z = ease((v - lag) / (1 - lag)), o = { low: blend(a.low, b.low, u), rib: blend(a.rib, b.rib, w), head: blend(a.head, b.head, z), h: a.h + (b.h - a.h) * u, grab: grips(a.grab, b.grab, z), grabL: grips(a.grabL, b.grabL, z), leg: {}, boot: {}, arm: {}, palm: {} };
  for (const s of ['L', 'R']) { o.leg[s] = a.leg[s].map((d, i) => aim(d, b.leg[s][i], u)); o.boot[s] = blend(a.boot[s], b.boot[s], u); o.arm[s] = a.arm[s].map((d, i) => aim(d, b.arm[s][i], i ? z : (w + z) / 2)); o.palm[s] = blend(a.palm[s], b.palm[s], z); } return o; };

// Along measured moments: a smooth line that passes close by each of them.
const between = (a, b, u) => { const o = { low: blend(a.low, b.low, u), rib: blend(a.rib, b.rib, u), head: blend(a.head, b.head, u), h: a.h + (b.h - a.h) * u, grab: grips(a.grab, b.grab, u), grabL: grips(a.grabL, b.grabL, u), leg: {}, boot: {}, arm: {}, palm: {} }; for (const s of 'LR') { o.leg[s] = a.leg[s].map((d, i) => aim(d, b.leg[s][i], u)); o.boot[s] = blend(a.boot[s], b.boot[s], u); o.arm[s] = a.arm[s].map((d, i) => aim(d, b.arm[s][i], u)); o.palm[s] = blend(a.palm[s], b.palm[s], u); } return o; };
const along = (l, u) => { const n = l.length - 1, x = clamp(u, 0, 1) * (n + 1) - .5, i = Math.floor(x + .5), v = x + .5 - i, g = q => l[clamp(q, 0, n)]; return between(between(g(i - 1), g(i), (1 + v) / 2), between(g(i), g(i + 1), v / 2), v); };

// The way in and the way out are a real skater's: the step onto the left forward outside edge from a recorded Axel, and the glide after its landing.
function reader(M) {
  const cache = new Map(); return t => { const key = Math.round(t * 480); if (cache.has(key)) return cache.get(key); const s = M.state(key / 480), p = s.pose, d = sub(p.hi.L, p.hi.R), yaw = Math.atan2(-d[2], d[0]), q = v => turnY(v, -yaw), fr = f => f.map(q), hip = mul(add(p.hi.L, p.hi.R), .5), o = { yaw, low: fr(p.spine[0].q), rib: fr(p.spine[2].q), head: fr(p.spine[4].q), h: hip[1], grab: NONE, grabL: NONE, leg: {}, boot: {}, arm: {}, palm: {}, ball: {}, off: {}, at: [s.x + hip[0], 0, s.z + hip[2]] };
    for (const k of 'LR') { o.leg[k] = [unit(q(sub(p.kn[k], p.hi[k]))), unit(q(sub(p.an[k], p.kn[k])))]; o.boot[k] = fr(p.boot[k]); o.arm[k] = [sub(p.el[k], p.sh[k]), sub(p.ha[k], p.el[k])].map(v => loc(o.rib, unit(q(v)))); o.palm[k] = rel(o.rib, fr(p.palm[k])); const b = add(p.an[k], on(p.boot[k], BALL)); o.ball[k] = [b[0] + s.x, 0, b[2] + s.z]; o.off[k] = q([hip[0] - b[0], 0, hip[2] - b[2]]); }
    cache.set(key, o); return o; }; }
// Everything hung from the hips, which sit at the origin.
function hang(P) {
  const fr = [...MIX.map(u => blend(P.low, P.rib, u)), blend(P.rib, P.head, .5), P.head], spine = fr.map(q => ({ q }));
  spine[0].p = on(fr[0], [0, .02, 0]); for (let i = 1; i < 5; i++) spine[i].p = add(spine[i - 1].p, on(fr[i - 1], SPINE[i]));
  const trunk = p => add(spine[2].p, on(fr[2], [p[0], p[1] - .221, p[2] + .008])), o = { hi: {}, kn: {}, an: {}, sh: {}, el: {}, ha: {}, axis: {}, boot: { ...P.boot }, palm: {}, hint: {}, spine, low: P.low, top: P.rib, neck: trunk([0, D.trunk, 0]) };
  for (const s of ['L', 'R']) { const [a, b] = P.leg[s]; o.hi[s] = on(P.low, [(s === 'L' ? 1 : -1) * D.hip, 0, 0]); o.an[s] = add(add(o.hi[s], a, D.thigh), b, D.shin); o.hint[s] = add(off(a, unit(sub(o.an[s], o.hi[s]))), P.low[2], .02); }
  return o;
}
function arms(o, P) {
  for (const s of ['L', 'R']) { const n = s === 'L' ? 0 : 1, gR = (P.grab || NONE)[n], gL = (P.grabL || NONE)[n], held = gL > gR ? 'L' : 'R', grip = Math.max(gL, gR), m = s === 'L' ? 1 : -1, [a, b] = P.arm[s].map(v => on(o.top, v)); o.sh[s] = add(on(o.top, [m * D.shoulder, 0, 0]), o.neck); if (P.give) o.sh[s] = add(o.sh[s], on(o.top, P.give[s])); let goal = add(add(o.sh[s], a, D.upper), b, D.fore);
    if (grip > 0) { const g = add(o.an[held], on(o.boot[held], [m * .035, -.1, s !== held ? .07 : .0])); goal = add(mul(goal, 1 - grip), g, grip); }
    const r = reach(o.sh[s], goal, D.upper, D.fore, add(add(off(a, unit(sub(goal, o.sh[s]))), o.top[2], -.03), on(o.top, [m * 1, .1, .15]), 3 * smooth(grip, 0, .25))); o.el[s] = r.joint; o.ha[s] = r.end; o.axis['arm' + s] = r.axis; const f = P.palm[s].map(c => on(o.top, c)), pz = unit(grip > 0 ? add(mul(f[1], 1 - grip), unit(sub(r.end, r.joint)), grip) : f[1]), px = unit(off(f[0], pz)); o.palm[s] = [px, pz, cross(px, pz)]; }
}
const legIK = (o, s, goal, bend) => { const r = reach(o.hi[s], goal, D.thigh, D.shin, bend); o.kn[s] = r.joint; o.an[s] = r.end; o.axis['leg' + s] = r.axis; return r.miss; };
const masses = o => { const m = (a, b, u) => add(mul(a, 1 - u), b, u), l = [[21, m([0, 0, 0], o.neck, .5), .014], [4, add(o.spine[4].p, on(o.spine[4].q, [0, .09, .01])), .008]]; for (const s of 'LR') l.push([1.35, m(o.sh[s], o.el[s], .45), .002], [1.1, m(o.el[s], o.ha[s], .6), .003], [7, m(o.hi[s], o.kn[s], .43), .005], [2.3, m(o.kn[s], o.an[s], .43), .003], [1.6, add(o.an[s], on(o.boot[s], [0, -.05, .04])), .008]); return l; };
const centre = l => { let W = 0, c = [0, 0, 0]; for (const [w, p] of l) { W += w; c = add(c, p, w); } return mul(c, 1 / W); };

// One support foot s, blade ball on the ice at the origin: where are the hips when she is in balance? tip: lean into a curve.
function stand(P, s, tip) {
  const o = hang(P), f = P.boot[s], foot = mul(on(f, BALL), -1); for (const q of 'LR') legIK(o, q, o.an[q], o.hint[q]); arms(o, P);
  let hip = [0, P.h, 0]; for (let i = 0; i < 7; i++) { legIK(o, s, sub(foot, hip), add(f[2], [0, .2, 0])); const c = add(centre(masses(o)), hip); hip = [hip[0] + (tip * c[1] - c[0]) * .9, P.h, hip[2] - c[2] * .9]; }
  for (let i = 0; i < 40 && len(sub(foot, add(hip, o.hi[s]))) > D.thigh + D.shin - .003; i++) hip[1] -= .004;   // a straight leg may be too short for the height
  return { hip, foot, f };
}

const SPINS = { U: { rate: 4.3, via: ['swing', 'open'] }, L: { rate: 2.5, via: ['swing', 'open'] }, S: { rate: 2.7, via: ['swing'] }, C: { rate: 1.9, via: [] }, Co: { rate: 1.9, via: [] } };
/** The positions a spin goes through, on the first foot and after a change of foot. Higher levels ask for harder positions. */
const plan = (kind, level, change) => { const hard = level > 2, [a, b] = { U: [['U'], ['U']], L: hard ? [['LO', 'L', 'B'], ['I']] : [['LO', 'L'], ['U']], S: hard ? [['SF', 'ST'], ['SS', 'ST']] : [['SF'], ['SF']], C: hard ? [['C', 'CD'], ['C', 'CD']] : [['C'], ['C']], Co: change ? hard ? [['C', 'SS'], ['ST', 'I']] : [['C', 'SF'], ['SF', 'U']] : hard ? [['C', 'ST', 'I'], []] : [['C', 'SF', 'U'], []] }[kind]; return change ? [a.length > 2 ? a.slice(0, 2) : a, b] : [a, []]; };
let real; const E0 = -1.2;
export function build(o) {
  const { kind, level = 4, turns, clip, flying, change } = o, sp0 = SPINS[kind], sp = flying ? { ...sp0, via: ['swing'] } : sp0;
  // Flying spins land on the other foot and stay there; a change of foot splits the positions over both.
  const [one, two] = plan(kind, o.seconds && o.seconds < (change ? 11 : 8.5) ? 1 : level, change), list = [...one.map(k => flying ? k + '~' : k), ...two.map(k => flying ? k : k + '~')], dt = 1 / 240; if (!real) real = buildJump(clip, { turns: 2 }); const rec = real.read || (real.read = reader(real)), OUT = real.T + .32;
  const inertia = (P, foot = 'L') => { const c = stand(P, foot, 0), h = hang(P); for (const q of 'LR') legIK(h, q, h.an[q], h.hint[q]); legIK(h, foot, sub(c.foot, c.hip), [0, 0, 1]); arms(h, P); let I = 0; for (const [m, p, k] of masses(h)) { const q = add(p, c.hip); I += m * (q[0] ** 2 + q[2] ** 2 + k); } return I; };
  const I0 = inertia(POSE[one[0]]), Iat = {}; for (const k of new Set(['swing', 'open', 'rise', 'U', 'XA', 'XB', 'XA~', 'XB~', ...list])) Iat[k] = inertia(POSE[k], k.endsWith('~') ? 'R' : 'L');
  // Leave the recording while she is gliding on the left foot; the camel leaves earlier, before the free leg swings through.
  const B0 = !sp.via.length ? -.46 : -.4, TB = B0 - E0, recIn = t => rec(t <= TB ? E0 + t : B0 + .22 * (1 - Math.exp(-(t - TB) / .22)));
  const keys = [[TB, 'in']]; let t = TB; for (const k of sp.via) { t += k === 'swing' ? .42 : .42; keys.push([t, k]); } const steps = []; if (flying) { const sit = kind === 'S'; steps.push([t + .02, .46, 'R', sit ? .30 : .24]); keys.push([t + .26, sit ? 'S~' : 'fly']); keys.push([t + .52, sit ? 'S~' : kind === 'C' || kind === 'Co' ? 'C0~' : 'open~']); t += .52 + .45; } else t += kind === 'U' ? 1.25 : sp.via.length ? .7 : .95; keys.push([t, list[0]]); const T3 = t;
  // Pulling the weight in speeds her up. The square root allows for what is lost on the ice while she changes position.
  // Where the real turning speed of a position was measured, that is the speed she gets.
  const pull = I => Math.min(sp.rate * Math.sqrt(I0 / I), 4.8), tuned = k => POSE[k]?.rate ? POSE[k].rate / pull(Iat[k]) : 0, tune = t => { let a = null, b = null; for (const [q, k] of keys) { const v = tuned(k); if (!v) continue; if (q <= t) a = [q, v]; else { b = [q, v]; break; } } return !a && !b ? 1 : !a ? b[1] : !b ? a[1] : a[1] + (b[1] - a[1]) * smooth(t, a[0], b[0]); };
  const speed = (I, t) => pull(I) * tune(t) * TAU, turn = k => Math.max(1.35, WAY[k]?.seconds ?? 0);   // never as hasty as the quickest skater
  const spare = o.seconds ? Math.max(.9, (o.seconds - t - list.reduce((a, k, i) => a + (i && k.endsWith('~') === list[i - 1].endsWith('~') ? turn(list[i - 1] + '>' + k) : i ? 1.54 : 0), 0) - (list[list.length - 1][0] === 'U' ? .5 : .85) - (real.END - OUT)) / list.length) : 0;
  const holds = []; list.forEach((k, i) => { const n = list.length > 1 ? Math.max(3, Math.round(turns / 2)) : turns, d = spare || n * TAU / speed(Iat[k], t); holds.push([t, t + d, k, n]); keys.push([t + d, k]); t += d; if (i < list.length - 1) { const to = list[i + 1].endsWith('~') ? '~' : ''; if (k.endsWith('~') !== !!to) { t += .55; keys.push([t, 'XA' + (to ? '' : '~')]); steps.push([t, .3, to ? 'R' : 'L', 0]); t += .34; keys.push([t, 'XB' + to]); t += .65; } else t += turn(k + '>' + list[i + 1]); keys.push([t, list[i + 1]]); } });
  const TE = t, on2 = list[list.length - 1].endsWith('~'); t += list[list.length - 1][0] === 'U' ? .5 : .85; keys.push([t, on2 ? 'rise~' : 'rise']); const TX = t; if (!on2) steps.push([TX, .3, 'R', 0]); const XB = .5, END = TX + real.END - OUT - .02, recOut = t => rec(OUT + Math.max(0, t - TX));
  keys.push([TX + XB, 'out']); const get = (k, t) => k === 'in' ? recIn(t) : k === 'out' ? recOut(t) : POSE[k];
  // Small movements that never quite stop: a slow sway of the ribs and arms while she holds a position
  const alive = (P, t) => { const g = smooth(t, T3 - .3, T3 + .3) * (1 - smooth(t, TE - .1, TE + .3)); if (g <= 0 || Math.max(...(P.grab || NONE), ...(P.grabL || NONE)) > .5) return P; const w = (a, b, c) => Math.sin(t * a + c) * b * g, tilt = (d, x, y) => unit([d[0] + x, d[1] + y, d[2]]); return { ...P, h: P.h + w(2.3, .004, 0), arm: { L: P.arm.L.map((d, i) => tilt(d, w(1.9, .02, i), w(2.6, .035, i + .5))), R: P.arm.R.map((d, i) => tilt(d, w(2.1, .02, i + 2), w(2.4, .035, i + 1.7))) } }; };
  const poseAt = t => { if (t <= TB) return recIn(t); if (t >= TX + XB) return recOut(t); let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++; const [a, p] = keys[i], [b, q] = keys[i + 1]; if (p !== q && WAY[p + '>' + q]) { const w = WAY[p + '>' + q]; return along([POSE[p], ...w.poses, POSE[q]], (t - a) / (b - a)); } return alive(p === q ? POSE[p] : mix(get(p, t), get(q, t), (t - a) / (b - a), q === 'out' ? .05 : .16), t); };
  // Turn and travel, step by step: the recording's own until TB, then the glide tightens into the spin.
  const N = Math.ceil(END / dt) + 2, yaw = new Float64Array(N), rate = new Float64Array(N), X = new Float64Array(N), Z = new Float64Array(N), RX = new Float64Array(N), RZ = new Float64Array(N), D2 = (f, e) => { const d = f(e + .03) - f(e - .03); return Math.atan2(Math.sin(d), Math.cos(d)) / .06; };
  const yr = e => rec(e).yaw, vel = (e, k) => { const a = rec(e - .03), b = rec(e + .03), v = mul(sub(b.ball[k], a.ball[k]), 1 / .06); return turnY(v, -rec(e).yaw); }, r0 = D2(yr, B0), v0 = vel(B0, 'L'), W = .85; let I = I0, pin = 0;
  for (let i = 0; i < N; i++) { const t = i * dt; if (t < TB) { rate[i] = D2(yr, E0 + t); const b = rec(E0 + t).ball.L; X[i] = b[0]; Z[i] = b[2]; yaw[i] = i ? yaw[i - 1] + (rate[i] + rate[i - 1]) / 2 * dt : rec(E0).yaw; continue; }
    if (i % 8 === 0) { const q = Math.min(t, TX - .01), n = steps.filter(s => q > s[0] + s[1] / 2).length; I = inertia(poseAt(q), n ? steps[n - 1][2] : 'L'); } const go = smooth(t, TB, TB + W), away = smooth(t, TX - .05, TX + .45); rate[i] = (r0 * (1 - go) + speed(I, t) * go) * (1 - away) + (away > 0 ? D2(yr, Math.min(real.END - .04, OUT + Math.max(0, t - TX))) * away : 0); yaw[i] = yaw[i - 1] + (rate[i] + rate[i - 1]) / 2 * dt;
    const k = 1 - smooth(t, TB, TB + .62), v = turnY(mul(v0, k), yaw[i]), drift = t > T3 && t < TX ? .006 : 0; X[i] = X[i - 1] + v[0] * dt + drift * dt; Z[i] = Z[i - 1] + v[2] * dt; if (t >= TX && !pin) pin = i;
    if (pin && i > pin) { const g = smooth(t, TX + .05, TX + .4), u = turnY(mul(vel(Math.min(real.END - .04, OUT + t - TX), 'R'), g), yaw[i]); RX[i] = RX[i - 1] + u[0] * dt; RZ[i] = RZ[i - 1] + u[2] * dt; } }
  const at = (A, t) => { const f = clamp(t / dt, 0, N - 1.001), i = Math.floor(f); return A[i] + (A[i + 1] - A[i]) * (f - i); }, cx = X[pin], cz = Z[pin], w0 = at(yaw, TB + .3), base = -Math.PI / 2 + .3 - at(yaw, TX + .9), spots = [[0, 0, 0]];
  // Where each new foot is set down: beside the old one, or a jump further along the way she came
  steps.forEach(([s0, d, to, hop], i) => { const from = i ? spots[i] : [at(X, s0) - cx, 0, at(Z, s0) - cz], dir = hop ? turnY(mul(v0, .45 / (len(v0) || 1)), at(yaw, s0)) : turnY([to === 'R' ? -.16 : .16, 0, -.02], at(yaw, s0)); spots.push(add(from, [dir[0], 0, dir[2]])); });
  const footOf = i => i ? steps[i - 1][2] : 'L';
  function state(t) {
    const P = poseAt(t), y = at(yaw, t) + base, w = at(rate, t), spot = turnY([at(X, t) - cx, 0, at(Z, t) - cz], base), o = hang(P); let hip, plant = { L: 0, R: 0 }, cL, cR, miss = 0; const local = v => turnY(v, -y);
    if (t <= TB) { const r = recIn(t); hip = add(local(spot), r.off.L); hip[1] = r.h; }
    else {
      // Which foot carries her, and where on the ice it stands. Between two feet she steps, or jumps.
      const k = 1 - smooth(t, TB, TB + .62), tip = clamp(len(v0) * k * w / 9.81, 0, .3) * smooth(t, TB, TB + .25) + .012 * Math.sin(at(yaw, t) * .73) * smooth(t, TB + .6, TB + 1.2), last = spots.length - 1, gone = [at(RX, t), 0, at(RZ, t)];
      const place = i => { const f = footOf(i), ring = (f === 'L' ? .035 : i === last && !on2 ? 0 : -.035) * smooth(t, TB + .5, TB + 1) * (f === 'R' ? 1 - smooth(t, TX, TX + .3) : 1); return local(add(add(i ? turnY(spots[i], base) : spot, turnY([ring, 0, 0], y)), i === last ? turnY(gone, base) : [0, 0, 0])); };
      const over = (i, Q) => { const f = footOf(i), c = place(i), A = stand(Q, f, i === last && !on2 ? .05 : tip), early = i ? 0 : 1 - smooth(t, TB, TB + .5), late = i === last ? smooth(t, TX + .1, TX + XB) : 0, r = early > 0 ? recIn(t) : late > 0 ? recOut(t) : null, u = early || late; return add(c, u > 0 ? add(mul(A.hip, 1 - u), [r.off[f][0], r.h, r.off[f][2]], u) : A.hip); };
      let j = steps.findIndex(q => t < q[0] + q[1]); if (j < 0) j = steps.length; const st = steps[j], u = st ? clamp((t - st[0]) / st[1], 0, 1) : 0, hop = st ? st[3] : 0, f = footOf(j), g = f === 'L' ? 'R' : 'L', cs = { [f]: place(j) };
      if (u <= 0) { hip = over(j, P); plant[f] = 1; }
      else { cs[g] = place(j + 1); hip = add(mul(over(j, hop ? poseAt(st[0]) : P), 1 - smooth(u, 0, 1)), over(j + 1, hop ? poseAt(st[0] + st[1]) : P), smooth(u, 0, 1)); hip[1] += 4 * u * (1 - u) * hop; plant[f] = hop ? 1 - smooth(u, 0, .22) : 1 - smooth(u, .07, .93); plant[g] = hop ? smooth(u, .74, 1) : smooth(u, 0, .53); }
      cL = cs.L; cR = cs.R; }
    for (const s of ['L', 'R']) { const k = plant[s], c = s === 'L' ? cL : cR; let goal = o.an[s], hint = o.hint[s]; if (k > 0) { goal = add(mul(goal, 1 - k), sub(add(c, mul(on(P.boot[s], BALL), -1)), hip), k); hint = add(add(mul(hint, 1), P.boot[s][2], .12 * k), [0, .02, 0], k); } const m = legIK(o, s, goal, hint); if (k > .999) miss = Math.max(miss, m); }
    // The foot that does not carry her stays clear of the ice: it is that foot that gives way, not her whole body
    if (t > TB) for (const s of 'LR') { const free = (1 - plant[s]) * smooth(t, TB, TB + .2); if (free <= 0) continue; for (let n = 0; n < 3; n++) { const b = Math.min(...BLADE.map(q => hip[1] + o.an[s][1] + on(o.boot[s], q)[1])), up = .035 * free - b; if (up <= .001) break; legIK(o, s, add(o.an[s], [0, up, 0]), o.hint[s]); } }
    arms(o, P); const p = { miss }; let low = 9; for (const s of 'LR') for (const q of BLADE) low = Math.min(low, hip[1] + o.an[s][1] + on(o.boot[s], q)[1]); hip = [hip[0], hip[1] + (t > TB ? Math.max(0, -low) * smooth(t, TB, TB + .1) : 0), hip[2]];
    const org = turnY(hip, y), put = v => { const q = turnY(v, y); return [q[0], q[1] + hip[1], q[2]]; }; for (const g of ['hi', 'kn', 'an', 'sh', 'el', 'ha']) { p[g] = {}; for (const s of 'LR') p[g][s] = put(o[g][s]); }
    p.axis = {}; for (const q in o.axis) p.axis[q] = turnY(o.axis[q], y); p.boot = {}; p.palm = {}; for (const s of 'LR') { p.boot[s] = o.boot[s].map(v => turnY(v, y)); p.palm[s] = o.palm[s].map(v => turnY(v, y)); }
    p.spine = o.spine.map(b => ({ p: put(b.p), q: b.q.map(v => turnY(v, y)) })); p.pel = p.spine[0].p;
    return { t, x: org[0], z: org[2], done: clamp((at(yaw, Math.min(t, TX)) - w0) / TAU, 0, 99), spin: Math.abs(w / TAU), rise: 0, pose: p };
  }
  const tr = { L: [], R: [] }; for (let t = 0; t <= (o.lines === false ? -1 : END); t += 1 / 120) { const s = state(t); for (const k of 'LR') { const y = Math.min(...BLADE.map(q => s.pose.an[k][1] + on(s.pose.boot[k], q)[1])); if (y < .016) { const m = add(s.pose.an[k], on(s.pose.boot[k], BALL)); tr[k].push({ t, x: m[0] + s.x, z: m[2] + s.z }); } } }
  const strokes = []; for (const k of 'LR') { let s = []; const end = () => { if (s.length > 12) strokes.push({ foot: k, pts: s }); s = []; }; for (const p of tr[k]) { if (s.length && p.t - s[s.length - 1].t > .03) end(); s.push(p); } end(); }
  for (const s of strokes) s.pts.forEach((p, i) => { const a = s.pts[Math.max(0, i - 1)], b = s.pts[Math.min(s.pts.length - 1, i + 1)]; p.c = Math.atan2(b.x - a.x, b.z - a.z); });
  let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, rate[i] / TAU); const h0 = holds[0];
  return { isSpin: true, hops: steps.filter(q => q[3]).map(([a, d]) => [a, a + d]), START: 0, END, T: TX, TB, T3, TE, TX, holds, strokes, state, peak, speeds: holds.map(([a, b]) => at(rate, (a + b) / 2) / TAU), slow: at(rate, (h0[0] + h0[1]) / 2) / TAU, turnsAll: (at(yaw, TX) - w0) / TAU, Iat, mid: (h0[0] + h0[1]) / 2 };
}
export { turnY, frame, aim, POSE, SPINS, hang, arms, legIK, stand, BALL };
