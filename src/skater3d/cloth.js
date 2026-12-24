// Skirt and ponytail, worked out with real physics when a jump loads and then played back.
// Position-based dynamics on a fixed step, apart from the drawing: whatever the frame rate, and however often
// someone drags the slider back and forth, the same moment always looks the same.
// Units: metres and seconds, y up. No three.js in here, so the tests can run it.

/** Poses per second, small steps per pose, and pictures kept per second. */
export const TICK = 120, SUB = 3, KEEP = 60;
/** How much of the air right around her moves along with her. */
const LEE = .72, G = -9.81, SETTLE = .5, FAST = 14;

/** Skirt mesh: columns around, rows down, length. */
export const SKIRT = { NA: 80, NS: 10, L: .28, flare: .80 };
/** Ponytail: loose strands of hair side by side, points along each, length. */
export const TAIL = { K: 7, N: 15, L: .31 };

/** Nearest point outside a capsule with a tapering radius. Moves p[i] and returns true when it was inside. */
function push(p, i, c, gap) {
  const dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2], x = p[i] - c[0], y = p[i + 1] - c[1], z = p[i + 2] - c[2];
  const u = Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1))), r = c[6] + (c[7] - c[6]) * u + gap;
  const ox = x - u * dx, oy = y - u * dy, oz = z - u * dz, q = ox * ox + oy * oy + oz * oz; if (q >= r * r || q < 1e-12) return false;
  const k = r / Math.sqrt(q); p[i] = c[0] + u * dx + ox * k; p[i + 1] = c[1] + u * dy + oy * k; p[i + 2] = c[2] + u * dz + oz * k; return true;
}
/** Pulls two points back to their distance. `soft` 0 is a thread that does not stretch; more gives. */
function hold(p, w, a, b, rest, soft, onlyLong) {
  const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.sqrt(x * x + y * y + z * z), W = w[a] + w[b]; if (d < 1e-9 || !W || (onlyLong && d < rest)) return;
  const k = (d - rest) / d / (W + soft), ka = k * w[a], kb = k * w[b]; p[i] += x * ka; p[i + 1] += y * ka; p[i + 2] += z * ka; p[j] -= x * kb; p[j + 1] -= y * kb; p[j + 2] -= z * kb;
}
/** Into and out of a turning frame { o: origin, q: three columns }. */
export const inside = (f, p, i, out, k) => { const x = p[i] - f.o[0], y = p[i + 1] - f.o[1], z = p[i + 2] - f.o[2]; for (let c = 0; c < 3; c++) out[k + c] = f.q[c][0] * x + f.q[c][1] * y + f.q[c][2] * z; };
export const outside = (f, p, i, out, k) => { for (let c = 0; c < 3; c++) out[k + c] = f.o[c] + f.q[0][c] * p[i] + f.q[1][c] * p[i + 1] + f.q[2][c] * p[i + 2]; };

/**
 * Runs both over a whole jump. A generator, so the page can take a breath in between: call next() until done.
 * Each step hands over what is ready so far; `frames` grows, in the order the jump is played.
 * `pose(t)` gives, in world space: waist (Float32Array, NA points), hips and head (frames), legs, trunk and skull (capsules),
 * girth(angle, height below the waistband) in the hip frame.
 */
