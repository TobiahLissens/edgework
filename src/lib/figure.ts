/**
 * A side view of a skater, for jumps and spins.
 *
 * The figure is a small 3D skeleton seen from the side: poses are joint
 * angles, keyframed over time, and the whole body turns about the vertical
 * axis (yaw) so rotation reads in a 2D picture. Everything is modelled for a
 * counter-clockwise skater; a clockwise skater is the mirror image.
 */
import type { SpinPos } from '../data/elements';
import { freeLeg } from './freeleg';

export type Foot = 'L' | 'R';
/** Leg: hip pitch (forward from straight down), abduction, knee bend, toe point 0..1. */
type Leg = [number, number, number, number];
/** Arm: shoulder pitch (forward from down, torso frame), abduction, elbow bend, wrap across the chest. */
type Arm = [number, number, number, number];
/**
 * `plant` (left, right; 0..1) is how far each foot is on the ice. A planted
 * foot keeps its blade level with the ice whatever the knee does, and its toe
 * point then rolls the blade forward onto its front or the toe pick. A free
 * foot follows the shin. It is set from the timeline, not written in poses.
 */
/** `flip` turns the whole body head over heels about the hips, in degrees, backward positive (a backflip). */
export interface Pose { lean: number; lL: Leg; lR: Leg; aL: Arm; aR: Arm; plant?: [number, number]; flip?: number }

export type FigureJump = 'T' | 'S' | 'Lo' | 'F' | 'Lz' | 'A' | 'Eu';

export interface Label { key: string; edge?: string; foot?: Foot }
interface Key {
  t: number;
  pose: Pose;
  /** Yaw rate in degrees per second, counter-clockwise from above. */
  w: number;
  /** Travel speed in body heights per second. */
  v: number;
  /** Foot on the ice, both ('B'), or null in the air. */
  g: Foot | 'B' | null;
  /** Segment whose rotation is stretched so the element ends facing the right way. */
  flex?: boolean;
  /** Start counting revolutions here. */
  count?: boolean;
  label?: Label;
}

export interface Timeline {
  keys: Key[];
  duration: number;
  yaw: Float32Array;
  x: Float32Array;
  y: Float32Array;
  air: Uint8Array;
  countFrom: number;
  /** Half revolutions in the display (jumps) or whole ones (spins). */
  halves: boolean;
}

const FPS = 120;
const D = Math.PI / 180;
export const SEG = { thigh: 0.36, shin: 0.35, foot: 0.16, torso: 0.41, upper: 0.25, fore: 0.23, head: 0.1, hip: 0.085, shoulder: 0.16 };

// ---------- Kinematics ----------

export type V3 = [number, number, number]; // forward, up, left (body frame)
function lerp(a: number, b: number, u: number) { return a + (b - a) * u; }
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const sag = (deg: number): [number, number] => [Math.sin(deg * D), -Math.cos(deg * D)];
function abduct([x, y]: [number, number], o: number, side: number): V3 {
  return [x, y * Math.cos(o * D), -y * Math.sin(o * D) * side];
}
function rotLean([x, y, l]: V3, lean: number): V3 {
  const d = -lean * D;
  return [x * Math.cos(d) - y * Math.sin(d), y * Math.cos(d) + x * Math.sin(d), l];
}
function wrap([x, y, l]: V3, h: number, side: number): V3 {
  const c = Math.cos(h * D), s = Math.sin(h * D);
  return [x * c + side * l * s, y, l * c - side * x * s];
}

export interface Limb { side: Foot; a: V3; b: V3; c: V3; d?: V3; e?: V3; f?: V3 }
export interface Skeleton {
  pelvis: V3; neck: V3; head: V3; nose: V3;
  legs: { side: Foot; hip: V3; knee: V3; ankle: V3; toe: V3; heel: V3; tip: V3 }[];
  arms: { side: Foot; shoulder: V3; elbow: V3; hand: V3 }[];
}

export function skeleton(p: Pose): Skeleton {
  const spine: V3 = [Math.sin(p.lean * D), Math.cos(p.lean * D), 0];
  const neck = mul(spine, SEG.torso);
  const head = mul(spine, SEG.torso + 0.16);
  const nose = add(head, mul(rotLean([1, 0, 0], p.lean), 0.09));
  const legs = (['L', 'R'] as Foot[]).map((side) => {
    const s = side === 'L' ? 1 : -1;
    const [pt, o, k, point] = side === 'L' ? p.lL : p.lR;
    const hip: V3 = [0, 0, SEG.hip * s];
    const plant = p.plant ? p.plant[side === 'L' ? 0 : 1] : 0;
    // Free: the foot follows the shin. Planted: the blade lies on the ice, rolled forward by the toe point.
    const fa = lerp(pt - k + 90 - 70 * point, 90 - 70 * point, plant);
    const th = abduct(sag(pt), o, s), sh = abduct(sag(pt - k), o, s);
    const ft = abduct(sag(fa), o, s), sole = abduct(sag(fa - 90), o, s);
    const knee = add(hip, mul(th, SEG.thigh));
    const ankle = add(knee, mul(sh, SEG.shin));
    const toe = add(ankle, mul(ft, SEG.foot));
    const heel = add(add(ankle, mul(ft, -0.08)), mul(sole, 0.08));
    const tip = add(add(ankle, mul(ft, 0.25)), mul(sole, 0.08));
    return { side, hip, knee, ankle, toe, heel, tip };
  });
  const arms = (['L', 'R'] as Foot[]).map((side) => {
    const s = side === 'L' ? 1 : -1;
    const [pt, o, e, h] = side === 'L' ? p.aL : p.aR;
    const shoulder: V3 = add(neck, [0, -0.03, SEG.shoulder * s]);
    const up = rotLean(abduct(sag(pt), o, s), p.lean);
    const fo = rotLean(wrap(abduct(sag(pt + e), o, s), h, s), p.lean);
    const elbow = add(shoulder, mul(up, SEG.upper));
    return { side, shoulder, elbow, hand: add(elbow, mul(fo, SEG.fore)) };
  });
  const sk: Skeleton = { pelvis: [0, 0, 0], neck, head, nose, legs, arms };
  return p.flip ? flipped(sk, p.flip) : sk;
}

