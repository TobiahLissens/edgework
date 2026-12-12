/**
 * Top-down blade animation for one-foot turns and two-foot steps.
 *
 * Paths are drawn for a clockwise entry curve in a 520×200 box; counter-clockwise
 * variants are mirrored with `translate(0 200) scale(1 -1)`.
 */

export type AnimKind = 'three' | 'bracket' | 'rocker' | 'counter' | 'mohawk' | 'choctaw';
export type Foot = 'L' | 'R';
export type Dir = 'F' | 'B';
export type Edge = 'O' | 'I';

type P = [number, number];
type Seg = ['C', P, P, P, P] | ['L', P, P];

export interface Path {
  kind: AnimKind;
  pts: P[];
  cum: number[];
  total: number;
  /** Arc length where the turn (cusp) or foot change starts and ends. */
  c0: number;
  c1: number;
  ghost: string;
  /** +1 rotates with the entry curve (clockwise on screen), -1 against it. */
  spin: 1 | -1;
  /** Which way, in y, the free foot moves to sit beside the skating foot at the turn. */
  freeSide: 1 | -1;
  twoFeet: boolean;
}

const ARCH_IN: Seg = ['C', [30, 172], [110, 82], [190, 54], [250, 50]];
const ARCH_OUT: Seg = ['C', [270, 50], [330, 54], [410, 82], [490, 172]];
const S_IN: Seg = ['C', [30, 186], [100, 126], [180, 110], [250, 110]];
const S_OUT: Seg = ['C', [270, 110], [340, 110], [420, 90], [490, 30]];

const SPECS: Record<AnimKind, { segs: Seg[]; spin: 1 | -1; freeSide: 1 | -1; twoFeet: boolean }> = {
  three: { segs: [ARCH_IN, ['L', [250, 50], [260, 74]], ['L', [260, 74], [270, 50]], ARCH_OUT], spin: 1, freeSide: -1, twoFeet: false },
  bracket: { segs: [ARCH_IN, ['L', [250, 50], [260, 26]], ['L', [260, 26], [270, 50]], ARCH_OUT], spin: -1, freeSide: 1, twoFeet: false },
  rocker: { segs: [S_IN, ['L', [250, 110], [260, 134]], ['L', [260, 134], [270, 110]], S_OUT], spin: 1, freeSide: -1, twoFeet: false },
  counter: { segs: [S_IN, ['L', [250, 110], [260, 86]], ['L', [260, 86], [270, 110]], S_OUT], spin: -1, freeSide: 1, twoFeet: false },
  mohawk: { segs: [ARCH_IN, ['L', [250, 50], [270, 50]], ARCH_OUT], spin: 1, freeSide: -1, twoFeet: true },
  choctaw: { segs: [S_IN, ['L', [250, 110], [270, 110]], S_OUT], spin: 1, freeSide: -1, twoFeet: true }
};

const cache = new Map<AnimKind, Path>();

export function buildPath(kind: AnimKind): Path {
  const hit = cache.get(kind);
  if (hit) return hit;
  const spec = SPECS[kind];
  const pts: P[] = [];
  const segOf: number[] = [];
  spec.segs.forEach((sg, si) => {
    const n = sg[0] === 'C' ? 80 : 12;
    for (let k = si === 0 ? 0 : 1; k <= n; k++) {
      const u = k / n;
      let x: number, y: number;
      if (sg[0] === 'C') {
        const [, a, b, c, d] = sg;
        const m = 1 - u;
        x = m * m * m * a[0] + 3 * m * m * u * b[0] + 3 * m * u * u * c[0] + u * u * u * d[0];
        y = m * m * m * a[1] + 3 * m * m * u * b[1] + 3 * m * u * u * c[1] + u * u * u * d[1];
      } else {
        const [, a, b] = sg;
        x = a[0] + (b[0] - a[0]) * u;
        y = a[1] + (b[1] - a[1]) * u;
      }
      pts.push([x, y]);
      segOf.push(si);
    }
  });
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const last = spec.segs.length - 1;
  let c0 = 0, c1 = 0;
  for (let i = 0; i < pts.length; i++) {
    if (segOf[i] === 0) c0 = cum[i];
    if (segOf[i] < last) c1 = cum[i];
  }
  const path: Path = {
    kind,
    pts,
    cum,
    total: cum[cum.length - 1],
    c0,
    c1,
    ghost: 'M' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L'),
    spin: spec.spin,
    freeSide: spec.freeSide,
    twoFeet: spec.twoFeet
  };
  cache.set(kind, path);
  return path;
}

/** Whether the entry curve runs clockwise seen from above (RFO, LFI, RBI, LBO). */
export function isClockwise(foot: Foot, dir: Dir, edge: Edge): boolean {
  return ((foot === 'R') !== (edge === 'I')) !== (dir === 'B');
}