export function* bake(pose, START, END, { girth, tie, way, sub = SUB }) {
  const H = 1 / (TICK * sub);
  const { NA, NS, L, flare } = SKIRT, { K, N } = TAIL, n = NA * (NS + 1), m = K * N, step = L / NS, seg = TAIL.L / (N - 1);
  const frames = Math.ceil((END - START) * KEEP) + 2, skirt = new Float32Array(frames * n * 3), tail = new Float32Array(frames * m * 3);
  const p = new Float32Array(n * 3), v = new Float32Array(n * 3), old = new Float32Array(n * 3), w = new Float32Array(n).fill(1), nor = new Float32Array(n * 3), around = [], q = new Float32Array(3);
  const h = new Float32Array(m * 3), hv = new Float32Array(m * 3), ho = new Float32Array(m * 3), hw = new Float32Array(m).fill(1);
  // Before the clip starts she glides in at her starting speed, so the cloth has settled by the first picture.
  const first = pose(START), soon = pose(START + .05), drift = [0, 1, 2].map(c => c === 1 ? 0 : (soon.hips.o[c] - first.hips.o[c]) / .05);
  const shift = (P, d) => { const mv = a => a.map((x, c) => x + drift[c] * d), cap = a => [...mv(a.slice(0, 3)), ...mv(a.slice(3, 6)), a[6], a[7]]; return { waist: P.waist.map((x, i) => x + drift[i % 3] * d), hips: { o: mv(P.hips.o), q: P.hips.q }, head: { o: mv(P.head.o), q: P.head.q }, legs: P.legs.map(cap), trunk: P.trunk.map(cap), skull: P.skull.map(cap) }; };
  const at = k => { const t = START + k / TICK; return t < START ? shift(first, t - START) : pose(Math.min(END, t)); };
  const k0 = -Math.round(SETTLE * TICK), kn = Math.ceil((END - START) * TICK) + 2; let A = at(k0), B;
  // Shapes at rest: a circle skirt, wider at the hem than the hips it hangs from, so it has to fall in folds.
  let cx = 0, cz = 0; for (let a = 0; a < NA; a++) { cx += A.waist[a * 3] / NA; cz += A.waist[a * 3 + 2] / NA; }
  const ring = new Float32Array(NA); for (let a = 0; a < NA; a++) { const b = (a + 1) % NA; ring[a] = Math.hypot(A.waist[b * 3] - A.waist[a * 3], A.waist[b * 3 + 1] - A.waist[a * 3 + 1], A.waist[b * 3 + 2] - A.waist[a * 3 + 2]); }
  for (let s = 0; s <= NS; s++) for (let a = 0; a < NA; a++) { const i = (s * NA + a) * 3, x = A.waist[a * 3] - cx, z = A.waist[a * 3 + 2] - cz, r = Math.hypot(x, z), g = a / NA * Math.PI * 2, u = s * step, out = u * .5 * (1 + .25 * Math.cos(9 * g + 1.3 * Math.sin(2 * g))); p[i] = A.waist[a * 3] + x / r * out; p[i + 1] = A.waist[a * 3 + 1] - u * .86; p[i + 2] = A.waist[a * 3 + 2] + z / r * out; for (let c = 0; c < 3; c++) v[i + c] = drift[c]; if (!s) w[a] = 0; }
  const belt = new Float32Array(NA); for (let a = 0; a < NA; a++) { inside(A.hips, A.waist, a * 3, q, 0); belt[a] = Math.hypot(q[0], q[2]); }
  for (let s = 0; s <= NS; s++) around.push(2 * Math.PI * flare * s * step / NA);
  // Each strand of the tail starts on a small ring at the tie and leaves along `way`.
  const side = [1, 0, 0], up = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]], root = new Float32Array(m * 3), len = Array.from({ length: K }, (_, k) => k ? .93 + .07 * Math.cos(k * 2.4) : 1), spread = Array.from({ length: N }, (_, j) => { const u = j / (N - 1); return .007 + .017 * Math.sin(Math.PI * .86 * u ** .65); });
  for (let k = 0; k < K; k++) for (let j = 0; j < N; j++) for (let c = 0; c < 3; c++) { const g = k * Math.PI * 2 / (K - 1), r = k ? spread[j] * .8 : 0; root[(k * N + j) * 3 + c] = tie[c] + way[c] * j * seg * len[k] + (side[c] * Math.cos(g) + up[c] * Math.sin(g)) * r; }
  for (let i = 0; i < m; i++) { outside(A.head, root, i * 3, h, i * 3); for (let c = 0; c < 3; c++) hv[i * 3 + c] = drift[c]; if (i % N < 2) hw[i] = 0; }
  const mix = (a, b, u) => { const o = new Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] + (b[i] - a[i]) * u; return o; }, waist = new Float32Array(NA * 3), pin = new Float32Array(3), pinB = new Float32Array(3); let kept = 0, worst = 0;
  const save = k => { const f = k * KEEP / TICK; if (k < 0 || f % 1 || f >= frames) return; for (let i = 0; i < n; i++) inside(B.hips, p, i * 3, skirt, (f * n + i) * 3); for (let i = 0; i < m; i++) inside(B.head, h, i * 3, tail, (f * m + i) * 3); kept = f; };
  const out = { skirt, tail, frames: 0, resets: 0 };
  B = A;
  for (let k = k0 + 1; k <= kn; k++) {
    B = at(k);
    // Which way the cloth faces, for the air pushing against it
    for (let s = 1; s <= NS; s++) for (let a = 0; a < NA; a++) { const i = (s * NA + a) * 3, l = (s * NA + (a + NA - 1) % NA) * 3, r = (s * NA + (a + 1) % NA) * 3, t = i - NA * 3, d = s < NS ? i + NA * 3 : i, ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], bx = p[d] - p[t], by = p[d + 1] - p[t + 1], bz = p[d + 2] - p[t + 2]; const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, e = Math.hypot(x, y, z) || 1; nor[i] = x / e; nor[i + 1] = y / e; nor[i + 2] = z / e; }
    for (let u = 1; u <= sub; u++) {
      const f = u / sub, legs = B.legs.map((c, i) => mix(A.legs[i], c, f)), trunk = B.trunk.map((c, i) => mix(A.trunk[i], c, f)), skull = B.skull.map((c, i) => mix(A.skull[i], c, f)); for (let i = 0; i < waist.length; i++) waist[i] = A.waist[i] + (B.waist[i] - A.waist[i]) * f;
      const bx = (B.hips.o[0] - A.hips.o[0]) * TICK * LEE, by = (B.hips.o[1] - A.hips.o[1]) * TICK * LEE, bz = (B.hips.o[2] - A.hips.o[2]) * TICK * LEE;
      // Skirt: weight, then the air. Flat against the wind it is braked hard, edge on hardly at all.
      for (let i = NA; i < n; i++) { const j = i * 3; v[j] -= bx; v[j + 1] -= by; v[j + 2] -= bz; const vn = v[j] * nor[j] + v[j + 1] * nor[j + 1] + v[j + 2] * nor[j + 2], brake = vn * (1 - 1 / (1 + 3.2 * Math.abs(vn) * H)), thin = 1 - .9 * H; v[j] = (v[j] - brake * nor[j]) * thin; v[j + 1] = (v[j + 1] - brake * nor[j + 1]) * thin + G * H; v[j + 2] = (v[j + 2] - brake * nor[j + 2]) * thin; v[j] += bx; v[j + 1] += by; v[j + 2] += bz; const sp = Math.hypot(v[j], v[j + 1], v[j + 2]); if (sp > FAST) for (let c = 0; c < 3; c++) v[j + c] *= FAST / sp; for (let c = 0; c < 3; c++) { old[j + c] = p[j + c]; p[j + c] += v[j + c] * H; } }
      p.set(waist);
      for (let s = 1; s <= NS; s++) { const rest = around[s], e = s * NA;
        for (let a = 0; a < NA; a++) { hold(p, w, e - NA + a, e + a, step, .02); if (s > 1) hold(p, w, e - 2 * NA + a, e + a, 2 * step, 14); }
        for (let g = 0; g < 2; g++) for (let a = g; a < NA; a += 2) hold(p, w, e + a, e + (a + 1) % NA, ring[a] + rest, .25);
        for (let g = 0; g < 4; g++) for (let a = g; a < NA; a += 4) hold(p, w, e + a, e + (a + 2) % NA, 2 * (ring[a] + rest), 12);
        for (let a = 0; a < NA; a++) hold(p, w, e - NA + a, e + (a + 1) % NA, Math.hypot(step, ring[a] + rest), 5, true);
        // No thread ends up further from the waistband than it is long, however hard the spin pulls.
        for (let a = 0; a < NA; a++) { const i = (e + a) * 3, x = p[i] - waist[a * 3], y = p[i + 1] - waist[a * 3 + 1], z = p[i + 2] - waist[a * 3 + 2], d = Math.sqrt(x * x + y * y + z * z), far = s * step * 1.02; if (d > far) { const k = far / d; p[i] = waist[a * 3] + x * k; p[i + 1] = waist[a * 3 + 1] + y * k; p[i + 2] = waist[a * 3 + 2] + z * k; } }
        // Cut as a cone, it opens only so far; and the seam at the waist does not let it fold upwards.
        for (let a = 0; a < NA; a++) { const i = (e + a) * 3; inside(B.hips, p, i, q, 0); const r = Math.hypot(q[0], q[2]), most = belt[a] + flare * s * step, roof = -.38 * s * step; let fix = false; if (r > most) { const k = 1 + (most / r - 1) * .5; q[0] *= k; q[2] *= k; fix = true; } if (q[1] > roof) { q[1] += (roof - q[1]) * .12; fix = true; } if (fix) outside(B.hips, q, 0, p, i); } }
      for (let s = 1; s <= NS; s++) for (let a = 0; a < NA; a++) { const i = (s * NA + a) * 3; let hit = false; const gap = Math.min(.006, .001 + s * .0015);
        inside(B.hips, p, i, q, 0); const r = Math.hypot(q[0], q[2]), low = girth(Math.atan2(q[0], q[2]), -q[1]) + gap; if (r < low && r > 1e-6) { q[0] *= low / r; q[2] *= low / r; outside(B.hips, q, 0, p, i); hit = true; }
        for (const c of legs) hit = push(p, i, c, gap) || hit; if (hit) for (let c = 0; c < 3; c++) old[i + c] += (p[i + c] - old[i + c]) * .06; }
      for (let i = NA * 3; i < p.length; i++) v[i] = (p[i] - old[i]) / H;
      // Ponytail. It is combed back: it may swing past her cheek, but it does not come to rest over her face.
      for (let i = 0; i < m; i++) { const j = i * 3; if (!hw[i]) { outside(A.head, root, j, pin, 0); outside(B.head, root, j, pinB, 0); for (let c = 0; c < 3; c++) h[j + c] = pin[c] + (pinB[c] - pin[c]) * f; continue; } hv[j] -= bx; hv[j + 1] -= by; hv[j + 2] -= bz; const sp = Math.hypot(hv[j], hv[j + 1], hv[j + 2]), wd = [bx, by, bz], br = 1 / (1 + (1.4 + 1.15 * sp) * H) * (sp > FAST ? FAST / sp : 1); for (let c = 0; c < 3; c++) { hv[j + c] = hv[j + c] * br + wd[c] + (c === 1 ? G * H : 0); ho[j + c] = h[j + c]; h[j + c] += hv[j + c] * H; } }
      for (let it = 0; it < 2; it++) for (let s = 0; s < K; s++) for (let j = 1; j < N; j++) { const e = s * N + j; hold(h, hw, e - 1, e, seg * len[s], 0); if (j > 1) hold(h, hw, e - 2, e, 2 * seg * len[s], j < 4 ? 8 : 90); if (s) { hold(h, hw, j, e, spread[j], 40); hold(h, hw, j, e, spread[j] * 1.5, .5, true); } }
      for (let s = 0; s < K; s++) for (let j = 2; j < N; j++) { const i = (s * N + j) * 3, x = h[i] - h[i - 3], y = h[i + 1] - h[i - 2], z = h[i + 2] - h[i - 1], d = Math.sqrt(x * x + y * y + z * z), far = seg * len[s] * 1.1; if (d > far) { const g = far / d; h[i] = h[i - 3] + x * g; h[i + 1] = h[i - 2] + y * g; h[i + 2] = h[i - 1] + z * g; } }
      for (let i = 0; i < m; i++) if (hw[i]) { let hit = false; for (const c of trunk) hit = push(h, i * 3, c, .008) || hit; for (const c of skull) hit = push(h, i * 3, c, .006) || hit; inside(B.head, h, i * 3, q, 0); if (q[2] > -.03) { q[2] += (-.03 - q[2]) * .10; outside(B.head, q, 0, h, i * 3); } for (let c = 0; c < 3; c++) { const j = i * 3 + c; if (hit) ho[j] += (h[j] - ho[j]) * .1; hv[j] = (h[j] - ho[j]) / H; } }
    }
    // Should anything ever go wrong, start that piece again from its attachment rather than let it fly off.
    for (let i = NA; i < n; i++) { const j = i * 3, a = (i % NA) * 3, d = Math.hypot(p[j] - waist[a], p[j + 1] - waist[a + 1], p[j + 2] - waist[a + 2]); if (!(d < L * 1.6)) { worst++; for (let c = 0; c < 3; c++) { p[j + c] = waist[a + c] - (c === 1 ? Math.floor(i / NA) * step * .8 : 0); v[j + c] = 0; } } }
    for (let i = 0; i < m; i++) { const j = i * 3; if (!(Math.abs(h[j]) + Math.abs(h[j + 1]) + Math.abs(h[j + 2]) < 1e4)) { worst++; outside(B.head, root, j, h, j); hv[j] = hv[j + 1] = hv[j + 2] = 0; } }
    save(k); A = B; if (k % 6 === 0) { out.frames = k < 0 ? 0 : kept + 1; yield out; }
  }
  out.frames = kept + 1; out.resets = worst; return out;
}

/** How far the hips stick out in a direction, from the table the body was measured into (48 directions, every 2 cm down). */
export const girthOf = (table, rows) => (a, d) => { const k = d / .02; if (k < -.5 || k > rows - 1) return 0; const x = (a / (2 * Math.PI) + 1) % 1 * 48, i = Math.floor(x), u = x - i, r = Math.max(0, Math.round(k)) * 48; return table[r + i % 48] * (1 - u) + table[r + (i + 1) % 48] * u; };