function flipped(sk: Skeleton, deg: number): Skeleton {
  const c = Math.cos(deg * D), s = Math.sin(deg * D);
  const r = ([x, y, l]: V3): V3 => [x * c - y * s, x * s + y * c, l];
  return {
    pelvis: sk.pelvis, neck: r(sk.neck), head: r(sk.head), nose: r(sk.nose),
    legs: sk.legs.map((g) => ({ side: g.side, hip: r(g.hip), knee: r(g.knee), ankle: r(g.ankle), toe: r(g.toe), heel: r(g.heel), tip: r(g.tip) })),
    arms: sk.arms.map((a) => ({ side: a.side, shoulder: r(a.shoulder), elbow: r(a.elbow), hand: r(a.hand) }))
  };
}

/** Height of the pelvis above the ice when standing on this foot's blade. */
export function groundOffset(p: Pose, foot: Foot | 'B'): number {
  const legs = skeleton(p).legs.filter((l) => foot === 'B' || l.side === foot);
  return -Math.min(...legs.flatMap((l) => [l.heel[1], l.tip[1], l.toe[1]]));
}

/** Body frame to world: x across the screen, y up, z toward the viewer. */
export function toWorld(v: V3, yaw: number): V3 {
  const c = Math.cos(yaw * D), s = Math.sin(yaw * D);
  return [v[0] * c - v[2] * s, v[1], -v[0] * s - v[2] * c];
}

// ---------- Poses (counter-clockwise skater) ----------

const P = (lean: number, lL: Leg, lR: Leg, aL: Arm, aR: Arm): Pose => ({ lean, lL, lR, aL, aR });
/** The same pose on the other foot. */
export const swap = (p: Pose): Pose => ({ lean: p.lean, lL: p.lR, lR: p.lL, aL: p.aR, aR: p.aL });

const ARMS_TIGHT: Arm = [38, 18, 55, 85];
const ARMS_OUT: Arm = [12, 80, 10, 0];

// Air and landing, landing on the right foot.
const AIR = P(0, [8, -14, 28, 0.8], [0, 0, 0, 0.6], ARMS_TIGHT, ARMS_TIGHT);
const OPENING = P(6, [-8, 14, 12, 0.8], [6, 0, 14, 0.3], [30, 55, 30, 30], [30, 55, 30, 30]);
const LAND = P(14, [-30, 22, 5, 0.9], [10, 0, 30, 0], [24, 60, 20, 10], [24, 60, 20, 10]);
const SPIN_EXIT = P(18, [-35, 22, 5, 0.9], [14, 0, 50, 0], [18, 75, 15, 0], [18, 75, 15, 0]);
// The knee keeps bending after touchdown: recorded landings bottom out about 0.4 s later.
const LAND_SINK = P(24, [-52, 22, 4, 0.95], [30, 0, 70, 0], [16, 80, 12, 0], [16, 80, 12, 0]);
const GLIDE = P(24, [-58, 22, 0, 1], [6, 0, 26, 0], ARMS_OUT, ARMS_OUT);

// Toe jumps: glide on one foot, reach back with the other and vault over the pick.
// Written for a right-foot takeoff and a left pick (toe loop); flip and Lutz swap it.
const TOE_E1 = P(10, [18, 4, 14, 0.7], [10, 0, 36, 0], [55, 35, 12, 0], [12, 70, 10, 0]);
const TOE_E2 = P(26, [-42, 4, 0, 1], [14, 0, 52, 0], [62, 28, 22, 0], [-25, 40, 10, 0]);
const TOE_PICK = P(22, [-28, 2, 0, 1], [14, 0, 48, 0], [48, 30, 25, 20], [10, 50, 15, 0]);
const TOE_VAULT = P(4, [-6, 0, 0, 1], [10, -6, 30, 0.8], [60, 20, 45, 60], [60, 20, 45, 60]);

const SAL_E1 = P(20, [10, 0, 40, 0], [-32, 18, 0, 0.9], [50, 45, 10, 0], [55, 50, 10, 0]);
const SAL_E2 = P(26, [18, 0, 62, 0], [8, 48, 12, 0.8], [20, 35, 10, 0], [20, 35, 10, 0]);
// Takeoff of the edge jumps: the "h". Takeoff leg straight and pointed, free thigh lifted to
// about level with the knee bent so the shin hangs straight down.
const SAL_UP = P(2, [0, 0, 4, 0.5], [84, 10, 84, 0.8], [80, 20, 35, 40], [80, 20, 35, 40]);

const LOOP_E1 = P(15, [30, -12, 36, 0.6], [20, 0, 52, 0], [58, 32, 10, 0], [20, 45, 10, 0]);
const LOOP_E2 = P(18, [36, -12, 44, 0.6], [30, 0, 72, 0], [45, 22, 40, 30], [45, 22, 40, 30]);
const LOOP_UP = P(2, [78, -12, 80, 0.8], [0, 0, 2, 0.5], ARMS_TIGHT, ARMS_TIGHT);

const AXEL_E1 = P(14, [10, 0, 36, 0], [-36, 10, 0, 0.9], [-22, 32, 10, 0], [32, 32, 10, 0]);
const AXEL_E2 = P(20, [16, 0, 52, 0], [-16, 6, 22, 0.8], [-32, 30, 10, 0], [-32, 30, 10, 0]);
const AXEL_UP = P(-4, [-6, 0, 4, 0.5], [88, 6, 88, 0.8], [100, 18, 22, 0], [100, 18, 22, 0]);

const EU_E1 = P(18, [-22, 12, 0, 0.9], [16, 0, 46, 0], [40, 55, 10, 0], [40, 55, 10, 0]);
const EU_UP = P(2, [80, 0, 80, 0.8], [0, 0, 2, 0.5], [70, 20, 40, 50], [70, 20, 40, 50]);

