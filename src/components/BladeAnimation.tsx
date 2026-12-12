import { buildPath, exitOf, frameAt, isClockwise, splitTrace, type AnimKind, type Dir, type Edge, type Foot } from '../lib/anim';
import { useT } from '../i18n';
import { AnimControls, useAnimClock } from './AnimControls';

const BOOT = 'M-17 0 C -17 -8, -7 -10, 4 -9 C 13 -8, 19 -4, 19 0 C 19 4, 13 8, 4 9 C -7 10, -17 8, -17 0 Z';
const color = (f: Foot) => (f === 'R' ? 'var(--ice)' : 'var(--rose)');

/**
 * Plays the tracing of a turn or step with both skates seen from above.
 * Restarts whenever the variant changes.
 */
export function BladeAnimation({ kind, foot, dir, edge, variantLabel }: { kind: AnimKind; foot: Foot; dir: Dir; edge: Edge; variantLabel: string }) {
  const { t } = useT();
  const clock = useAnimClock(4, `${kind}-${foot}-${dir}-${edge}`);
  const time = clock.time;

  const path = buildPath(kind);
  const f = frameAt(path, time, foot, dir, edge);
  const cw = isClockwise(foot, dir, edge);
  const exit = exitOf(kind, foot, dir, edge);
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
          <g transform={`translate(${f.freeX.toFixed(1)} ${f.freeY.toFixed(1)}) rotate(${f.freeFacing.toFixed(1)}) scale(1.05)`} opacity="0.6">
            <path d={BOOT} fill={color(f.freeFoot)} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="3 3" />
            <path d="M9 -4 L14 0 L9 4" stroke="var(--bg)" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g transform={`translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.facing.toFixed(1)}) scale(1.25)`}>
            <path d="M-21 0 H23" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
            <path d={BOOT} fill={color(f.skatingFoot)} stroke="var(--ink)" strokeWidth="1.5" />
            <path d="M9 -4 L14 0 L9 4" stroke="var(--bg)" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
        <text x={Math.min(480, Math.max(40, f.x)).toFixed(1)} y={labelY.toFixed(1)} textAnchor="middle" fill="var(--ink)" fontFamily="Manrope, sans-serif" fontSize="15" fontWeight="700">
          {code}
        </text>
      </svg>
      <AnimControls clock={clock} />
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