export function exitOf(kind: AnimKind, foot: Foot, dir: Dir, edge: Edge): { foot: Foot; dir: Dir; edge: Edge } {
  const xDir: Dir = dir === 'F' ? 'B' : 'F';
  const xEdge: Edge = edge === 'O' ? 'I' : 'O';
  const xFoot: Foot = foot === 'L' ? 'R' : 'L';
  switch (kind) {
    case 'three':
    case 'bracket':
      return { foot, dir: xDir, edge: xEdge };
    case 'rocker':
    case 'counter':
      return { foot, dir: xDir, edge };
    case 'mohawk':
      return { foot: xFoot, dir: xDir, edge };
    case 'choctaw':
      return { foot: xFoot, dir: xDir, edge: xEdge };
  }
}

function posAt(path: Path, L: number): { p: P; i: number } {
  if (L <= 0) {
    const A = path.pts[0], B = path.pts[1];
    const d = Math.hypot(B[0] - A[0], B[1] - A[1]);
    return { p: [A[0] + ((A[0] - B[0]) / d) * -L, A[1] + ((A[1] - B[1]) / d) * -L], i: 0 };
  }
  let i = 0;
  while (i < path.pts.length - 2 && path.cum[i + 1] < L) i++;
  const g = Math.min(1, (L - path.cum[i]) / Math.max(0.001, path.cum[i + 1] - path.cum[i]));
  const a = path.pts[i], b = path.pts[i + 1];
  return { p: [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g], i };
}

const angle = (a: P, b: P) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

export interface Frame {
  /** Skating foot position and facing (degrees, 0 = +x), in the clockwise drawing. */
  x: number;
  y: number;
  facing: number;
  freeX: number;
  freeY: number;
  trace: string;
  /** Past the middle of the turn or foot change. */
  turned: boolean;
  /** Label position in the clockwise drawing. */
  labelY: number;
}

export function frameAt(path: Path, t: number, dir: Dir): Frame {
  const tt = Math.min(1, Math.max(0, t));
  const L = tt * path.total;
  const { p, i } = posAt(path, L);
  const travel = angle(path.pts[i], path.pts[i + 1]);
  const fwd = dir === 'F';
  let facing: number;
  if (L <= path.c0) facing = fwd ? travel : travel + 180;
  else if (L >= path.c1) facing = fwd ? travel + 180 : travel;
  else {
    // Rotate through the turn from the entry facing, with or against the curve.
    const j = path.pts.findIndex((_, k) => path.cum[k] >= path.c0);
    const startTravel = angle(path.pts[Math.max(0, j - 1)], path.pts[j]);
    const start = fwd ? startTravel : startTravel + 180;
    const k = (L - path.c0) / (path.c1 - path.c0);
    facing = start + 180 * k * path.spin;
  }
  const mid = (path.c0 + path.c1) / 2;
  const near = Math.min(1, Math.abs(L - mid) / 70);
  const ease = near * near * (3 - 2 * near);
  const fp = posAt(path, L - 38 * ease).p;
  const freeY = fp[1] + 17 * (1 - ease) * path.freeSide;

  let trace = 'M' + path.pts[0][0].toFixed(1) + ' ' + path.pts[0][1].toFixed(1);
  for (let j = 1; j <= i; j++) trace += ' L' + path.pts[j][0].toFixed(1) + ' ' + path.pts[j][1].toFixed(1);
  trace += ' L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1);

  // Keep the label clear of the boot, which is longest vertically when it faces up or down.
  const off = 28 + 18 * Math.abs(Math.sin((facing * Math.PI) / 180));
  const labelY = path.freeSide < 0 ? p[1] - off : p[1] + off + 8;
  return { x: p[0], y: p[1], facing, freeX: fp[0], freeY, trace, turned: L > mid, labelY };
}

/** Where a step's first foot stops drawing and the second foot's tracing begins. */
export function splitTrace(path: Path, t: number): { first: string; second: string } {
  const L = Math.min(1, Math.max(0, t)) * path.total;
  const toD = (pts: P[]) => (pts.length ? 'M' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L') : '');
  const first: P[] = [], second: P[] = [];
  path.pts.forEach((q, k) => {
    if (path.cum[k] > L) return;
    if (path.cum[k] <= Math.min(L, path.c0)) first.push(q);
    else if (path.cum[k] >= path.c1) second.push(q);
  });
  const cur = posAt(path, L).p;
  if (L <= path.c0) first.push(cur);
  else if (L >= path.c1) second.push(cur);
  return { first: toD(first), second: toD(second) };
}