// Spins, on the left foot (forward spin).
const SP_ENTRY = P(12, [8, 0, 35, 0], [-36, 15, 0, 1], [-12, 40, 10, 0], [50, 40, 10, 0]);
const SP_WIND = P(18, [15, 0, 56, 0], [-18, 30, 15, 0.9], [30, 70, 10, 0], [30, 70, 10, 0]);
const SP_FLY = P(-4, [-6, 0, 6, 0.45], [70, 10, 70, 0.8], [100, 18, 22, 0], [100, 18, 22, 0]);
const SP_STEP_R = P(10, [-16, 20, 10, 0.8], [5, 0, 36, 0], ARMS_OUT, ARMS_OUT);
const POS: Record<Exclude<SpinPos, 'Co'>, { open?: Pose; pose: Pose; w: number }> = {
  U: {
    open: P(2, [4, 0, 16, 0], [36, 38, 12, 0.8], ARMS_OUT, ARMS_OUT),
    pose: P(0, [0, 0, 3, 0], [12, -14, 42, 0.8], ARMS_TIGHT, ARMS_TIGHT),
    w: 1080
  },
  S: { pose: P(40, [80, 0, 100, 0], [80, 8, 5, 0.8], [75, 22, 15, 20], [75, 22, 15, 20]), w: 760 },
  C: { pose: P(80, [-4, 0, 6, 0], [-100, 5, 0, 1], [5, 85, 5, 0], [5, 85, 5, 0]), w: 620 },
  L: { pose: P(-48, [-4, 0, 8, 0], [-38, 30, 80, 0.9], [165, -20, 25, 0], [165, -20, 25, 0]), w: 660 }
};
const onFoot = (p: Pose, f: Foot) => (f === 'L' ? p : swap(p));

// ---------- Timelines ----------

const smooth = (u: number) => { const c = Math.min(1, Math.max(0, u)); return c * c * (3 - 2 * c); };
function lerpPose(a: Pose, b: Pose, u: number): Pose {
  const m = <T extends number[]>(x: T, y: T) => x.map((v, i) => lerp(v, y[i], u)) as T;
  const flip = lerp(a.flip ?? 0, b.flip ?? 0, u);
  return { lean: lerp(a.lean, b.lean, u), lL: m(a.lL, b.lL), lR: m(a.lR, b.lR), aL: m(a.aL, b.aL), aR: m(a.aR, b.aR), ...(flip ? { flip } : {}) };
}

/** The pose between two keys, with each foot planted as far as it is on the ice. */
function keyPose(a: Key, b: Key, u: number): Pose {
  const s = smooth(u);
  const on = (k: Key, f: Foot) => (k.g === f || k.g === 'B' ? 1 : 0);
  return { ...lerpPose(a.pose, b.pose, s), plant: [lerp(on(a, 'L'), on(b, 'L'), s), lerp(on(a, 'R'), on(b, 'R'), s)] };
}

function segmentAt(keys: Key[], t: number) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
  return { i, a, b, u: Math.min(1, Math.max(0, u)) };
}

export function poseAt(tl: Timeline, t: number): Pose {
  const { a, b, u } = segmentAt(tl.keys, t);
  return keyPose(a, b, u);
}

export function labelAt(tl: Timeline, t: number): Label | undefined {
  let label: Label | undefined;
  for (const k of tl.keys) if (k.t <= t + 1e-6 && k.label) label = k.label;
  return label;
}

/**
 * Integrates rotation and travel, then lifts the figure onto the ice.
 * `turn` gives the total rotation wanted, from the rotation as planned.
 */
function build(keys: Key[], yaw0: number, turn: (raw: number) => number, halves: boolean, profileAt?: number): Timeline {
  const duration = keys[keys.length - 1].t;
  const n = Math.ceil(duration * FPS) + 1;
  const dt = duration / (n - 1);
  const w = new Float32Array(n), flex = new Uint8Array(n), air = new Uint8Array(n);
  const x = new Float32Array(n), y = new Float32Array(n), yaw = new Float32Array(n);
  const ground = new Float64Array(n);
  let countFrom = 0;
  for (let j = 0; j < n; j++) {
    const t = j * dt;
    const { a, b, u } = segmentAt(keys, t);
    w[j] = lerp(a.w, b.w, u);
    flex[j] = a.flex ? 1 : 0;
    air[j] = a.g === null && u < 1 ? 1 : 0;
    x[j] = j === 0 ? 0 : x[j - 1] + lerp(a.v, b.v, u) * dt;
    const pose = keyPose(a, b, u);
    ground[j] = air[j] ? NaN : groundOffset(pose, (u >= 1 ? b.g : a.g) ?? 'R');
  }
  for (const k of keys) if (k.count) countFrom = k.t;

  // Seen side on at `profileAt`: the rotation before it is scaled so the body faces along the
  // direction of travel there (the takeoff of a jump, so its leg shapes read).
  if (profileAt !== undefined) {
    const m = Math.min(n - 1, Math.round(profileAt / dt));
    let before = 0;
    for (let j = 1; j <= m; j++) before += w[j] * dt;
    const target = Math.round((yaw0 + before) / 180) * 180 - yaw0;
    const s = Math.abs(before) > 1 ? target / before : 1;
    for (let j = 1; j <= m; j++) { w[j] *= s; flex[j] = 0; }
  }
  // Stretch the flexible rotation so the element ends where it should.
  let fixed = 0, flexSum = 0;
  for (let j = 1; j < n; j++) (flex[j] ? (flexSum += w[j] * dt) : (fixed += w[j] * dt));
  const want = turn(fixed + flexSum);
  const k = flexSum > 0 ? (want - fixed) / flexSum : 1;
  yaw[0] = yaw0;
  for (let j = 1; j < n; j++) yaw[j] = yaw[j - 1] + w[j] * dt * (flex[j] ? k : 1);

  // Bridge the air and smooth weight changes, then add the jump's height.
  for (let j = 0; j < n; j++) {
    if (!Number.isNaN(ground[j])) continue;
    let e = j;
    while (e < n && Number.isNaN(ground[e])) e++;
    const g0 = j > 0 ? ground[j - 1] : ground[e], g1 = e < n ? ground[e] : g0;
    const span = e - j + 1;
    // A thrown body: the rise follows from the flight time, h = g·T²/8.
    const H = (9.81 * (span * dt) ** 2) / 8 + 0.04;
    for (let m = j; m < e; m++) {
      const s = (m - j + 1) / span;
      ground[m] = lerp(g0, g1, s) + H * 4 * s * (1 - s);
    }
    j = e;
  }
  const r = Math.round(0.06 * FPS);
  for (let j = 0; j < n; j++) {
    if (air[j]) { y[j] = ground[j]; continue; }
    let sum = 0, c = 0;
    for (let m = Math.max(0, j - r); m <= Math.min(n - 1, j + r); m++) if (!air[m]) { sum += ground[m]; c++; }
    // Never below the blade on the ice: a quick knee change outruns the smoothing.
    y[j] = Math.max(sum / c, ground[j]);
  }
  return { keys, duration, yaw, x, y, air, countFrom, halves };
}

