import { useMemo, useState } from 'react';
import { useT } from '../i18n';
import type { Foot } from '../lib/anim';
import { fit, loopPoints, track, trackAt, twizzlePoints } from '../lib/tracings';
import { AnimControls, useAnimClock } from './AnimControls';
import { Segmented } from './Segmented';

const BOOT = 'M-17 0 C -17 -8, -7 -10, 4 -9 C 13 -8, 19 -4, 19 0 C 19 4, 13 8, 4 9 C -7 10, -17 8, -17 0 Z';
const W = 520, H = 200;

/**
 * Plays the tracing of a twizzle (a row of tiny loops, one per rotation) or a
 * loop turn (one small oval loop on the inside of the curve). The left foot
 * mirrors the drawing.
 */
export type TwizzleRevs = '2' | '3' | '4';

export function LoopTracing({ kind, foot, variantLabel, revs: shared, setRevs: setShared }: {
  kind: 'twizzle' | 'loop'; foot: Foot; variantLabel: string; revs?: TwizzleRevs; setRevs?: (r: TwizzleRevs) => void;
}) {
  const { t } = useT();
  const [own, setOwn] = useState<TwizzleRevs>('3');
  const revs = shared ?? own, setRevs = setShared ?? setOwn;
  const n = Number(revs);
  const clock = useAnimClock(kind === 'twizzle' ? 4 + n * 0.5 : 5, `${kind}-${foot}-${revs}`);
  const g = useMemo(
    () => (kind === 'twizzle' ? track({ ...twizzlePoints(n, 8), pts: fit(twizzlePoints(n, 8).pts, W, H, 26, 30) }) : track({ ...loopPoints(60, 22), pts: fit(loopPoints(60, 22).pts, W, H, 26, 24) })),
    [kind, n]
  );
  const f = trackAt(g, clock.time);
  const left = foot === 'L';
  const mirror = kind === 'twizzle' ? (left ? `translate(0 ${H}) scale(1 -1)` : undefined) : left ? `translate(${W} 0) scale(-1 1)` : undefined;

  let caption: string;
  if (kind === 'twizzle') {
    const k = Math.floor((f.L - g.loopsFrom) / ((g.loopsTo - g.loopsFrom) / n)) + 1;
    caption = f.L < g.loopsFrom ? t('trc.entry') : k > n ? t('trc.twExit', { n }) : t('trc.rotation', { k, n });
  } else {
    caption = f.L < g.loopsFrom ? t('trc.lpEntry') : f.L <= g.loopsTo ? t('trc.lpLoop') : t('trc.lpExit');
  }

  return (
    <>
      {kind === 'twizzle' && (
        <Segmented label={t('trc.rotations')} value={revs} onChange={setRevs} options={[{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }]} />
      )}
      <svg viewBox={`0 0 ${W} ${H + 24}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label={t('anim.label', { variant: variantLabel })}>
        <g transform={mirror}>
          <path d={g.ghost} stroke="var(--line2)" fill="none" strokeWidth="2" strokeDasharray="3 7" strokeLinecap="round" />
          <path d={f.trace} stroke="var(--ice)" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <g transform={`translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.heading.toFixed(1)}) scale(1.05)`}>
            <path d="M-21 0 H23" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
            <path d={BOOT} fill={left ? 'var(--rose)' : 'var(--ice)'} stroke="var(--ink)" strokeWidth="1.5" />
            <path d="M9 -4 L14 0 L9 4" stroke="var(--bg)" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
        <text x={W / 2} y={H + 16} textAnchor="middle" fill="var(--muted)" fontFamily="Manrope, sans-serif" fontSize="15" fontWeight="700">{caption}</text>
      </svg>
      <AnimControls clock={clock} />
      <div className="legend">
        <span><i className="sw" style={{ background: 'var(--ice)' }} />{t('anim.right')}</span>
        <span><i className="sw" style={{ background: 'var(--rose)' }} />{t('anim.left')}</span>
        <span>{t('trc.legend')}</span>
      </div>
    </>
  );
}
