// Moves the skater. Joint positions of real skaters (FS-Jump3D) are the guide: they are smoothed, fitted to this body,
// and then stretched to the height, turns, edge and landing that were asked for.
// World frame, y up. Written for a counter-clockwise skater; the page mirrors it.
const G = 9.81, TAU = Math.PI * 2, D = { thigh: .393, shin: .437, hip: .098, trunk: .44, shoulder: .168, upper: .252, fore: .232 };
const smooth = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => a.map(v => v * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1)), mid = (a, b) => mul(add(a, b), .5), off = (a, n) => add(a, n, -dot(a, n));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// A frame is its three columns [x = left, y = up, z = forward].
const fromXY = (x, y) => { y = unit(y); x = unit(off(x, y)); return [x, y, cross(x, y)]; }, fromYZ = (y, z) => { z = unit(z); y = unit(off(y, z)); return [cross(y, z), y, z]; };
const on = (f, p) => [0, 1, 2].map(i => f[0][i] * p[0] + f[1][i] * p[1] + f[2][i] * p[2]);
const times = (a, b) => b.map(c => on(a, c)), local = (f, v) => [dot(f[0], v), dot(f[1], v), dot(f[2], v)];
const blend = (a, b, u) => { const y = unit(add(mul(a[1], 1 - u), b[1], u)); return fromXY(add(mul(a[0], 1 - u), b[0], u), y); };
const SPINE = [[0, 0, 0], [0, .067, -.044], [0, .154, .036], [0, .319, -.011], [0, .122, .046]], MIX = [0, .4, 1];
const BLADE = [[0, -.108, .152], [0, -.124, .138], [0, -.132, .02], [0, -.122, -.115]];

// How the hand sits on the forearm when the wrist is straight (measured on the body model), as a roll around the forearm.
const REST_ROLL = ['L', 'R'].reduce((all, s) => { const m = s === 'L' ? 1 : -1, a = [m * .16834, 1.36266, -.00518], b = [m * .33933, 1.17763, -.00093], c = [m * .45883, 1.04504, .14738], ch = unit(sub(c, a)), F = foreFrame(unit(sub(c, b)), cross(ch, off(sub(b, a), ch))), x = unit(off([0, 0, 1], F[1])); return { ...all, [s]: Math.atan2(-dot(x, F[2]), dot(x, F[0])) }; }, {});
/** Forearm frame: hinge of the elbow, along the arm, and square to both. */
function foreFrame(dir, axis) { const x = unit(off(axis, dir)); return [x, dir, cross(x, dir)]; }
/** Eases into a limit instead of hitting it, as a joint does. */
const soft = (v, max) => max * Math.tanh(v / max);