const JUMP_FEET: Record<FigureJump, { takeoff: string; landing: string; pick?: Foot; forward?: boolean }> = {
  T: { takeoff: 'RBO', landing: 'RBO', pick: 'L' },
  S: { takeoff: 'LBI', landing: 'RBO' },
  Lo: { takeoff: 'RBO', landing: 'RBO' },
  F: { takeoff: 'LBI', landing: 'RBO', pick: 'R' },
  Lz: { takeoff: 'LBO', landing: 'RBO', pick: 'R' },
  A: { takeoff: 'LFO', landing: 'RBO', forward: true },
  Eu: { takeoff: 'RBO', landing: 'LBI' }
};

/**
 * Timing from motion-capture recordings of skaters' jumps (FS-Jump3D, 2024):
 * flight time grows by about 0.125 s per revolution (a triple is about 0.6 s
 * in the air), peak rotation is about 5 rev/s in a triple and 4 in a double,
 * about half a turn is already done on the ice in the last 0.2 s before
 * takeoff, and the rotation carries on for a quarter turn after landing.
 */
export function flightTime(airRevs: number) { return 0.22 + 0.125 * airRevs; }
function peakRate(airRevs: number) { return 360 * (1.6 + 1.15 * airRevs); }

export function jumpTimeline(jump: FigureJump, airRevs: number): Timeline {
  const j = JUMP_FEET[jump];
  const tf = j.takeoff[0] as Foot, lf = j.landing[0] as Foot;
  const keys: Key[] = [];
  const entry = { key: 'fig.entry', edge: j.takeoff };
  const peak = peakRate(airRevs);
  let t = 0;
  if (j.pick) {
    const f = (p: Pose) => (tf === 'R' ? p : swap(p));
    keys.push({ t: 0, pose: f(TOE_E1), w: 0, v: 1.6, g: tf, label: entry });
    keys.push({ t: 0.62, pose: f(TOE_E2), w: 40, v: 1.5, g: tf });
    keys.push({ t: 0.9, pose: f(TOE_PICK), w: 150, v: 1.4, g: tf, label: { key: 'fig.pick', foot: j.pick } });
    keys.push({ t: 1.04, pose: f(TOE_VAULT), w: peak * 0.75, v: 1.5, g: j.pick, flex: true, label: { key: 'fig.takeoff' } });
    t = 1.04;
  } else {
    const [e1, e2, up] =
      jump === 'S' ? [SAL_E1, SAL_E2, SAL_UP] : jump === 'A' ? [AXEL_E1, AXEL_E2, AXEL_UP] : jump === 'Eu' ? [EU_E1, LOOP_E2, EU_UP] : [LOOP_E1, LOOP_E2, LOOP_UP];
    keys.push({ t: 0, pose: e1, w: 0, v: 1.6, g: tf, label: entry });
    keys.push({ t: 0.62, pose: e2, w: jump === 'S' ? 160 : 60, v: 1.5, g: tf });
    keys.push({ t: 0.95, pose: up, w: peak * 0.5, v: 1.5, g: tf, flex: true, label: { key: 'fig.takeoff', edge: j.takeoff } });
    t = 0.95;
  }
  const T = flightTime(airRevs);
  const fl = (p: Pose) => (lf === 'R' ? p : swap(p));
  // The takeoff key is the last moment on the ice; the flight starts just after it.
  const lift = t + 0.06, land = lift + T;
  const takeoff = t;
  // Edge jumps hold the "h" for a moment after leaving the ice; toe jumps pull in at once.
  keys.push({ t: lift, pose: lerpPose(keys[keys.length - 1].pose, fl(AIR), j.pick ? 0.6 : 0.2), w: peak * 0.9, v: 1.9, g: null, flex: true, count: true, label: { key: 'fig.air' } });
  keys.push({ t: lift + 0.22 * T, pose: fl(AIR), w: peak, v: 1.9, g: null, flex: true });
  keys.push({ t: lift + 0.78 * T, pose: fl(AIR), w: peak, v: 1.9, g: null, flex: true });
  keys.push({ t: lift + 0.93 * T, pose: fl(OPENING), w: peak * 0.6, v: 1.9, g: null, flex: true });
  keys.push({ t: land, pose: fl(LAND), w: peak * 0.25, v: 2, g: lf, label: { key: 'fig.landing', edge: j.landing } });
  keys.push({ t: land + 0.4, pose: fl(LAND_SINK), w: 0, v: 1.8, g: lf });
  keys.push({ t: land + 1.05, pose: fl(GLIDE), w: 0, v: 1.5, g: lf });
  keys.push({ t: land + 1.6, pose: fl(GLIDE), w: 0, v: 1.3, g: lf });
  const yaw0 = j.forward ? 0 : 180;
  return build(keys, yaw0, () => airRevs * 360, true, takeoff);
}

