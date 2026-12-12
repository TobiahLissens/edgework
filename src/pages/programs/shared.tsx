import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useT } from '../../i18n';
import { kindOf, RINK_H, RINK_W, type ItemKind, type PlanItem, type Program } from '../../lib/planner';
import type { Segment } from '../../lib/program';

export type T = ReturnType<typeof useT>['t'];

/** True on screens wide enough for the music timeline and the rink editor (tablets and up). */
export function useWide(): boolean {
  const q = '(min-width: 721px)';
  const [wide, setWide] = useState(() => typeof window === 'undefined' || window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

export const segName = (t: T, s: Segment) => t(s === 'sp' ? 'calc.sp' : s === 'fs' ? 'calc.fs' : 'pl.show');

export const KIND_COLOUR: Record<ItemKind, string> = {
  jump: 'var(--ice)',
  spin: 'var(--lilac)',
  stsq: 'var(--teal)',
  chsq: 'var(--gold)',
  chsp: 'var(--gold)',
  unknown: 'var(--muted)',
  move: 'var(--rose)'
};
export const colourOf = (it: PlanItem) => KIND_COLOUR[kindOf(it)];

/** A button that opens a small menu or panel below it, closed by Escape or a click elsewhere. */
export function Popover({ label, button, children, align = 'right', className = 'btn ghost pop-btn' }: {
  label: string;
  button: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        (ref.current?.querySelector('button') as HTMLButtonElement | null)?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="pop" ref={ref}>
      <button type="button" className={className} aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
        {button}
      </button>
      {open && <div className={'pop-panel ' + align}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

/** Stroke icons. */
export function Ico({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
export const ICON = {
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  redo: 'M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  share: 'M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  back5: 'M11 17l-5-5 5-5M18 17l-5-5 5-5',
  fwd5: 'M13 17l5-5-5-5M6 17l5-5-5-5',
  restart: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  plus: 'M12 5v14M5 12h14'
};

/** Smooth path through points (Catmull-Rom as cubic Béziers), in SVG units. */
export function smoothPath(pts: { x: number; y: number }[], k = 0.18): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) * k, y: p1.y + (p2.y - p0.y) * k };
    const c2 = { x: p2.x - (p3.x - p1.x) * k, y: p2.y - (p3.y - p1.y) * k };
    d += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

/** Point on the same curve: segment i, fraction u. */
export function pointOn(pts: { x: number; y: number }[], i: number, u: number, k = 0.18): { x: number; y: number } {
  const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1] ?? pts[i], p3 = pts[i + 2] ?? p2;
  const c1 = { x: p1.x + (p2.x - p0.x) * k, y: p1.y + (p2.y - p0.y) * k };
  const c2 = { x: p2.x - (p3.x - p1.x) * k, y: p2.y - (p3.y - p1.y) * k };
  const v = 1 - u;
  return {
    x: v * v * v * p1.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * p2.x,
    y: v * v * v * p1.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * p2.y
  };
}

export const S = 10; // SVG units per metre
export const RW = RINK_W * S;
export const RH = RINK_H * S;

/** The ice surface with its markings, judges along the bottom edge. Children are drawn on top. */
export function RinkSurface({ children, label, svgRef, onPointerDown }: {
  children?: ReactNode;
  label: string;
  svgRef?: React.Ref<SVGSVGElement>;
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
}) {
  const { t } = useT();
  const pad = 14;
  return (
    <svg ref={svgRef} className="rink" viewBox={`${-pad} ${-pad} ${RW + pad * 2} ${RH + pad * 2 + 18}`} role="img" aria-label={label} onPointerDown={onPointerDown}>
      <rect x={0} y={0} width={RW} height={RH} rx={85} fill="var(--ice-floor)" stroke="var(--line2)" strokeWidth={3} />
      <line x1={RW / 2} y1={0} x2={RW / 2} y2={RH} stroke="var(--rink-red)" strokeWidth={3} opacity={0.5} />
      <line x1={RW / 2 - 90} y1={0} x2={RW / 2 - 90} y2={RH} stroke="var(--rink-blue)" strokeWidth={3} opacity={0.35} />
      <line x1={RW / 2 + 90} y1={0} x2={RW / 2 + 90} y2={RH} stroke="var(--rink-blue)" strokeWidth={3} opacity={0.35} />
      <circle cx={RW / 2} cy={RH / 2} r={45} fill="none" stroke="var(--rink-blue)" strokeWidth={2} opacity={0.35} />
      {[[110, 75], [110, 225], [490, 75], [490, 225]].map(([cx, cy]) => (
        <circle key={cx + '-' + cy} cx={cx} cy={cy} r={45} fill="none" stroke="var(--rink-red)" strokeWidth={2} opacity={0.25} />
      ))}
      <line x1={RW / 2 - 70} y1={RH + 12} x2={RW / 2 + 70} y2={RH + 12} stroke="var(--muted)" strokeWidth={3} strokeLinecap="round" />
      <text x={RW / 2} y={RH + 28} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--muted)" letterSpacing="1.5">{t('pl.judges').toUpperCase()}</text>
      {children}
    </svg>
  );
}

/** Short label of an item for chips and maps. */
export const itemLabel = (it: PlanItem) => it.code;

export function relTime(t: T, ms: number): string {
  const d = (Date.now() - ms) / 1000;
  if (d < 60) return t('pl.ago.now');
  if (d < 3600) return t('pl.ago.min', { n: Math.round(d / 60) });
  if (d < 86400) return t('pl.ago.hour', { n: Math.round(d / 3600) });
  if (d < 86400 * 14) return t('pl.ago.day', { n: Math.round(d / 86400) });
  return t('pl.ago.week', { n: Math.round(d / 86400 / 7) });
}

/** Read a file the person picked. */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

export type Change = (fn: (p: Program) => Program, coalesce?: string) => void;
