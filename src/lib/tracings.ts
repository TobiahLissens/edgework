/**
 * Tracings for the turns that rotate without a cusp. A twizzle leaves a row of
 * tiny loops, one per rotation; a loop turn carves one small oval loop into the
 * curve, on the inside of the circle. Coordinates are SVG (y grows downwards).
 */
type Pt = [number, number];

/** One loop that starts and ends on the line heading along it; h > 0 is the loop side. */
function loopAt(x0: number, a: number, c: number, n: number): Pt[] {
  const out: Pt[] = [];
  for (let k = 1; k <= n; k++) {
    const th = (2 * Math.PI * k) / n;
    out.push([x0 + th + a * Math.sin(th), c * (1 - Math.cos(th))]);
  }
  return out;
}

function lineTo(pts: Pt[], x1: number, n: number) {
  const [x0, y0] = pts[pts.length - 1];
  for (let k = 1; k <= n; k++) pts.push([x0 + ((x1 - x0) * k) / n, y0 * (1 - k / n)]);
}

/** A twizzle: tiny loops in a row on a straight line. Also returns where the loops start and end. */
export function twizzlePoints(revs: number, lead: number, perLoop = 90): { pts: Pt[]; loopsFrom: number; loopsTo: number } {
  const pts: Pt[] = [[0, 0]];
  const gap = 1.2, w = 2 * Math.PI;
  let x = lead;
  lineTo(pts, x, 24);
  const loopsFrom = pts.length - 1;
  for (let i = 0; i < revs; i++) {
    pts.push(...loopAt(x, 1.9, 1.5, perLoop));
    x += w;
    if (i < revs - 1) { x += gap; lineTo(pts, x, 6); }
  }
  const loopsTo = pts.length - 1;
  lineTo(pts, x + lead, 24);
  return { pts: pts.map(([px, h]) => [px, -h] as Pt), loopsFrom, loopsTo };
}

/** A loop turn: one small oval loop on a curve, bent onto a circle of radius R with the inside up. */
export function loopPoints(R: number, lead: number, perLoop = 150): { pts: Pt[]; loopsFrom: number; loopsTo: number } {
  const loc: Pt[] = [[-lead, 0]];
  lineTo(loc, 0, 60);
  const loopsFrom = loc.length - 1;
  loc.push(...loopAt(0, 2.3, 3.1, perLoop));
  const loopsTo = loc.length - 1;
  const x1 = 2 * Math.PI;
  lineTo(loc, x1 + lead, 60);
  const pts = loc.map(([px, h]) => {
    const al = (px - x1 / 2) / R;
    return [(R - h) * Math.sin(al), -R + (R - h) * Math.cos(al)] as Pt;
  });
  return { pts, loopsFrom, loopsTo };
}

/** Scales points to fill a W×H box, centred, keeping the aspect ratio. */
export function fit(pts: Pt[], W: number, H: number, padX: number, padY = padX): Pt[] {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min((W - 2 * padX) / (x1 - x0), (H - 2 * padY) / (y1 - y0));
  const ox = (W - (x1 - x0) * k) / 2 - x0 * k, oy = (H - (y1 - y0) * k) / 2 - y0 * k;
  return pts.map(([x, y]) => [x * k + ox, y * k + oy] as Pt);
}

export const pathD = (pts: Pt[], digits = 1) => 'M' + pts.map((q) => q[0].toFixed(digits) + ' ' + q[1].toFixed(digits)).join(' L');

export interface Track { pts: Pt[]; cum: number[]; total: number; ghost: string; loopsFrom: number; loopsTo: number }

export function track({ pts, loopsFrom, loopsTo }: { pts: Pt[]; loopsFrom: number; loopsTo: number }): Track {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, total: cum[cum.length - 1], ghost: pathD(pts), loopsFrom: cum[loopsFrom], loopsTo: cum[loopsTo] };
}

/** Where the blade is at time t (0..1): position, heading in degrees, distance, and the tracing so far. */
export function trackAt(g: Track, t: number) {
  const L = g.total * Math.min(1, Math.max(0, t));
  let j = 0;
  while (j < g.pts.length - 2 && g.cum[j + 1] < L) j++;
  const u = (L - g.cum[j]) / Math.max(0.001, g.cum[j + 1] - g.cum[j]);
  const a = g.pts[j], b = g.pts[j + 1];
  const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
  const heading = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const trace = pathD(g.pts.slice(0, j + 1)) + ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  return { x, y, heading, L, trace };
}

/** Drops points that lie within `eps` of the straight line between their neighbours (Ramer–Douglas–Peucker). */
function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let worst = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / len;
    if (d > worst) { worst = d; at = i; }
  }
  if (worst <= eps) return [a, b];
  return [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
}

/** Glossary card icons, drawn in the 64×32 box the Trace component uses. */
export const TWIZZLE_ICON = pathD(simplify(fit(twizzlePoints(3, 2.5, 48).pts, 64, 32, 4), 0.06));
export const LOOP_TURN_ICON = pathD(simplify(fit(loopPoints(26, 6, 72).pts, 64, 32, 4), 0.06));
