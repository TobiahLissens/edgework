import { useMemo, useRef } from 'react';
import { mirrorEdge } from '../data/elements';
import { useT } from '../i18n';
import { bodiceRings, hull, settleFeet, sceneAt, skeleton, skirtRings, toWorld, type Foot, type Timeline, type V3 } from '../lib/figure';
import { newHair, ponytailAt } from '../lib/ponytail';
import { AnimControls, useAnimClock } from './AnimControls';

const S = 74; // pixels per body unit
const FOOT = 26; // room below the ice line
const TOP = 44; // room above the highest point for the phase label
const W = 520;
const colour = (f: Foot) => (f === 'R' ? 'var(--ice)' : 'var(--rose)');
/** Arms: a softer ink, so they read apart from the dress. */
const ARM = 'color-mix(in srgb, var(--ink) 72%, var(--bg))';

/** SVG path of a capsule from a to b, radius ra at a and rb at b (screen pixels). */
function capsule(a: number[], b: number[], ra: number, rb: number): string {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  if (len < 0.5) return `M${a[0] - ra} ${a[1]} a${ra} ${ra} 0 1 0 ${2 * ra} 0 a${ra} ${ra} 0 1 0 ${-2 * ra} 0Z`;
  const nx = -dy / len, ny = dx / len;
  const f = (v: number) => v.toFixed(1);
  return `M${f(a[0] + nx * ra)} ${f(a[1] + ny * ra)} L${f(b[0] + nx * rb)} ${f(b[1] + ny * rb)} A${f(rb)} ${f(rb)} 0 0 0 ${f(b[0] - nx * rb)} ${f(b[1] - ny * rb)} L${f(a[0] - nx * ra)} ${f(a[1] - ny * ra)} A${f(ra)} ${f(ra)} 0 0 0 ${f(a[0] + nx * ra)} ${f(a[1] + ny * ra)}Z`;
}
const other = (f: Foot): Foot => (f === 'L' ? 'R' : 'L');

