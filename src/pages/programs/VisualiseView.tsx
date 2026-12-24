import { useMemo, useState } from 'react';
import { useT } from '../../i18n';
import { useSettings } from '../../lib/settings';
import { jumpInfo, spinInfo, clock } from '../../lib/program';
import { jumpTimeline, spinTimeline, type FigureJump, type Timeline } from '../../lib/figure';
import { durationOf, kindOf, positions, RINK_H, RINK_W, startTimes, type PlanItem, type Program } from '../../lib/planner';
import { Program3D } from '../../components/Program3D';
import { SideFigure } from '../../components/SideFigure';
import type { Program3DTiming } from '../../skater3d/skater3d';
import { RinkSurface, S, colourOf, pointOn, smoothPath } from './shared';
import { useScores } from './ListView';
import { Transport } from './MusicView';
import { usePlayer } from './usePlayer';

/** A side-view animation for a jump or spin element, if there is one. */
function animationFor(it: PlanItem): { timeline: Timeline; key: string } | null {
  if (it.free) return null;
  const kind = kindOf(it);
  if (kind === 'jump') {
    // A combination shows its hardest jump.
    const parts = it.code.split('+').map(jumpInfo).filter((j): j is NonNullable<typeof j> => !!j);
    if (!parts.length) return null;
    const j = parts.reduce((a, b) => (b.revs > a.revs ? b : a));
    const air = j.type === 'Eu' ? 1 : j.revs + (j.type === 'A' ? 0.5 : 0);
    return { timeline: jumpTimeline(j.type as FigureJump, air), key: j.type + air };
  }
  if (kind === 'spin') {
    const s = spinInfo(it.code);
    if (!s) return null;
    return { timeline: spinTimeline(s.pos, s.flying, s.change), key: it.code };
  }
  return null;
}