function reach(a, b, l1, l2, pole) {
  const v = sub(b, a), d = unit(v), r = Math.min(len(v), (l1 + l2) * .999), p = unit(off(pole, d));
  const c = clamp((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1), s = Math.sqrt(1 - c * c);
  return { joint: add(add(a, d, l1 * c), p, l1 * s), end: add(a, d, r), axis: cross(d, p), miss: len(v) - r };
}

// Take the tremble out. Each frame is turned to face the same way first, so fast rotation is not flattened by the averaging.
function clean(clip) {
  if (clip.clean) return clip.clean;
  const src = clip.data, n = src.length, J = clip.joints.length, hl = clip.joints.indexOf('hipL') * 3, hr = clip.joints.indexOf('hipR') * 3;
  const blur = (rows, sg) => { const R = Math.ceil(sg * 3), w = []; for (let i = -R; i <= R; i++) w.push(Math.exp(-i * i / (2 * sg * sg)));
    return rows.map((_, f) => { const o = new Array(rows[0].length).fill(0); let W = 0; for (let i = -R; i <= R; i++) { const q = f + i; if (q < 0 || q >= n || f - i < 0 || f - i >= n) continue; const k = w[i + R]; W += k; const s = rows[q]; for (let c = 0; c < o.length; c++) o[c] += s[c] * k; } return o.map(v => v / W); }); };
  let yaw = [], hip = []; src.forEach((s, f) => { let a = Math.atan2(-(s[hl + 2] - s[hr + 2]), s[hl] - s[hr]); if (f) a = yaw[f - 1][0] + Math.atan2(Math.sin(a - yaw[f - 1][0]), Math.cos(a - yaw[f - 1][0])); yaw.push([a]); hip.push([0, 1, 2].map(k => (s[hl + k] + s[hr + k]) / 2)); });
  const turn = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
  const loc = src.map((s, f) => { const o = []; for (let j = 0; j < J; j++) { const [x, z] = turn(s[j * 3] - hip[f][0], s[j * 3 + 2] - hip[f][2], -yaw[f][0]); o.push(x, s[j * 3 + 1] - hip[f][1], z); } return o; });
  const Y = blur(yaw, 1.6), H = blur(hip, 1.8), L = blur(loc, 1.7);
  return clip.clean = L.map((s, f) => { const o = []; for (let j = 0; j < J; j++) { const [x, z] = turn(s[j * 3], s[j * 3 + 2], Y[f][0]); o.push(x + H[f][0], s[j * 3 + 1] + H[f][1], z + H[f][2]); } return o; });
}

// o: { turns: whole turns, height: m (0 = as recorded), short: turns missing at touchdown, wrongEdge: 0 (right edge) to 1 (clearly wrong) }
export function build(clip, o = {}) {
  const { fps, airStart, airEnd } = clip, data = clean(clip), n = data.length, ix = Object.fromEntries(clip.joints.map((j, i) => [j, i * 3]));
  const at = (f, j) => { const i = clamp(Math.floor(f), 0, n - 2), u = clamp(f - i, 0, 1), o = ix[j], g = q => data[clamp(q, 0, n - 1)];
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    return [0, 1, 2].map(k => { const A = a[o + k], B = b[o + k], C = c[o + k], E = d[o + k]; return (B * 2 + (C - A) * u + (2 * A - 5 * B + 4 * C - E) * u * u + (3 * B - A - 3 * C + E) * u * u * u) / 2000; }); };
  const mean = fn => { let s = 0; for (let f = 0; f < n; f++) s += fn(f); return s / n; };
  const span = (a, b) => mean(f => len(sub(at(f, a), at(f, b))));
  const leg = (span('hipL', 'kneeL') + span('hipR', 'kneeR') + span('kneeL', 'ankL') + span('kneeR', 'ankR')) / 2, arm = (span('shL', 'elL') + span('shR', 'elR') + span('elL', 'wrL') + span('elR', 'wrR')) / 2;
  const kL = (D.thigh + D.shin) / leg, kA = (D.upper + D.fore) / arm;

  // The marker points on a boot are not level with its sole: take out the usual tilt seen while the landing foot glides flat, about 7.5 degrees across these skaters.
  const raw = (f, s) => { const z = sub(at(f, 'toe' + s), at(f, 'heel' + s)), out = sub(at(f, 'out' + s), at(f, 'bal' + s)), x = s === 'L' ? out : mul(out, -1); return fromYZ(cross(z, x), z); };
  const pitch = -7.5 * Math.PI / 180;
  const level = [[1, 0, 0], [0, Math.cos(pitch), -Math.sin(pitch)].map((v, i) => i === 2 ? -v : v), [0, -Math.sin(pitch), Math.cos(pitch)]];
  const foot = (f, s) => { const b = times(raw(f, s), [level[0], level[1], cross(level[0], level[1])]), y = at(f, 'ank' + s)[1] * kL, p = Math.asin(clamp(b[2][1], -1, 1));
    const w = (1 - smooth(y, .15, .21)) * (1 - smooth(Math.abs(p), .12, .32)) * .75; if (w <= 0) return b;     // a gliding blade lies along the ice
    const c = Math.cos(p * w), s0 = Math.sin(p * w); return [b[0], add(mul(b[1], c), b[2], s0), add(mul(b[2], c), b[1], -s0)]; };

  // Pelvis and ribcage have markers of their own. Their zero is taken from mid-flight, where the body is straight.
  const line = f => sub(mid(at(f, 'shL'), at(f, 'shR')), mid(at(f, 'hipL'), at(f, 'hipR')));
  const pelvis0 = f => { const x = sub(at(f, 'hipL'), at(f, 'hipR')); return fromXY(x, cross(sub(at(f, 'pf'), at(f, 'pb')), x)); }, ribs0 = f => fromXY(sub(at(f, 'ribL'), at(f, 'ribR')), sub(at(f, 'ct'), at(f, 'cb')));
  const zero = fn => { let a = 0, m = 0; for (let f = Math.round(airStart + (airEnd - airStart) * .35); f <= airStart + (airEnd - airStart) * .7; f++) { const v = local(fn(f), line(f)); a += Math.atan2(v[2], v[1]); m++; } a /= m; const c = Math.cos(a), s = Math.sin(a); return q => [q[0], add(mul(q[1], c), q[2], s), add(mul(q[2], c), q[1], -s)]; };
  const fixP = zero(pelvis0), fixR = zero(ribs0), pelvisAt = f => fixP(pelvis0(f)), ribsAt = f => fixR(ribs0(f));

  // Arms: the finer things are read from the recording once, frame by frame, and steadied. The hand markers sit
  // only a few centimetres apart, so taken as they are a small error shows up as a trembling hand.
  const steady = (rows, sg) => { const R = Math.ceil(sg * 3); return rows.map((r, f) => { const o = r.map(() => 0); let W = 0; for (let i = -R; i <= R; i++) { const k = Math.exp(-i * i / (2 * sg * sg)), q = rows[clamp(f + i, 0, n - 1)]; W += k; q.forEach((v, c) => { o[c] += v * k; }); } return o.map(v => v / W); }); };
  const arm3 = { L: { give: [], pole: [], hand: null }, R: { give: [], pole: [], hand: null } }, headAt = [];
  const track = (f, s) => { const i = clamp(Math.floor(f), 0, n - 2), u = clamp(f - i, 0, 1), g = a => a && a[i].map((v, c) => v + (a[i + 1][c] - v) * u), a = arm3[s]; return { give: g(a.give), pole: g(a.pole), hand: g(a.hand) }; };
  for (const s of 'LR') { const give = [], pole = []; for (let f = 0; f < n; f++) { const top = ribsAt(f), Sh = at(f, 'sh' + s), E = at(f, 'el' + s), W = at(f, 'wr' + s); give.push(local(top, sub(Sh, at(f, 'ct'))).map(v => v * kA)); pole.push(local(top, off(sub(E, Sh), unit(sub(W, Sh)))).map((v, i) => v + (i === 2 ? -.03 : 0))); }
    const usual = [0, 1, 2].map(k => give.reduce((a, v) => a + v[k], 0) / n); arm3[s].give = steady(give.map(v => v.map((x, k) => soft((x - usual[k]) * .8, .035))), 3); arm3[s].pole = steady(pole, 3.2); }
  { const h = []; for (let f = 0; f < n; f++) { const top = ribsAt(f), ear = at(f, 'ear'); h.push([...local(top, unit(sub(at(f, 'top'), ear))), ...local(top, unit(sub(at(f, 'face'), ear)))]); } headAt.push(...steady(h, 3)); }
  const headOn = (f, top) => { const i = clamp(Math.floor(f), 0, n - 2), u = clamp(f - i, 0, 1), v = headAt[i].map((x, c) => x + (headAt[i + 1][c] - x) * u); return fromYZ(on(top, v.slice(0, 3)), on(top, v.slice(3))); };

  function place(f, lift) {
    const hL = at(f, 'hipL'), hR = at(f, 'hipR'), hip = mul(mid(hL, hR), kL), shL = at(f, 'shL'), shR = at(f, 'shR');
    hip[1] += lift;
    const low = pelvisAt(f), top = ribsAt(f);
    const head = headOn(f, top);
    const fr = [...MIX.map(u => blend(low, top, u)), blend(top, head, .5), head];
    const spine = fr.map(q => ({ q })); spine[0].p = add(hip, on(fr[0], [0, .02, 0])); for (let i = 1; i < 5; i++) spine[i].p = add(spine[i - 1].p, on(fr[i - 1], SPINE[i]));
    const trunk = p => add(spine[2].p, on(fr[2], [p[0], p[1] - .221, p[2] + .008])), shMid = trunk([0, D.trunk, 0]), recSh = mid(shL, shR);
    const o = { hi: {}, kn: {}, an: {}, sh: {}, el: {}, ha: {}, axis: {}, boot: {}, palm: {}, spine, miss: 0, pel: spine[0].p, trunkUp: fr[2][1] };
    for (const s of ['L', 'R']) {
      const m = s === 'L' ? 1 : -1, H = at(f, 'hip' + s), K = at(f, 'knee' + s), A = at(f, 'ank' + s), b = foot(f, s);
      o.boot[s] = b; o.hi[s] = add(hip, on(fr[0], [m * D.hip, 0, 0]));
      const goal = add(add(o.hi[s], sub(A, H), kL), [0, 0, 0]);
      const bend = add(off(sub(K, H), unit(sub(A, H))), add(b[2], low[2]), .012);
      const L = reach(o.hi[s], goal, D.thigh, D.shin, bend); o.kn[s] = L.joint; o.an[s] = L.end; o.axis['leg' + s] = L.axis; o.miss = Math.max(o.miss, L.miss);
      // Shoulders ride on the ribs but give with the arm: up when it lifts, forward when it crosses the chest.
      const Sh = at(f, 'sh' + s), W = at(f, 'wr' + s), T = track(f, s), ext = len(sub(W, Sh)) / (len(sub(at(f, 'el' + s), Sh)) + len(sub(W, at(f, 'el' + s)))); o.sh[s] = add(trunk([m * D.shoulder, D.trunk, 0]), on(top, T.give));
      const arms = reach(o.sh[s], add(o.sh[s], unit(sub(W, Sh)), ext * (D.upper + D.fore)), D.upper, D.fore, on(top, T.pole)); o.el[s] = arms.joint; o.ha[s] = arms.end; o.axis['arm' + s] = arms.axis;
      if (!T.hand) { o.palm[s] = null; continue; }
      // The hand: rolled with the forearm and bent at the wrist, both within what a wrist can do.
      const F = foreFrame(unit(sub(arms.end, arms.joint)), arms.axis), [roll, bx, bz] = T.hand, r0 = roll + REST_ROLL[s], x0 = add(mul(F[0], Math.cos(r0)), F[2], -Math.sin(r0)), pz = unit(add(add(F[1], F[0], bx), F[2], bz)), px = unit(off(x0, pz)); o.palm[s] = [px, pz, cross(px, pz)];   // towards the index finger, along the hand
    }
    return o;
  }
  for (const s of 'LR') { const h = []; for (let f = 0; f < n; f++) { const p = place(f, 0), F = foreFrame(unit(sub(p.ha[s], p.el[s])), p.axis['arm' + s]), W = at(f, 'wr' + s), M = at(f, 'ha' + s), pz = unit(sub(M, W)), side = sub(at(f, 'ix' + s), M), px = off(side, pz), x = unit(px), y = Math.max(.25, dot(pz, F[1]));
      const r = Math.atan2(-dot(x, F[2]), dot(x, F[0])) - REST_ROLL[s], w = clamp(len(px) / .02, .1, 1); h.push([Math.cos(r) * w + .35, Math.sin(r) * w, dot(pz, F[0]) / y, dot(pz, F[2]) / y]); }
    arm3[s].hand = steady(steady(h, 4.5).map(([c, q, x, z]) => [soft(Math.atan2(q, c), 1.3), soft(x, .55), soft(z, .55)]), 3); }
  const low = p => Math.min(...['L', 'R'].map(s => Math.min(...BLADE.map(q => p.an[s][1] + on(p.boot[s], q)[1]))));
  // Keep the lower blade on the ice outside the flight; carry the correction across the flight.
  const gap = [...Array(n).keys()].map(f => -low(place(f, 0)));
  for (let f = airStart + 1; f < airEnd; f++) gap[f] = gap[airStart] + (gap[airEnd] - gap[airStart]) * (f - airStart) / (airEnd - airStart);
  const lifts = gap.map((_, f) => { let a = 0, w = 0; for (let i = -2; i <= 2; i++) { const q = clamp(f + i, 0, n - 1), g = 3 - Math.abs(i); a += gap[q] * g; w += g; } return a / w; });
  const liftAt = f => { const i = clamp(Math.floor(f), 0, n - 2); return lifts[i] + (lifts[i + 1] - lifts[i]) * clamp(f - i, 0, 1); };

  // Turns, from the direction the hips face.
  const yaw = []; for (let f = 0; f < n; f++) { const v = sub(at(f, 'hipL'), at(f, 'hipR')); let a = Math.atan2(-v[2], v[0]); if (f) a = yaw[f - 1] + Math.atan2(Math.sin(a - yaw[f - 1]), Math.cos(a - yaw[f - 1])); yaw[f] = a; }
  const yawAt = f => { const i = clamp(Math.floor(f), 0, n - 2); return yaw[i] + (yaw[i + 1] - yaw[i]) * clamp(f - i, 0, 1); };
  // Time: the flight is stretched to the height asked for, the rest keeps its own pace.
  const T0 = (airEnd - airStart) / fps, T = o.height ? 2 * Math.sqrt(2 * o.height / G) : T0, k = T / T0;
  const START = -Math.min(1.5, airStart / fps), END = T + Math.min(1.7, (n - 1 - airEnd) / fps);
  const F = t => t <= 0 ? airStart + t * fps : t < T ? airStart + t / k * fps : airEnd + (t - T) * fps;
  // Extra or missing turns follow the skater's own build-up of speed; what is missing at touchdown is turned on the ice.
  const f0 = airStart - 7, f1 = airEnd + 4, own = Math.round((yaw[Math.min(n - 1, airEnd + 15)] - yaw[Math.max(0, airStart - 21)]) / TAU - (clip.code === 'A' ? .5 : 0));
  const more = (o.turns || own) - own, short = o.short || 0, share = f => clamp((yawAt(clamp(f, f0, f1)) - yaw[f0]) / (yaw[f1] - yaw[f0]), 0, 1), SET = .2 + 1.0 * short;
  const extra = t => { const s = share(F(t)); let x = (more - short) * s; if (short && t > T) { const u = clamp((t - T) / SET, 0, 1); x += short * (1 - (1 - u) ** 2); } return x; };
  const face = t => yawAt(F(t)) + extra(t) * TAU, rate = t => (face(t + .02) - face(t - .02)) / .04 / TAU;
  let from = airStart; while (from > 1 && (yaw[from] - yaw[from - 1]) * fps / TAU > 1) from--; const PRE = (airStart - from) / fps, y00 = yaw[from];

  const hipAt = t => mul(mid(at(F(t), 'hipL'), at(F(t), 'hipR')), kL), A0 = hipAt(0), A1 = hipAt(T), dir = Math.atan2(A1[0] - A0[0], A1[2] - A0[2]) - Math.PI / 2;
  const rot = (v, a) => { const s = Math.sin(a), c = Math.cos(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
  const flat = t => { const p = rot(sub(hipAt(t), A0), -dir), q = rot(sub(A1, A0), -dir), u = clamp(t / T, 0, 1); return [p[0] + q[0] * (k - 1) * u, 0, p[2] + q[2] * (k - 1) * u]; };
  const hop = t => t > 0 && t < T ? G / 2 * (t / T) * (1 - t / T) * (T * T - T0 * T0) : 0;

  // Wrong edge: in the last moment the line stops curving its own way and bends slightly the other way. The blade rolls over, the body barely leans.
  const way = clip.code === 'F' ? -1 : 1; let own0 = 0; if (o.wrongEdge) { let l = 0, h = 0, d0; for (let t = -.5; t <= -.2; t += .01) { const d = sub(flat(t + .01), flat(t)), a = Math.atan2(d[0], d[2]); if (d0 !== undefined) h += Math.atan2(Math.sin(a - d0), Math.cos(a - d0)); d0 = a; l += len(d); } own0 = h / l; }
  const edge = +(o.wrongEdge || 0), size = o.wrongEdge ? edge * way * clamp(way * (way * .1 - own0), .06, .32) : 0, late = t => smooth(t, -.62, -.34) * (1 - smooth(t, -.2, .0)), bend = t => size * late(t);
  const warp = []; if (o.wrongEdge) { const dt = .005; let ph = 0, x = 0, z = 0, p = flat(0); warp.push([0, 0, 0, 0]); for (let t = -dt; t >= START - .02; t -= dt) { const q = flat(t), d = sub(p, q), v = len(d) / dt; ph -= bend(t) * v * dt; const e = rot(d, ph); x -= e[0]; z -= e[2]; warp.push([ph, x, z, edge * way * .07 * late(t)]); p = q; } }
  const warpAt = t => { const i = clamp(-t / .005, 0, warp.length - 1.001), a = Math.floor(i), u = i - a; return warp[a].map((v, c) => v + (warp[a + 1][c] - v) * u); };

  function state(t) {
    const f = F(t), p = place(f, liftAt(f)), root = mul(p.hi.L.map((v, i) => v + p.hi.R[i]), .5); let c = flat(t), a = -dir + extra(t) * TAU, roll = 0;
    if (o.wrongEdge && t < 0) { const w = warpAt(t); c = [w[1], 0, w[2]]; a += w[0]; roll = w[3]; }
    const up = hop(t), shift = v => { const q = rot(sub(v, [root[0], 0, root[2]]), a); return [q[0], q[1] + up, q[2]]; }; let turn = v => rot(v, a), put = shift;
    if (roll) { const e = .004, g = sub(c, (w => [w[1], 0, w[2]])(warpAt(t - e))), h = unit(g), nrm = [h[2], 0, -h[0]], ax = cross([0, 1, 0], nrm), C = Math.cos(roll), Sn = Math.sin(roll);
      const R = v => add(add(mul(v, C), cross(ax, v), Sn), ax, dot(ax, v) * (1 - C)), foot0 = shift(add(p.an.L, on(p.boot.L, [0, -.13, .02]))); turn = v => R(rot(v, a)); put = v => add(R(sub(shift(v), foot0)), foot0); }
    for (const g of ['hi', 'kn', 'an', 'sh', 'el', 'ha']) for (const s of 'LR') p[g][s] = (g === 'an' && s === 'R' ? shift : put)(p[g][s]);
    for (const q in p.axis) p.axis[q] = turn(p.axis[q]); const p0 = p.boot.L; for (const s of 'LR') { p.boot[s] = p.boot[s].map(s === 'L' ? v => { const q = turn(v), z = turn(p0[2]), e = o.wrongEdge && t < 0 ? -edge * way * .2 * late(t) : 0; return e ? add(add(mul(q, Math.cos(e)), cross(z, q), Math.sin(e)), z, dot(z, q) * (1 - Math.cos(e))) : q; } : v => rot(v, a)); p.palm[s] = p.palm[s].map(turn); }
    if (o.wrongEdge && t < 0) { let low = 9; for (const s of 'LR') for (const q of BLADE) low = Math.min(low, p.an[s][1] + on(p.boot[s], q)[1]); if (low < 0) { const was = put; put = v => add(was(v), [0, -low, 0]); for (const g of ['hi', 'kn', 'an', 'sh', 'el', 'ha']) for (const s of 'LR') p[g][s][1] -= low; } }
    p.spine.forEach(b => { b.p = put(b.p); b.q = b.q.map(turn); }); p.pel = p.spine[0].p;
    const stop = Math.min(t, T + .28);
    return { t, x: c[0], z: c[2], done: Math.max(0, (face(stop) - y00) / TAU), spin: Math.max(0, rate(t)), rise: t > 0 && t < T ? Math.max(0, hipAt(t)[1] - A0[1] + up) : 0, pose: p };
  }
  // Lines the blades leave
  const tr = { L: [], R: [] }; for (let t = START; t <= (o.lines === false ? START - 1 : END); t += 1 / 120) { const s = state(t); for (const k of 'LR') { const b = BLADE.map(q => add(s.pose.an[k], on(s.pose.boot[k], q))), y = Math.min(...b.map(v => v[1])), m = b[2]; if ((t <= .01 || t >= T - .02) && y < .022) tr[k].push({ t, x: m[0] + s.x, z: m[2] + s.z }); } }
  const strokes = []; for (const k of 'LR') { let s = []; const end = () => { if (s.length > 8) strokes.push({ foot: k, pts: s }); s = []; }; for (const p of tr[k]) { const l = s[s.length - 1]; if (l && (p.t - l.t > .03 || Math.hypot(p.x - l.x, p.z - l.z) > .12)) end(); s.push(p); } end(); }
  for (const s of strokes) { const q = s.pts.map(p => [p.x, p.z]), n = q.length; s.pts.forEach((p, i) => { let x = 0, z = 0, w = 0; const r = Math.min(9, i, n - 1 - i); for (let d = -r; d <= r; d++) { x += q[i + d][0]; z += q[i + d][1]; w++; } p.x = x / w; p.z = z / w; }); s.long = s.pts.reduce((a, p, i) => a + (i ? Math.hypot(p.x - s.pts[i - 1].x, p.z - s.pts[i - 1].z) : 0), 0); }
  strokes.splice(0, strokes.length, ...strokes.filter(s => s.long > .3));
  for (const s of strokes) s.pts.forEach((p, i) => { const a = s.pts[Math.max(0, i - 3)], b = s.pts[Math.min(s.pts.length - 1, i + 3)]; p.c = Math.atan2(b.x - a.x, b.z - a.z); });
  let peak = 0, high = 0; for (let t = 0; t <= T; t += .005) { peak = Math.max(peak, rate(t)); high = Math.max(high, hipAt(t)[1] - A0[1] + hop(t)); }
  const e = state(T), heel = add(e.pose.an.R, on(e.pose.boot.R, [0, -.13, .02])), z = e.pose.boot.R[2];
  return { clip, T, T0, START, END, PRE, own, short, state, strokes, peak, high, length: Math.hypot(e.x, e.z), airTurns: (face(T) - face(0)) / TAU, own0, size, land: { x: e.x + heel[0], z: e.z + heel[2], a: Math.atan2(z[0], z[2]) } };
}

/** Shared with the spins and the skating in between. */
export const kit = { reach, blend, MIX, SPINE, BLADE, add, sub, mul, dot, cross, unit, len, on, off, fromYZ, clamp, smooth };
export { D };