export function spinTimeline(position: SpinPos, flying: boolean, changeFoot: boolean): Timeline {
  const keys: Key[] = [];
  const first: Foot = flying ? 'R' : 'L';
  const second: Foot = first === 'L' ? 'R' : 'L';
  const order: Exclude<SpinPos, 'Co'>[] = position === 'Co' ? ['C', 'S', 'U'] : [position];
  const groups: { foot: Foot; list: Exclude<SpinPos, 'Co'>[] }[] = changeFoot
    ? position === 'Co'
      ? [{ foot: first, list: ['C', 'S'] }, { foot: second, list: ['S', 'U'] }]
      : [{ foot: first, list: order }, { foot: second, list: order }]
    : [{ foot: first, list: order }];

  keys.push({ t: 0, pose: SP_ENTRY, w: 0, v: 1.5, g: 'L', label: { key: 'fig.entry', edge: 'LFO' } });
  keys.push({ t: 0.85, pose: SP_WIND, w: 90, v: 1.1, g: 'L' });
  let t = 0.85;
  if (flying) {
    const lead = POS[groups[0].list[0]].open ?? POS[groups[0].list[0]].pose;
    keys.push({ t: t + 0.35, pose: SP_FLY, w: 260, v: 1.2, g: 'L', label: { key: 'fig.fly' } });
    keys.push({ t: t + 0.5, pose: lerpPose(SP_FLY, onFoot(lead, 'R'), 0.7), w: 420, v: 1.1, g: null });
    t += 1.0;
  } else {
    t += 0.45;
  }
  let firstPos = true;
  groups.forEach((grp, gi) => {
    if (gi > 0) {
      keys.push({ t, pose: grp.foot === 'R' ? SP_STEP_R : swap(SP_STEP_R), w: 300, v: 0.7, g: grp.foot, flex: true, label: { key: 'fig.change', foot: grp.foot } });
      t += 0.45;
    }
    grp.list.forEach((pos) => {
      const spec = POS[pos];
      const label = { key: 'fig.pos.' + pos, foot: grp.foot };
      if (spec.open) {
        keys.push({ t, pose: onFoot(spec.open, grp.foot), w: 520, v: firstPos ? 0.25 : 0, g: grp.foot, flex: true, count: firstPos, label });
        keys.push({ t: t + 0.7, pose: onFoot(spec.pose, grp.foot), w: spec.w, v: 0, g: grp.foot, flex: true });
        keys.push({ t: t + 2.1, pose: onFoot(spec.pose, grp.foot), w: spec.w, v: 0, g: grp.foot, flex: true });
      } else {
        keys.push({ t, pose: onFoot(spec.pose, grp.foot), w: spec.w * 0.85, v: firstPos ? 0.25 : 0, g: grp.foot, flex: true, count: firstPos, label });
        keys.push({ t: t + 1.9, pose: onFoot(spec.pose, grp.foot), w: spec.w, v: 0, g: grp.foot, flex: true });
      }
      firstPos = false;
      t += spec.open ? 2.1 : 1.9;
      t += 0.45;
    });
  });
  keys.push({ t, pose: SPIN_EXIT, w: 220, v: 0.7, g: 'R', label: { key: 'fig.exit', edge: 'RBO' } });
  keys.push({ t: t + 0.6, pose: GLIDE, w: 0, v: 1.0, g: 'R' });
  keys.push({ t: t + 1.4, pose: GLIDE, w: 0, v: 0.8, g: 'R' });
  // End facing backward (yaw 180 mod 360), turning at least as far as planned.
  return build(keys, 0, (raw) => 180 + Math.ceil((raw - 180) / 360) * 360, false);
}

// ---------- Turns ----------

export type FigureTurn = 'three' | 'bracket' | 'rocker' | 'counter' | 'twizzle' | 'loop';

// Turn poses skate on the right foot; swap() puts them on the left.
const TU_ENTRY = P(14, [-42, 10, 6, 1], [8, 0, 30, 0], [30, 62, 12, 0], [22, 66, 12, 0]);
const TU_PREP = P(18, [-12, 6, 32, 0.9], [12, 0, 44, 0], [58, 34, 14, 10], [-22, 44, 10, 0]);
// Forward turns rock onto the front of the blade (not the pick); back turns go over the heel.
const TU_RISE = P(6, [12, 4, 52, 0.8], [2, 0, 16, 0.3], [34, 30, 34, 30], [34, 30, 34, 30]);
const TU_CHECK = P(16, [-38, 10, 10, 1], [10, 0, 38, 0], [-18, 46, 10, 0], [56, 36, 14, 10]);
// Back entries: the free foot is held in front of the skating foot, a little across it, before,
// during and after the turn; it is not swung open to start the turn.
const TUB_ENTRY = P(6, [34, -8, 22, 0.9], [6, 0, 30, 0], [30, 62, 12, 0], [22, 66, 12, 0]);
const TUB_PREP = P(10, [22, -10, 30, 0.9], [10, 0, 46, 0], [58, 34, 14, 10], [-22, 44, 10, 0]);
const TUB_RISE = P(2, [14, -8, 24, 0.8], [-2, 0, 14, 0], [34, 30, 34, 30], [34, 30, 34, 30]);
const TUB_CHECK = P(10, [38, -6, 14, 1], [10, 0, 38, 0], [-18, 46, 10, 0], [56, 36, 14, 10]);
const TUB_GLIDE = P(12, [50, -4, 6, 1], [6, 0, 26, 0], ARMS_OUT, ARMS_OUT);
// The free foot drawn in next to the skating foot, thighs together, as coaches teach it.
const TW_SPIN = P(2, [6, -2, 26, 0.8], [0, 0, 10, 0.2], ARMS_TIGHT, ARMS_TIGHT);
const LP_COIL = P(26, [22, 4, 82, 0.8], [16, 0, 56, 0], [40, 26, 48, 50], [40, 26, 48, 50]);

/** Turns that go round once the way the skater curves; brackets and counters turn against the curve. */
const AGAINST: Record<FigureTurn, boolean> = { three: false, rocker: false, bracket: true, counter: true, twizzle: false, loop: false };

/**
 * Which way a turn rotates. On a counter-clockwise curve (LFO, RFI, RBO, LBI)
 * three turns, rockers, twizzles and loops rotate counter-clockwise; brackets
 * and counters turn against the curve. `cw` is true for a clockwise turn,
 * drawn as the mirror image of the same turn on the other foot.
 */
