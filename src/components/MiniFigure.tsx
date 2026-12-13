import type { ReactNode } from 'react';
import { bunAt, hull, settleFeet, skeleton, skirtRings, toWorld, type Scene, type V3 } from '../lib/figure';

/** Pixels per body unit in the card icon, and the ice line's height in its box. */
const S = 19;
export const MINI_W = 64;
export const MINI_H = 48;
const GY = MINI_H - 4;
/** The free leg: a solid lighter tint, so overlapping segments do not show joints. */
const FREE = 'color-mix(in srgb, var(--cat, var(--ice)) 45%, var(--surface))';

export interface MiniSeg { a: [number, number]; b: [number, number]; z: number; w: number; free: boolean; body: boolean }

/** The figure at one moment, as 2D line segments in the icon box, back to front. */
export function miniSegments(sc: Scene, cx = MINI_W / 2): { segs: MiniSeg[]; head: [number, number]; bun: [number, number]; skirt: string; ground: number } {
  const sk = settleFeet(skeleton(sc.pose), sc.y);
  const P = (v: V3): [number, number, number] => {
    const w = toWorld(v, sc.yaw);
    return [cx + w[0] * S, GY - (sc.y + w[1]) * S, w[2]];
  };
  const segs: MiniSeg[] = [];
  const line = (a: V3, b: V3, w: number, free = false, body = false) => {
    const pa = P(a), pb = P(b);
    segs.push({ a: [pa[0], pa[1]], b: [pb[0], pb[1]], z: (pa[2] + pb[2]) / 2, w, free, body });
  };
  // The skating leg is the one lower down: the other is drawn lighter.
  const low = Math.min(...sk.legs.map((l) => toWorld(l.ankle, sc.yaw)[1]));
  for (const l of sk.legs) {
    const free = toWorld(l.ankle, sc.yaw)[1] > low + 0.05 || sc.air;
    line(l.hip, l.knee, 2.9, free && !sc.air);
    line(l.knee, l.ankle, 2.6, free && !sc.air);
    line(l.ankle, l.toe, 2.1, free && !sc.air);
    line(l.heel, l.tip, 1.2, free && !sc.air);
  }
  for (const a of sk.arms) {
    line(a.shoulder, a.elbow, 2);
    line(a.elbow, a.hand, 1.8);
  }
  line(sk.legs[0].hip, sk.legs[1].hip, 3.2, false, true);
  line(sk.pelvis, sk.neck, 4.6, false, true);
  line(sk.arms[0].shoulder, sk.arms[1].shoulder, 3, false, true);
  segs.sort((p, q) => p.z - q.z);
  const h = P(sk.head), b = P(bunAt(sk));
  const rings = skirtRings(sc, 10);
  const skirt = hull([...rings.waist, ...rings.hem].map((v) => { const q = P(v); return [q[0], q[1]] as [number, number]; }))
    .map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
  return { segs, head: [h[0], h[1]], bun: [b[0], b[1]], skirt, ground: GY };
}

/** One figure in an icon: the moment to draw, where to stand it, and how strongly. */
export interface MiniLayer { scene: Scene; cx?: number; opacity?: number }

/** A small side-view skater for a glossary card, drawn in the card's category colour. */
export function MiniFigure({ layers, children, back }: { layers: MiniLayer[]; children?: ReactNode; back?: ReactNode }) {
  return (
    <svg width={MINI_W} height={MINI_H} viewBox={`0 0 ${MINI_W} ${MINI_H}`} className="mini-fig" aria-hidden="true">
      <line x1="4" x2={MINI_W - 4} y1={GY + 1} y2={GY + 1} stroke="var(--line2)" strokeWidth="1.5" strokeLinecap="round" />
      {back}
      {layers.map((l, k) => {
        const { segs, head, bun, skirt } = miniSegments(l.scene, l.cx);
        return (
          <g key={k} stroke="var(--cat, var(--ice))" strokeLinecap="round" opacity={l.opacity}>
            {segs.map((s, i) => (
              <line key={i} x1={s.a[0].toFixed(1)} y1={s.a[1].toFixed(1)} x2={s.b[0].toFixed(1)} y2={s.b[1].toFixed(1)} strokeWidth={s.w} stroke={s.free ? FREE : undefined} />
            ))}
            <polygon points={skirt} fill="var(--cat, var(--ice))" stroke="none" />
            <circle cx={bun[0].toFixed(1)} cy={bun[1].toFixed(1)} r="1.9" fill="var(--cat, var(--ice))" stroke="none" />
            <circle cx={head[0].toFixed(1)} cy={head[1].toFixed(1)} r="3" fill="var(--cat, var(--ice))" stroke="none" />
          </g>
        );
      })}
      {children}
    </svg>
  );
}

export const MINI_GROUND = GY;
