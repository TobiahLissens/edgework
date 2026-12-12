import { useRef, useState } from 'react';
import { useT } from '../../i18n';
import { positions, RINK_H, RINK_W, type Program } from '../../lib/planner';
import { RinkSurface, S, colourOf, smoothPath, type Change, type T } from './shared';

/** Simple advice on how the elements use the ice. */
function coverage(t: T, pts: { x: number; y: number }[]): string[] {
  if (pts.length < 3) return [];
  const tips: string[] = [];
  const left = pts.filter((p) => p.x < RINK_W / 2).length;
  const right = pts.length - left;
  if (Math.min(left, right) / pts.length < 0.25) tips.push(t(left > right ? 'pl.cov.left' : 'pl.cov.right'));
  const near = pts.filter((p) => p.y > RINK_H * 0.6).length;
  if (near / pts.length < 0.2) tips.push(t('pl.cov.judges'));
  const corners = pts.filter((p) => (p.x < 12 || p.x > RINK_W - 12)).length;
  if (corners === 0) tips.push(t('pl.cov.ends'));
  const close = pts.some((a, i) => pts.some((b, k) => k > i + 1 && Math.hypot(a.x - b.x, a.y - b.y) < 3));
  if (close) tips.push(t('pl.cov.crowded'));
  if (!tips.length) tips.push(t('pl.cov.good'));
  return tips;
}

export function RinkView({ p, change }: { p: Program; change: Change }) {
  const { t } = useT();
  const pts = positions(p);
  const [sel, setSel] = useState<string | null>(null);
  const [asText, setAsText] = useState(false);
  const svg = useRef<SVGSVGElement>(null);

  const toMetres = (cx: number, cy: number) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const pt = new DOMPoint(cx, cy).matrixTransform(m);
    return { x: Math.round(Math.min(RINK_W - 1, Math.max(1, pt.x / S)) * 2) / 2, y: Math.round(Math.min(RINK_H - 1, Math.max(1, pt.y / S)) * 2) / 2 };
  };
  const place = (id: string, x: number, y: number, tag: string) =>
    change((q) => {
      const ps = positions(q);
      // Fix every element's spot the first time one moves, so the others stay where they are.
      return { ...q, items: q.items.map((it, i) => (it.id === id ? { ...it, x, y } : { ...it, x: ps[i].x, y: ps[i].y })) };
    }, tag);

  const svgPts = pts.map((q) => ({ x: q.x * S, y: q.y * S }));
  const tips = coverage(t, pts);

  return (
    <div className="cols">
      <div className="col-main" style={{ flexBasis: 640 }}>
        <div className="panel" style={{ padding: 16 }}>
          <RinkSurface label={t('pl.rinkLabel', { n: p.items.length })} svgRef={svg}>
            <path d={smoothPath(svgPts)} fill="none" stroke="var(--rose)" strokeWidth={2.5} strokeDasharray="7 6" opacity={0.7} />
            {p.items.map((it, i) => {
              const q = svgPts[i];
              const right = q.x > RINK_W * S - 90;
              return (
                <g
                  key={it.id}
                  className={'rink-el' + (sel === it.id ? ' sel' : '')}
                  transform={`translate(${q.x},${q.y})`}
                  tabIndex={0}
                  role="button"
                  aria-label={t('pl.rinkEl', { n: i + 1, code: it.code, x: pts[i].x, y: pts[i].y })}
                  onFocus={() => setSel(it.id)}
                  onKeyDown={(e) => {
                    const d = e.shiftKey ? 2 : 0.5;
                    const mv: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] };
                    const m = mv[e.key];
                    if (!m) return;
                    e.preventDefault();
                    place(it.id, Math.min(RINK_W - 1, Math.max(1, pts[i].x + m[0])), Math.min(RINK_H - 1, Math.max(1, pts[i].y + m[1])), 'key-' + it.id);
                  }}
                  onPointerDown={(e) => {
                    const el = e.currentTarget;
                    el.setPointerCapture(e.pointerId);
                    setSel(it.id);
                    const tag = 'drag-' + it.id + '-' + e.timeStamp;
                    const onMove = (ev: PointerEvent) => { const m = toMetres(ev.clientX, ev.clientY); place(it.id, m.x, m.y, tag); };
                    const onUp = () => {
                      el.removeEventListener('pointermove', onMove);
                      el.removeEventListener('pointerup', onUp);
                      el.removeEventListener('pointercancel', onUp);
                    };
                    el.addEventListener('pointermove', onMove);
                    el.addEventListener('pointerup', onUp);
                    el.addEventListener('pointercancel', onUp);
                  }}
                >
                  <circle r={13} fill={colourOf(it)} stroke="var(--surface)" strokeWidth={3} strokeDasharray={it.free ? '4 3' : undefined} />
                  <text textAnchor="middle" dy={4.5} fontSize={12} fontWeight={800} fill="var(--on-accent)">{i + 1}</text>
                  <text x={right ? -18 : 18} dy={4.5} textAnchor={right ? 'end' : 'start'} fontSize={13} fontWeight={700} fill="var(--ink)" paintOrder="stroke" stroke="var(--ice-floor)" strokeWidth={4}>{it.code}</text>
                </g>
              );
            })}
          </RinkSurface>
        </div>
        <p className="small muted">{t('pl.rinkHint')}</p>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn ghost small-btn" onClick={() => change((q) => ({ ...q, items: q.items.map(({ x: _x, y: _y, ...rest }) => rest) }))}>{t('pl.rinkReset')}</button>
          <button type="button" className="btn ghost small-btn" aria-expanded={asText} onClick={() => setAsText(!asText)}>{t('pl.rinkText')}</button>
        </div>
        {asText && (
          <table className="tt">
            <thead><tr><th scope="col">#</th><th scope="col">{t('calc.element')}</th><th scope="col">{t('pl.rinkAlong')}</th><th scope="col">{t('pl.rinkAcross')}</th></tr></thead>
            <tbody>
              {p.items.map((it, i) => (
                <tr key={it.id}><td>{i + 1}</td><th scope="row">{it.code}</th><td>{pts[i].x} m</td><td>{pts[i].y} m</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <aside className="col-side" style={{ flexBasis: 280 }}>
        <div className="panel">
          <h2 className="h2">{t('pl.order')}</h2>
          <ol className="order-list">
            {p.items.map((it, i) => (
              <li key={it.id} className={sel === it.id ? 'sel' : ''}>
                <span className="kind-dot" style={{ background: colourOf(it) }} aria-hidden="true" />
                <span className="muted">{i + 1}</span> {it.code}
              </li>
            ))}
          </ol>
        </div>
        <div className="panel">
          <h2 className="h2">{t('pl.coverage')}</h2>
          <ul className="list">
            {tips.map((tip) => <li key={tip}><span className="dot" aria-hidden="true">i</span>{tip}</li>)}
          </ul>
        </div>
      </aside>
    </div>
  );
}