export function turnSense(kind: FigureTurn, foot: Foot, dir: 'F' | 'B', edge: 'O' | 'I'): { cw: boolean; foot: Foot } {
  const ccwCurve = (foot === 'L') === (dir === 'F') === (edge === 'O');
  const cw = ccwCurve === AGAINST[kind];
  return { cw, foot: cw ? (foot === 'L' ? 'R' : 'L') : foot };
}

/**
 * A one-foot turn seen from the side, for a counter-clockwise skater on
 * `foot` (see turnSense). Entry glide, shoulders wound up against the turn, a
 * quick rise and half turn on the ice, then a checked exit. Twizzles turn
 * about 2.8 times a second, travelling; a loop turns once, low and slower.
 */
export function turnTimeline(kind: FigureTurn, foot: Foot, dir: 'F' | 'B', edge: 'O' | 'I', revs = 3): Timeline {
  const f = (p: Pose) => (foot === 'R' ? p : swap(p));
  const code = foot + dir + edge;
  // Free leg in front of (1) or behind (-1) the body on entry and exit; twizzles and loops keep it
  // where back or forward skating usually has it.
  const leg = kind === 'twizzle' || kind === 'loop' ? { entry: dir === 'B' ? 1 : -1, exit: dir === 'B' ? 1 : -1 } : freeLeg(kind, dir, edge);
  const front = (sd: number) => sd > 0;
  const ENTRY = leg.entry === 0 ? TU_PREP : front(leg.entry) ? TUB_ENTRY : TU_ENTRY;
  const PREP = front(leg.entry) ? TUB_PREP : TU_PREP;
  const RISE = dir === 'B' ? TUB_RISE : TU_RISE;
  const CHECK = front(leg.exit) ? TUB_CHECK : TU_CHECK, OUT = front(leg.exit) ? TUB_GLIDE : GLIDE;
  const keys: Key[] = [];
  keys.push({ t: 0, pose: f(ENTRY), w: 0, v: 1.5, g: foot, label: { key: 'fig.entry', edge: code } });
  keys.push({ t: 0.8, pose: f(PREP), w: 15, v: 1.4, g: foot, label: { key: 'fig.prep' } });
  let want: number;
  let exitCode = code;
  if (kind === 'twizzle') {
    const per = 0.36;
    keys.push({ t: 1.05, pose: lerpPose(f(PREP), f(TW_SPIN), 0.5), w: 400, v: 1.3, g: foot, flex: true, count: true, label: { key: 'fig.turn' } });
    keys.push({ t: 1.25, pose: f(TW_SPIN), w: 1000, v: 1.2, g: foot, flex: true });
    const end = 1.25 + revs * per - 0.2;
    keys.push({ t: end, pose: f(TW_SPIN), w: 1000, v: 1.1, g: foot, flex: true });
    keys.push({ t: end + 0.2, pose: f(CHECK), w: 60, v: 1.1, g: foot, label: { key: 'fig.exit', edge: code } });
    keys.push({ t: end + 0.9, pose: f(OUT), w: 0, v: 1.1, g: foot });
    keys.push({ t: end + 1.5, pose: f(OUT), w: 0, v: 1, g: foot });
    want = revs * 360;
  } else if (kind === 'loop') {
    keys.push({ t: 1.05, pose: f(LP_COIL), w: 160, v: 1.0, g: foot, flex: true, count: true, label: { key: 'fig.turn' } });
    keys.push({ t: 1.45, pose: f(LP_COIL), w: 520, v: 0.8, g: foot, flex: true });
    keys.push({ t: 1.85, pose: lerpPose(f(LP_COIL), f(CHECK), 0.4), w: 260, v: 0.9, g: foot, flex: true });
    keys.push({ t: 2.05, pose: f(CHECK), w: 30, v: 1.1, g: foot, label: { key: 'fig.exit', edge: code } });
    keys.push({ t: 2.75, pose: f(OUT), w: 0, v: 1.1, g: foot });
    keys.push({ t: 3.3, pose: f(OUT), w: 0, v: 1, g: foot });
    want = 360;
  } else {
    // The half turn takes about a quarter of a second on the ice.
    keys.push({ t: 1.1, pose: lerpPose(f(PREP), f(RISE), 0.6), w: 90, v: 1.3, g: foot, flex: true, label: { key: 'fig.turn' } });
    keys.push({ t: 1.24, pose: f(RISE), w: 760, v: 1.2, g: foot, flex: true });
    keys.push({ t: 1.38, pose: lerpPose(f(RISE), f(CHECK), 0.5), w: 200, v: 1.2, g: foot, flex: true });
    const xDir = dir === 'F' ? 'B' : 'F';
    const xEdge = kind === 'three' || kind === 'bracket' ? (edge === 'O' ? 'I' : 'O') : edge;
    exitCode = foot + xDir + xEdge;
    keys.push({ t: 1.55, pose: f(CHECK), w: 20, v: 1.2, g: foot, label: { key: 'fig.exit', edge: exitCode } });
    keys.push({ t: 2.3, pose: f(OUT), w: 0, v: 1.1, g: foot });
    keys.push({ t: 2.9, pose: f(OUT), w: 0, v: 1, g: foot });
    want = 180;
  }
  return build(keys, dir === 'F' ? 0 : 180, () => want, false);
}

// ---------- Moves ----------

export type FigureMove = 'ina' | 'eagle' | 'spiral' | 'charlotte' | 'biellmann' | 'hydro' | 'canti' | 'duck' | 'lunge' | 'split' | 'butterfly' | 'backflip';