/** Outline of the ponytail: a smoothed curve through the chain, full near the tie and tapering to the tip. */
function tailPath(pts: [number, number][]): string {
  const cr = (a: number, b: number, c: number, d: number, u: number) =>
    0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  const sm: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 4; k++) { const u = k / 4; sm.push([cr(p0[0], p1[0], p2[0], p3[0], u), cr(p0[1], p1[1], p2[1], p3[1], u)]); }
  }
  sm.push(pts[pts.length - 1]);
  const left: string[] = [], right: string[] = [];
  sm.forEach((q, i) => {
    const a = sm[Math.max(0, i - 1)], b = sm[Math.min(sm.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const s = i / (sm.length - 1);
    const w = s < 0.2 ? 1.7 + 1.1 * Math.sqrt(s / 0.2) : 0.35 + 2.45 * (1 - Math.pow((s - 0.2) / 0.8, 1.3));
    left.push(`${(q[0] - (dy / l) * w).toFixed(1)} ${(q[1] + (dx / l) * w).toFixed(1)}`);
    right.push(`${(q[0] + (dy / l) * w).toFixed(1)} ${(q[1] - (dx / l) * w).toFixed(1)}`);
  });
  return 'M' + left.join(' L') + ' L' + right.reverse().join(' L') + 'Z';
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

interface Seg { a: [number, number]; b: [number, number]; z: number; w: number; c: string; depth: boolean; poly?: string }

function revText(n: number, halves: boolean) {
  if (!halves) return String(Math.floor(n + 1e-3));
  const h = Math.floor(n * 2 + 1e-3) / 2;
  const whole = Math.floor(h);
  return h % 1 ? (whole ? whole : '') + '½' : String(whole);
}

/**
 * A side view of the skater doing a jump or a spin, with the same controls
 * as the blade animation. `cw` mirrors everything for a clockwise skater.
 */
export function SideFigure({ timeline, cw, resetKey, label, note }: { timeline: Timeline; cw: boolean; resetKey: string; label: string; note?: string }) {
  const { t } = useT();
  const clock = useAnimClock(timeline.duration, resetKey, 3, 0.5);
  const sc = sceneAt(timeline, clock.time);

  // Frame height follows the element: a jump needs room for its flight, a spin does not.
  const { H, GY } = useMemo(() => {
    let top = 1.6;
    for (let k = 0; k <= 80; k++) {
      const s = sceneAt(timeline, k / 80);
      const sk = skeleton(s.pose);
      for (const v of [sk.head, sk.arms[0].hand, sk.arms[1].hand]) top = Math.max(top, s.y + toWorld(v, s.yaw)[1]);
    }
    const H = Math.ceil(top * S + 10 + TOP + FOOT);
    return { H, GY: H - FOOT };
  }, [timeline]);

  const { ox, trail, squeeze } = useMemo(() => {
    let min = Infinity, max = -Infinity;
    for (const v of timeline.x) { min = Math.min(min, v); max = Math.max(max, v); }
    // Squeeze the travel, not the skater, to fit the frame.
    const squeeze = Math.min(1, (W - 120) / ((max - min) * S || 1));
    const ox = W / 2 - ((min + max) / 2) * S * squeeze;
    const trail: [number, number, number][] = []; // screen x0, x1, end time
    let start = -1;
    const n = timeline.x.length;
    for (let j = 0; j <= n; j++) {
      const on = j < n && !timeline.air[j];
      if (on && start < 0) start = j;
      if (!on && start >= 0) {
        trail.push([ox + timeline.x[start] * S * squeeze, ox + timeline.x[j - 1] * S * squeeze, start / (n - 1)]);
        start = -1;
      }
    }
    return { ox, trail, squeeze };
  }, [timeline]);

  const sk = settleFeet(skeleton(sc.pose), sc.y);
  const hair = useRef(newHair());
  const P = (v: V3): [number, number, number] => {
    const w = toWorld(v, sc.yaw);
    return [ox + sc.x * S * squeeze + w[0] * S, GY - (sc.y + w[1]) * S, cw ? -w[2] : w[2]];
  };
  const shown = (f: Foot) => (cw ? other(f) : f);
  const segs: Seg[] = [];
  const xy = (v: V3): [number, number] => { const q = P(v); return [q[0], q[1]]; };
  /** A limb as a tapered capsule: radius ra at a, rb at b. */
  const limb = (a: V3, b: V3, ra: number, rb: number, c: string, depth = true) => {
    const pa = P(a), pb = P(b);
    segs.push({ a: [pa[0], pa[1]], b: [pb[0], pb[1]], z: (pa[2] + pb[2]) / 2, w: 0, c, depth, poly: capsule(pa, pb, ra, rb) });
  };
  const line = (a: V3, b: V3, w: number, c: string, z?: number) => {
    const pa = P(a), pb = P(b);
    segs.push({ a: [pa[0], pa[1]], b: [pb[0], pb[1]], z: z ?? (pa[2] + pb[2]) / 2, w, c, depth: true });
  };
  const shape = (pts: V3[], c: string, z: number) => {
    const outline = hull(pts.map(xy));
    segs.push({ a: [0, 0], b: [0, 0], z, w: 0, c, depth: false, poly: 'M' + outline.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L') + 'Z' });
  };
  for (const l of sk.legs) {
    const c = colour(shown(l.side));
    limb(l.hip, l.knee, 4.6, 3.4, c);
    limb(l.knee, l.ankle, 3.3, 2.3, c);
    limb(l.ankle, l.toe, 3.2, 2.4, c);
    line(l.heel, l.tip, 2.2, 'var(--ink)');
  }
  for (const a of sk.arms) {
    limb(a.shoulder, a.elbow, 2.6, 2.1, ARM);
    limb(a.elbow, a.hand, 2, 1.6, ARM);
  }
  limb(sk.neck, sk.head, 2.6, 2.6, 'var(--ink)', false);
  // The dress: a bodice with a waist, then the skirt, all at the depth of the body.
  const rings = bodiceRings(sc.pose);
  for (let i = 0; i < rings.length - 1; i++) shape([...rings[i], ...rings[i + 1]], 'var(--ink)', 0);
  const skirt = skirtRings(sc);
  shape([...skirt.waist, ...skirt.hem], 'var(--ink)', 0);
  const head = P(sk.head);
  // The ponytail: drawn with the body when it hangs behind the head, over the head when it swings in front.
  const tail = ponytailAt(hair.current, timeline, clock.time * timeline.duration, squeeze)
    .map((q) => [ox + q[0] * S, GY - q[1] * S, cw ? -q[2] : q[2]] as const);
  const tailZ = tail.reduce((m, q) => m + q[2], 0) / tail.length;
  const tailD = tailPath(tail.map((q) => [q[0], q[1]]));
  const tailFront = tailZ > head[2];
  if (!tailFront) segs.push({ a: [0, 0], b: [0, 0], z: tailZ, w: 0, c: 'var(--ink)', depth: false, poly: tailD });
  segs.sort((p, q) => p.z - q.z);

  // Two eyes on the face, either side of the nose line: each shows while it is on the near side of the head,
  // so a profile shows one and a skater facing us shows both.
  const fwd = sk.nose.map((v, i) => (v - sk.head[i]) / 0.09);
  const eyes = [1, -1]
    .map((side) => P([sk.head[0] + fwd[0] * 0.07, sk.head[1] + fwd[1] * 0.07 + 0.012, sk.head[2] + fwd[2] * 0.07 + side * 0.038]))
    .filter((q) => q[2] > head[2] + 0.012);
  const rootX = ox + sc.x * S * squeeze;
  const lift = clamp(sc.y > 0 ? (sc.y - (timeline.y[0] ?? 0)) / 0.6 : 0);

  const lab = sc.label;
  const parts: string[] = [];
  if (lab) {
    parts.push(t(lab.key as 'fig.entry'));
    if (lab.edge) parts.push(mirrorEdge(lab.edge, cw));
    if (lab.foot) parts.push(t(shown(lab.foot) === 'L' ? 'fig.leftFoot' : 'fig.rightFoot'));
  }
  const revs = sc.revs >= (timeline.halves ? 0.5 : 1) ? revText(sc.revs, timeline.halves) : '';

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="stage" role="img" aria-label={label}>
        <line x1="0" x2={W} y1={GY + 1.5} y2={GY + 1.5} stroke="var(--line2)" strokeWidth="2" />
        {trail.map(([x0, x1, start], i) =>
          clock.time >= start ? (
            <line key={i} x1={x0} x2={Math.min(x1, rootX)} y1={GY + 1.5} y2={GY + 1.5} stroke="var(--ice)" strokeWidth="3.5" strokeLinecap="round" opacity="0.55" />
          ) : null
        )}
        <ellipse cx={rootX} cy={GY + 2} rx={24 - 12 * lift} ry={4 - 1.5 * lift} fill="var(--ink)" opacity={0.12 - 0.06 * lift} />
        {segs.map((s, i) => s.poly ? (
          <path key={i} d={s.poly} fill={s.c} opacity={s.depth ? (0.55 + 0.45 * clamp((s.z + 0.12) / 0.24)).toFixed(2) : undefined} />
        ) : (
          <line
            key={i}
            x1={s.a[0].toFixed(1)} y1={s.a[1].toFixed(1)} x2={s.b[0].toFixed(1)} y2={s.b[1].toFixed(1)}
            stroke={s.c} strokeWidth={s.w} strokeLinecap="round"
            opacity={s.depth ? (0.5 + 0.5 * clamp((s.z + 0.12) / 0.24)).toFixed(2) : undefined}
          />
        ))}
        <circle cx={head[0].toFixed(1)} cy={head[1].toFixed(1)} r="7" fill="var(--ink)" />
        <circle cx={tail[0][0].toFixed(1)} cy={tail[0][1].toFixed(1)} r="2.6" fill="var(--ink)" />
        {tailFront && <path d={tailD} fill="var(--ink)" />}
        {eyes.map((q, i) => <circle key={i} cx={q[0].toFixed(1)} cy={q[1].toFixed(1)} r={eyes.length > 1 ? 1.5 : 1.8} fill="var(--bg)" />)}
        <text x="16" y="28" fill="var(--ink)" fontFamily="Manrope, sans-serif" fontSize="15" fontWeight="700">{parts.join(' · ')}</text>
        {revs && (
          <text x={W - 16} y="28" textAnchor="end" fill="var(--rose)" fontFamily="Manrope, sans-serif" fontSize="15" fontWeight="700">
            {t('fig.revs', { n: revs })}
          </text>
        )}
      </svg>
      <AnimControls clock={clock} />
      <div className="legend">
        <span><i className="sw" style={{ background: 'var(--ice)' }} />{t('fig.right')}</span>
        <span><i className="sw" style={{ background: 'var(--rose)' }} />{t('fig.left')}</span>
      </div>
      <p className="small muted">{note ?? t('fig.note')}</p>
    </>
  );
}
