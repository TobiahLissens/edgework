import { useEffect, useRef, useState } from 'react';
import { buildPath, exitOf, frameAt, isClockwise, splitTrace, type AnimKind, type Dir, type Edge, type Foot } from '../lib/anim';
import { useT } from '../i18n';

const BOOT = 'M-17 0 C -17 -8, -7 -10, 4 -9 C 13 -8, 19 -4, 19 0 C 19 4, 13 8, 4 9 C -7 10, -17 8, -17 0 Z';
const color = (f: Foot) => (f === 'R' ? 'var(--ice)' : 'var(--rose)');

function usePrefersReducedMotion() {
  const [reduce] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  return reduce;
}

/**
 * Plays the tracing of a turn or step with both skates seen from above.
 * Restarts whenever the variant changes.
 */
export function BladeAnimation({ kind, foot, dir, edge, variantLabel }: { kind: AnimKind; foot: Foot; dir: Dir; edge: Edge; variantLabel: string }) {
  const { t } = useT();
  const reduce = usePrefersReducedMotion();
  const [time, setTime] = useState(reduce ? 1 : 0);
  const [playing, setPlaying] = useState(!reduce);
  const [slow, setSlow] = useState(false);
  const state = useRef({ hold: 0, slow, playing });
  state.current.slow = slow;
  state.current.playing = playing;

  useEffect(() => {
    setTime(reduce ? 1 : 0);
    state.current.hold = 0;
  }, [kind, foot, dir, edge, reduce]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (state.current.playing) {
        setTime((prev) => {
          let next = prev + dt / (state.current.slow ? 11 : 4);
          if (next >= 1) {
            next = 1;
            state.current.hold += dt;
            if (state.current.hold > 1.2) {
              state.current.hold = 0;
              next = 0;
            }
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const path = buildPath(kind);
  const f = frameAt(path, time, dir);
  const cw = isClockwise(foot, dir, edge);
  const exit = exitOf(kind, foot, dir, edge);
  const skatingFoot: Foot = path.twoFeet && f.turned ? exit.foot : foot;
  const freeFoot: Foot = skatingFoot === 'L' ? 'R' : 'L';
  const code = f.turned ? exit.foot + exit.dir + exit.edge : foot + dir + edge;
  const labelY = Math.min(218, Math.max(-8, cw ? f.labelY : 200 - f.labelY + 10));
  const split = path.twoFeet ? splitTrace(path, time) : null;

  return (
    <>
      <svg viewBox="0 -24 520 248" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label={t('anim.label', { variant: variantLabel })}>
        <g transform={cw ? undefined : 'translate(0 200) scale(1 -1)'}>
          <path d={path.ghost} stroke="var(--line2)" fill="none" strokeWidth="2" strokeDasharray="3 7" strokeLinecap="round" />
          {split ? (
            <>
              <path d={split.first} stroke={color(foot)} fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d={split.second} stroke={color(exit.foot)} fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : (
            <path d={f.trace} stroke="var(--ice)" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          )}
          <g transform={`translate(${f.freeX.toFixed(1)} ${f.freeY.toFixed(1)}) rotate(${f.facing.toFixed(1)}) scale(1.05)`} opacity="0.6">
            <path d={BOOT} fill={color(freeFoot)} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="3 3" />
            <path d="M9 -4 L14 0 L9 4" stroke="var(--bg)" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g transform={`translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.facing.toFixed(1)}) scale(1.25)`}>
            <path d="M-21 0 H23" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
            <path d={BOOT} fill={color(skatingFoot)} stroke="var(--ink)" strokeWidth="1.5" />
            <path d="M9 -4 L14 0 L9 4" stroke="var(--bg)" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
        <text x={Math.min(480, Math.max(40, f.x)).toFixed(1)} y={labelY.toFixed(1)} textAnchor="middle" fill="var(--ink)" fontFamily="Manrope, sans-serif" fontSize="15" fontWeight="700">
          {code}
        </text>
      </svg>
      <div className="anim-controls">
        <button type="button" className="play-btn" onClick={() => setPlaying(!playing)} aria-label={playing ? t('anim.pause') : t('anim.play')}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="var(--bg)" d={playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z'} />
          </svg>
        </button>
        <button type="button" className="chip" aria-pressed={slow} onClick={() => setSlow(!slow)} style={slow ? { background: 'var(--rose)', borderColor: 'var(--rose)', color: 'var(--on-accent)' } : undefined}>
          {t('anim.slow')}
        </button>
        <input
          type="range" min={0} max={1000} step={1} value={Math.round(time * 1000)}
          onChange={(e) => { setPlaying(false); state.current.hold = 0; setTime(Number(e.target.value) / 1000); }}
          aria-label={t('anim.position')}
        />
      </div>
      <div className="legend">
        <span><i className="sw" style={{ background: 'var(--ice)' }} />{t('anim.right')}</span>
        <span><i className="sw" style={{ background: 'var(--rose)' }} />{t('anim.left')}</span>
        <span><i className="sw" style={{ border: '1.5px dashed var(--ink)', opacity: 0.6 }} />{t('anim.free')}</span>
        <span>{t('anim.arrow')}</span>
      </div>
      <p className="small muted">{t('anim.freeNote')}</p>
    </>
  );
}