// Move poses skate on the right foot; 'B' is both feet on the ice.
const MV_GLIDE = P(14, [-40, 10, 6, 1], [8, 0, 28, 0], [30, 62, 12, 0], [22, 66, 12, 0]);
const MV_BACK = P(16, [-30, 10, 6, 1], [8, 0, 30, 0], [20, 70, 12, 0], [20, 70, 12, 0]);
const MV_TWO = P(8, [4, 8, 30, 0], [4, 8, 30, 0], [30, 50, 20, 0], [30, 50, 20, 0]);
const MV_HOLD: Record<Exclude<FigureMove, 'split' | 'butterfly' | 'backflip'>, { pose: Pose; g: Foot | 'B'; yaw: number }> = {
  ina: { pose: P(-30, [52, 4, 50, 0.2], [-42, 4, 2, 0], [160, 40, 15, 0], [100, 85, 10, 0]), g: 'B', yaw: 10 },
  eagle: { pose: P(-12, [0, 34, 0, 0], [0, 34, 0, 0], [10, 100, 5, 0], [10, 100, 5, 0]), g: 'B', yaw: 90 },
  spiral: { pose: P(62, [-118, 6, 0, 1], [0, 0, 6, 0], [0, 92, 5, 0], [0, 92, 5, 0]), g: 'R', yaw: 0 },
  charlotte: { pose: P(128, [-162, 4, 0, 1], [4, 0, 8, 0], [-120, 10, 0, 0], [-120, 10, 0, 0]), g: 'R', yaw: 180 },
  biellmann: { pose: P(-18, [-150, 8, 30, 1], [0, 0, 6, 0], [178, 12, 10, 0], [178, 12, 10, 0]), g: 'R', yaw: 15 },
  hydro: { pose: P(55, [-70, 55, 5, 1], [80, 0, 125, 0], [55, 30, 0, 0], [10, 100, 10, 0]), g: 'R', yaw: 0 },
  canti: { pose: P(-72, [62, 22, 95, 0], [62, 22, 95, 0], [0, 90, 0, 0], [0, 90, 0, 0]), g: 'B', yaw: 20 },
  duck: { pose: P(30, [92, 2, 0, 0.6], [88, 0, 140, 0], [85, 20, 5, 0], [85, 20, 5, 0]), g: 'R', yaw: 0 },
  lunge: { pose: P(12, [-60, 6, 4, 0], [85, 0, 95, 0], [20, 85, 5, 0], [-10, 80, 5, 0]), g: 'B', yaw: 0 }
};
const MV_SPLIT = P(4, [95, 0, 0, 1], [-95, 0, 0, 1], [10, 95, 5, 0], [10, 95, 5, 0]);
const MV_FLY = P(88, [-20, 0, 20, 1], [-100, 0, 0, 1], [0, 95, 5, 0], [0, 95, 5, 0]);
const MV_TUCK = P(30, [100, 8, 120, 0.8], [100, 8, 120, 0.8], [80, 20, 60, 30], [80, 20, 60, 30]);
const MV_CROUCH = P(20, [30, 8, 70, 0], [30, 8, 70, 0], [-30, 30, 20, 0], [-30, 30, 20, 0]);

/** The moment that shows a move best, as a fraction of its timeline. */
export const MOVE_T: Record<FigureMove, number> = {
  ina: 0.5, eagle: 0.5, spiral: 0.5, charlotte: 0.5, biellmann: 0.5, hydro: 0.5, canti: 0.5, duck: 0.5, lunge: 0.5,
  split: 0.45, butterfly: 0.45, backflip: 0.45
};

/**
 * A move seen from the side: glide in, hold the position, glide out. Air
 * moves (split jump, butterfly, backflip) take off from a crouch instead.
 */
export function moveTimeline(move: FigureMove): Timeline {
  const keys: Key[] = [];
  const at = (yaw: number) => yaw;
  if (move === 'split' || move === 'butterfly' || move === 'backflip') {
    const flip = move === 'backflip';
    const T = flip ? 0.75 : 0.5;
    const air = move === 'split' ? MV_SPLIT : move === 'butterfly' ? MV_FLY : MV_TUCK;
    keys.push({ t: 0, pose: MV_BACK, w: 0, v: 1.5, g: 'R', label: { key: 'fig.entry' } });
    keys.push({ t: 0.8, pose: flip ? MV_TWO : MV_BACK, w: 0, v: 1.4, g: flip ? 'B' : 'R' });
    keys.push({ t: 1.15, pose: MV_CROUCH, w: 0, v: 1.3, g: flip ? 'B' : 'L', label: { key: 'fig.takeoff' } });
    const lift = 1.27, land = lift + T;
    // Split jumps and butterflies make their half turn at the start of the flight, then hold the shape.
    keys.push({ t: lift, pose: lerpPose(MV_CROUCH, air, 0.4), w: flip ? 0 : 900, v: 1.5, g: null, flex: !flip, label: { key: 'fig.air' } });
    if (flip) {
      keys.push({ t: lift + 0.3 * T, pose: { ...air, flip: 110 }, w: 0, v: 1.5, g: null });
      keys.push({ t: lift + 0.7 * T, pose: { ...air, flip: 250 }, w: 0, v: 1.5, g: null });
      keys.push({ t: lift + 0.92 * T, pose: { ...MV_BACK, flip: 340 }, w: 0, v: 1.5, g: null });
    } else {
      keys.push({ t: lift + 0.3 * T, pose: air, w: 0, v: 1.5, g: null });
      keys.push({ t: lift + 0.75 * T, pose: air, w: 0, v: 1.5, g: null });
    }
    const f = (p: Pose) => (flip ? { ...p, flip: 360 } : p);
    keys.push({ t: land, pose: f(LAND), w: 0, v: 1.6, g: 'R', label: { key: 'fig.landing' } });
    keys.push({ t: land + 0.4, pose: f(LAND_SINK), w: 0, v: 1.5, g: 'R' });
    keys.push({ t: land + 1.05, pose: f(GLIDE), w: 0, v: 1.3, g: 'R' });
    keys.push({ t: land + 1.6, pose: f(GLIDE), w: 0, v: 1.2, g: 'R' });
    const tl = build(keys, at(180), (raw) => (flip ? raw : 180), true);
    return tl;
  }
  const h = MV_HOLD[move];
  // Turn to face the way the move is seen best while gliding in, then hold it.
  const rate = h.yaw / 0.7;
  keys.push({ t: 0, pose: MV_GLIDE, w: 0, v: 1.6, g: 'R', label: { key: 'fig.entry' } });
  keys.push({ t: 0.7, pose: lerpPose(MV_GLIDE, h.pose, 0.35), w: rate, v: 1.5, g: 'R' });
  keys.push({ t: 1.4, pose: h.pose, w: 0, v: 1.4, g: h.g, label: { key: 'fig.hold' } });
  keys.push({ t: 3.2, pose: h.pose, w: 0, v: 1.2, g: h.g });
  keys.push({ t: 3.9, pose: lerpPose(h.pose, MV_GLIDE, 0.7), w: -rate, v: 1.2, g: 'R', label: { key: 'fig.exit' } });
  keys.push({ t: 4.6, pose: MV_GLIDE, w: 0, v: 1.1, g: 'R' });
  return build(keys, 0, (raw) => raw, false);
}

