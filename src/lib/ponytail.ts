/**
 * A ponytail for the side-view skater: a short chain of points with inertia,
 * gravity and damping, hung from the back of the head. It keeps clear of the
 * head; in a side view the dress is drawn over it, so it needs no other body. It is simulated in the
 * figure's own time, so it hangs down her back as she glides, swings out
 * behind her as she turns and settles after a landing, and slows down with the
 * animation in slow motion.
 *
 * World space here is the figure's: x along the travel (already squeezed to
 * fit the frame), y up, z toward the viewer, in body units.
 */
import { sceneAt, SEG, skeleton, toWorld, type Timeline, type V3 } from './figure';

const N = 10; // points in the chain
const LINK = 0.034; // body units between points
const STEP = 1 / 240;
const GRAVITY = 9.81 / 1.6; // body heights per second², for a skater about 1.6 m tall
const DAMP = 0.95; // per step, of motion relative to the head: hair is light and soft

export interface HairState { pts: V3[]; old: V3[]; t: number; tl: Timeline | null; squeeze: number; last: V3 | null }
export const newHair = (): HairState => ({ pts: [], old: [], t: -1, tl: null, squeeze: 1, last: null });

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => mul(a, 1 / (len(a) || 1));

interface Anchor { at: V3; root: V3; head: V3 }

/** Where the ponytail is tied, and the body it must not pass through, at time t (seconds). */
function anchorAt(tl: Timeline, t: number, squeeze: number): Anchor {
  const sc = sceneAt(tl, t / tl.duration);
  const sk = skeleton(sc.pose);
  const W = (v: V3): V3 => { const w = toWorld(v, sc.yaw); return [sc.x * squeeze + w[0], sc.y + w[1], w[2]]; };
  const lean = (sc.pose.lean * Math.PI) / 180;
  const head = W(sk.head), neck = W([Math.sin(lean) * SEG.torso, Math.cos(lean) * SEG.torso, 0]);
  const back = unit(sub(head, W(sk.nose)));
  const up = unit(sub(head, neck));
  return { at: add(add(head, mul(back, 0.085)), mul(up, 0.03)), root: unit(add(back, mul(up, -0.35))), head };
}

function step(s: HairState, a: Anchor) {
  const va = s.last ? sub(a.at, s.last) : [0, 0, 0] as V3;
  s.last = a.at;
  const p = s.pts, o = s.old;
  p[0] = a.at; o[0] = a.at;
  p[1] = add(a.at, mul(a.root, LINK)); o[1] = p[1];
  for (let i = 2; i < N; i++) {
    const v = add(mul(sub(sub(p[i], o[i]), va), DAMP), va);
    o[i] = p[i];
    p[i] = add(add(p[i], v), [0, -GRAVITY * STEP * STEP, 0]);
  }
  const push = (i: number, q: V3) => { o[i] = add(o[i], sub(q, p[i])); p[i] = q; };
  for (let k = 0; k < 6; k++) {
    for (let i = 2; i < N; i++) {
      if (k === 0 && i < 5) {
        // A little stiffness near the tie: each link leans toward continuing the one before.
        const d = mul(sub(sub(mul(p[i - 1], 2), p[i - 2]), p[i]), 0.1);
        p[i] = add(p[i], d); o[i] = add(o[i], d);
      }
      p[i] = add(p[i - 1], mul(unit(sub(p[i], p[i - 1])), LINK));
      if (i > 3) { const e = sub(p[i], a.head); if (len(e) < 0.09) push(i, add(a.head, mul(unit(e), 0.09))); }
    }
  }
}

/** Advance the ponytail to time t (seconds) and return its points, tie first. */
export function ponytailAt(s: HairState, tl: Timeline, t: number, squeeze: number): V3[] {
  if (s.tl !== tl || s.squeeze !== squeeze || t < s.t - 1e-6 || t - s.t > 0.5) {
    // Start again: hang it straight, then let it come to rest a moment before t.
    s.tl = tl; s.squeeze = squeeze;
    s.t = Math.max(0, t - 0.4);
    const a = anchorAt(tl, s.t, squeeze);
    s.pts = []; s.old = [];
    for (let i = 0; i < N; i++) { const q = add(a.at, [0, -i * LINK, 0]); s.pts.push(q); s.old.push(q); }
    s.last = null;
    for (let k = 0; k < 360; k++) step(s, a);
    // Then set it moving with the head, so the start is not a jolt.
    const v = sub(a.at, anchorAt(tl, Math.max(0, s.t - STEP), squeeze).at);
    s.old = s.pts.map((q) => sub(q, v));
    s.last = sub(a.at, v);
  }
  while (s.t < t - 1e-9) {
    s.t = Math.min(t, s.t + STEP);
    step(s, anchorAt(tl, s.t, squeeze));
  }
  return s.pts;
}