export function VisualiseView({ p }: { p: Program }) {
  const { t } = useT();
  const { settings } = useSettings();
  const player = usePlayer(p);
  const [anim, setAnim] = useState(true);
  const [mode, setMode] = useState<'3d' | 'map'>('3d');
  const [skated, setSkated] = useState<Program3DTiming | null>(null);
  const [no3d, setNo3d] = useState(false);
  const in3d = mode === '3d' && !no3d && p.items.length > 0;
  const { tot, byRow } = useScores(p);
  const show = p.segment === 'show';

  // Elements in the order they happen, with where and when.
  const seq = useMemo(() => {
    const ts = startTimes(p);
    const ps = positions(p);
    return p.items
      .map((it, i) => ({ it, i, t0: ts[i], t1: ts[i] + durationOf(it), pos: { x: ps[i].x * S, y: ps[i].y * S } }))
      .sort((a, b) => a.t0 - b.t0);
  }, [p]);
  const pts = seq.map((s) => s.pos);
  const T = player.time;

  // Where the skater is: on an element's spot while spinning, else gliding along the path to the next one.
  const skater = useMemo(() => {
    if (!seq.length) return { x: 300, y: 150 };
    if (T <= seq[0].t0) {
      const u = seq[0].t0 > 0 ? T / seq[0].t0 : 1;
      return { x: 300 + (pts[0].x - 300) * u, y: 150 + (pts[0].y - 150) * u };
    }
    for (let k = 0; k < seq.length; k++) {
      const s = seq[k];
      const next = seq[k + 1];
      if (next && T >= next.t0) continue;
      if (!next) return pts[k];
      const kind = kindOf(s.it);
      const gap = next.t0 - s.t0;
      const hold = kind === 'spin' ? Math.min(durationOf(s.it), gap * 0.8) : kind === 'move' ? Math.min(durationOf(s.it), gap) * 0.5 : 0;
      const u = Math.min(1, Math.max(0, (T - s.t0 - hold) / Math.max(0.1, gap - hold)));
      const e = u * u * (3 - 2 * u);
      return pointOn(pts, k, e);
    }
    return pts[pts.length - 1];
  }, [T, seq, pts]);

  const nowK = seq.findIndex((s) => T >= s.t0 && T < s.t1);
  const nextK = seq.findIndex((s) => s.t0 > T);
  const now = nowK >= 0 ? seq[nowK] : null;
  const next = nextK >= 0 ? seq[nextK] : null;
  const done = seq.filter((s) => s.t0 <= T && !s.it.free);
  const sofar = done.reduce((a, s) => a + (byRow.get(s.i)?.points ?? 0), 0);
  const shownEl = now ?? next;
  const figure = shownEl && anim ? animationFor(shownEl.it) : null;
  const len = player.length;
  // On the map she is where the 3D skater is, once that is worked out.
  const real = in3d ? skated?.where(T) : undefined;
  const dot = real ? { x: (real.x + RINK_W / 2) * S, y: (real.z + RINK_H / 2) * S } : skater;
  const late = in3d ? (skated?.late ?? []).map((l) => seq.find((s) => s.it.id === l.id)?.it.code).filter(Boolean) : [];
  const map = (
    <RinkSurface label={t('pl.visLabel', { at: clock(T) })}>
      {!real && <path d={smoothPath(pts)} fill="none" stroke="var(--line2)" strokeWidth={2.5} strokeDasharray="7 6" />}
      {seq.map((s, k) => (
        <g key={s.it.id} transform={`translate(${s.pos.x},${s.pos.y})`} opacity={s.t0 <= T && k !== nowK ? 0.45 : 1}>
          <circle r={k === nowK ? 15 : 11} fill={colourOf(s.it)} stroke="var(--surface)" strokeWidth={3} />
          <text textAnchor="middle" dy={4} fontSize={11} fontWeight={800} fill="var(--on-accent)">{s.i + 1}</text>
        </g>
      ))}
      <circle cx={dot.x} cy={dot.y} r={9} fill="var(--rose)" stroke="var(--surface)" strokeWidth={3} className={real ? undefined : 'skater'} />
    </RinkSurface>
  );

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="cols">
        <div className="col-main" style={{ flexBasis: 620 }}>
          {!no3d && p.items.length > 0 && (
            <div className="seg" role="group" aria-label={t('pl.3d.view')} style={{ alignSelf: 'start', minWidth: 0 }}>
              <button type="button" aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>{t('pl.3d.skater')}</button>
              <button type="button" aria-pressed={mode === 'map'} onClick={() => setMode('map')}>{t('pl.3d.map')}</button>
            </div>
          )}
          {in3d
            ? <Program3D p={p} time={T} cw={settings.rotation === 'cw'} label={t('pl.3d.label')} onReady={setSkated} onFail={() => setNo3d(true)} />
            : <div className="panel" style={{ padding: 16 }}>{map}</div>}
          <Transport player={player}>
            <div className="seg" role="group" aria-label={t('pl.speed')} style={{ minWidth: 0 }}>
              {[0.5, 1, 2].map((r) => <button key={r} type="button" aria-pressed={player.rate === r} onClick={() => player.setRate(r)}>{r}×</button>)}
            </div>
            {!in3d && (
              <label className="row small" style={{ gap: 6 }}>
                <input type="checkbox" checked={anim} onChange={(e) => setAnim(e.target.checked)} />
                {t('pl.animations')}
              </label>
            )}
          </Transport>
          {!player.hasAudio && <p className="small muted">{p.music ? t('pl.music.missingHint') : t('pl.visNoMusic')}</p>}
          {in3d && (
            <>
              {late.length > 0 && <p className="small"><b>{t('pl.3d.late', { list: late.join(', ') })}</b></p>}
              <p className="small muted">
                {t('pl.3d.about')} {t('j3d.credit')}{' '}
                <a href="https://github.com/ryota-takedalab/FS-Jump3D" target="_blank" rel="noreferrer">FS-Jump3D</a> (Tanaka, Suzuki, Fujii 2024),{' '}
                <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>{t('j3d.adapted')}
              </p>
            </>
          )}
        </div>
        <aside className="col-side" style={{ flexBasis: 320 }}>
          {in3d && <div className="panel" style={{ padding: 12 }}>{map}</div>}
          <div className="panel now-card">
            <span className="seg-label">{now ? t('pl.now') : t('pl.between')}</span>
            {shownEl ? (
              <>
                <h2 className="h2"><span className="kind-dot" style={{ background: colourOf(shownEl.it) }} aria-hidden="true" />{shownEl.it.code}</h2>
                {figure && !in3d && (
                  <div className="now-fig">
                  <SideFigure timeline={figure.timeline} cw={settings.rotation === 'cw'} resetKey={shownEl.it.id + figure.key} label={t('pl.animLabel', { code: shownEl.it.code })} />
                  </div>
                )}
              </>
            ) : (
              <p className="muted">{seq.length ? t('pl.finished') : t('pl.visEmpty')}</p>
            )}
          </div>
          {next && (
            <div className="panel">
              <span className="seg-label">{t('pl.nextIn', { s: Math.ceil(next.t0 - T) })}</span>
              <b style={{ fontSize: 20 }}>{next.it.code}</b>
            </div>
          )}
          {!show && (
            <div className="panel">
              <span className="seg-label">{t('pl.sofar')}</span>
              <span className="pl-big">{sofar.toFixed(2)}</span>
              <span className="small muted">{t('pl.ofTotal', { n: tot.tes.toFixed(2) })}</span>
            </div>
          )}
        </aside>
      </div>
      <div className="strip" aria-label={t('pl.timeline')}>
        <div className="strip-bar" onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); player.seek(((e.clientX - r.left) / r.width) * len); }}>
          {seq.map((s) => (
            <span key={s.it.id} className={'strip-chip' + (s.it.free ? ' move' : '')} style={{ left: (s.t0 / len) * 100 + '%', width: Math.max(0.8, ((s.t1 - s.t0) / len) * 100) + '%', ['--k' as string]: colourOf(s.it) }} />
          ))}
          <span className="strip-head" style={{ left: (T / len) * 100 + '%' }} />
        </div>
        <ol className="order-strip">
          {seq.map((s, k) => (
            <li key={s.it.id}>
              <button type="button" className={'chip' + (k === nowK ? ' on' : '')} aria-current={k === nowK ? 'step' : undefined} onClick={() => player.seek(s.t0)}>
                <span className="kind-dot" style={{ background: colourOf(s.it) }} aria-hidden="true" />
                {s.it.code} <span className="muted small">{clock(s.t0)}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