// ---------- Sampling ----------

/** `spin` is the rotation rate in degrees per second. */
export interface Scene { pose: Pose; yaw: number; x: number; y: number; air: boolean; revs: number; spin: number; label?: Label }

export function sceneAt(tl: Timeline, tNorm: number): Scene {
  const t = Math.min(1, Math.max(0, tNorm)) * tl.duration;
  const f = (t / tl.duration) * (tl.yaw.length - 1);
  const j = Math.min(tl.yaw.length - 2, Math.floor(f));
  const u = f - j;
  const at = (a: Float32Array) => lerp(a[j], a[j + 1], u);
  const yaw = at(tl.yaw);
  const c = Math.round((tl.countFrom / tl.duration) * (tl.yaw.length - 1));
  const revs = t < tl.countFrom ? 0 : Math.max(0, (yaw - tl.yaw[0] - (tl.halves ? 0 : tl.yaw[c] - tl.yaw[0])) / 360);
  const spin = Math.abs(tl.yaw[j + 1] - tl.yaw[j]) / (tl.duration / (tl.yaw.length - 1));
  return { pose: poseAt(tl, t), yaw, x: at(tl.x), y: at(tl.y), air: tl.air[j] === 1, revs, spin, label: labelAt(tl, t) };
}

// ---------- Dress and hair ----------

/**
 * The skirt of a skating dress as two rings, waist and hem, in the body frame.
 * It hangs from the hips and flares out as the skater turns faster.
 */
export function skirtRings(sc: Scene, n = 14): { waist: V3[]; hem: V3[] } {
  const flare = (20 + 30 * Math.min(1, sc.spin / 1100)) * D;
  const len = 0.27;
  const waist: V3[] = [], hem: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    const c = Math.cos(a), s = Math.sin(a);
    waist.push([c * 0.075, 0.06, s * 0.105]);
    const r = 0.1 + len * Math.sin(flare);
    hem.push([c * r * 0.9, 0.05 - len * Math.cos(flare), s * r]);
  }
  return { waist, hem };
}

/** Where the bun sits: behind the head and a little up, in the body frame. */
export function bunAt(sk: Skeleton): V3 {
  const back: V3 = [sk.head[0] - sk.nose[0], sk.head[1] - sk.nose[1], sk.head[2] - sk.nose[2]];
  return add(add(sk.head, mul(back, 0.95)), [0, 0.035, 0]);
}

/** Convex hull of 2D points (monotone chain), for drawing the skirt's outline. */
export function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], up: [number, number][] = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/**
 * A foot that would go through the ice is turned at the ankle until it only
 * touches it, the way a toe pick meets the ice. `y` is the pelvis height.
 */
export function settleFeet(sk: Skeleton, y: number): Skeleton {
  const legs = sk.legs.map((l) => {
    const pts = [l.toe, l.heel, l.tip];
    const low = (q: V3[]) => Math.min(...q.map((v) => y + v[1]));
    if (low(pts) >= -1e-3 || y + l.ankle[1] <= 0.02) return l;
    const f: V3 = [l.toe[0] - l.ankle[0], 0, l.toe[2] - l.ankle[2]];
    const fl = Math.hypot(f[0], f[2]) || 1;
    const axis: V3 = [-f[2] / fl, 0, f[0] / fl]; // horizontal, across the foot
    const turn = (v: V3, a: number): V3 => {
      const d: V3 = [v[0] - l.ankle[0], v[1] - l.ankle[1], v[2] - l.ankle[2]];
      const c = Math.cos(a), s = Math.sin(a);
      const kxd: V3 = [axis[1] * d[2] - axis[2] * d[1], axis[2] * d[0] - axis[0] * d[2], axis[0] * d[1] - axis[1] * d[0]];
      const kd = axis[0] * d[0] + axis[1] * d[1] + axis[2] * d[2];
      return add(l.ankle, [d[0] * c + kxd[0] * s + axis[0] * kd * (1 - c), d[1] * c + kxd[1] * s + axis[1] * kd * (1 - c), d[2] * c + kxd[2] * s + axis[2] * kd * (1 - c)]);
    };
    // Turn whichever way lifts the foot, by the smallest angle that clears the ice.
    const dir = low(pts.map((v) => turn(v, 0.1))) > low(pts) ? 1 : -1;
    let lo = 0, hi = Math.PI / 2;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (low(pts.map((v) => turn(v, m * dir))) >= 0) hi = m; else lo = m; }
    const a = hi * dir;
    return { ...l, toe: turn(l.toe, a), heel: turn(l.heel, a), tip: turn(l.tip, a) };
  });
  return { ...sk, legs };
}

/**
 * The bodice of the dress as rings up the spine, hips to shoulders, in the body
 * frame: each ring is an ellipse, deep front to back and wide side to side.
 * Drawing the outline of each pair of neighbours gives a shaped torso with a waist.
 */
export function bodiceRings(p: Pose, n = 12): V3[][] {
  const spine: V3 = [Math.sin(p.lean * D), Math.cos(p.lean * D), 0];
  const fwd = rotLean([1, 0, 0], p.lean);
  const rings: [number, number, number][] = [ // height up the spine, depth, width
    [0.03, 0.075, 0.105],
    [0.2, 0.058, 0.078],
    [0.31, 0.078, 0.105],
    [SEG.torso - 0.02, 0.06, 0.15]
  ];
  return rings.map(([h, rx, rz]) => {
    const c = mul(spine, h * (SEG.torso / 0.46));
    const out: V3[] = [];
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      out.push(add(add(c, mul(fwd, Math.cos(a) * rx)), [0, 0, Math.sin(a) * rz]));
    }
    return out;
  });
}
