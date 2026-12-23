import { useEffect, useRef, useState } from 'react';
import { mirrorEdge } from '../data/elements';
import { useT } from '../i18n';
import type { CameraName, Jump3DCode, Jump3DTiming, Jump3DView } from '../skater3d/skater3d';
import { AnimControls, useAnimClock } from './AnimControls';
import { Segmented } from './Segmented';
import type { EdgeCall, RotationCall } from '../lib/sov';

/** Turns missing at touchdown for each call: a clear example of the call, not its limit. */
const SHORT: Record<RotationCall, number> = { '': 0, q: 0.25, '<': 0.38, '<<': 0.55 };
const WRONG: Record<EdgeCall, number> = { '': 0, '!': 0.4, e: 1 };
/** The filmed ones; the others are worked out from the closest of these. */
const isFilmed = (jump: Jump3DCode, turns: number) => (jump === 'A' ? turns <= 2 : turns === 2 || turns === 3);

const flip = (edge: string) => edge.slice(0, 2) + (edge[2] === 'I' ? 'O' : 'I');

/**
 * A 3D skater doing the jump, moved by recordings of real skaters. Follows the page's
 * rotations and judging calls. Calls `onFail` when the browser cannot show it.
 */
export function Jump3D({ jump, turns, takeoff, landing, toe, rotCall, edgeCall, cw, label, onFail }: {
  jump: Jump3DCode;
  turns: number;
  takeoff: string;
  landing: string;
  toe: boolean;
  rotCall: RotationCall;
  edgeCall: EdgeCall;
  cw: boolean;
  label: string;
  onFail: () => void;
}) {
  const { t, lang } = useT();
  const host = useRef<HTMLDivElement>(null);
  const phaseEl = useRef<HTMLSpanElement>(null);
  const revsEl = useRef<HTMLSpanElement>(null);
  const [view, setView] = useState<Jump3DView | null>(null);
  const [timing, setTiming] = useState<Jump3DTiming | null>(null);
  const [camera, setCamera] = useState<CameraName | ''>('side');
  const fail = useRef(onFail);
  fail.current = onFail;

  useEffect(() => {
    let gone = false;
    let made: Jump3DView | undefined;
    const lost = () => { if (!gone) fail.current(); };
    import('../skater3d/skater3d')
      .then((m) => (gone ? undefined : m.createView(host.current!, { onLost: lost })))
      .then((v) => {
        if (!v) return;
        if (gone) return v.destroy();
        made = v;
        v.onDrag(() => setCamera(''));
        setView(v);
      })
      .catch(lost);
    return () => { gone = true; made?.destroy(); };
  }, []);

  useEffect(() => {
    if (!view) return;
    let gone = false;
    view.set({ jump, turns, short: SHORT[rotCall], wrongEdge: WRONG[edgeCall], cw })
      .then((x) => { if (x && !gone) setTiming(x); })
      .catch(() => { if (!gone) fail.current(); });
    return () => { gone = true; };
  }, [view, jump, turns, rotCall, edgeCall, cw]);

  const seconds = timing ? timing.end - timing.start : 3;
  // At rest (reduced motion) the skater is in the air.
  const clock = useAnimClock(seconds, `${jump}-${turns}-${timing ? 1 : 0}`, 4, 0.4);

  useEffect(() => {
    if (!view || !timing) return;
    const at = timing.start + clock.time * seconds;
    const revs = view.show(at);
    const inAir = at >= 0 && at < timing.air;
    const key = at < Math.min(-timing.pre, -0.12) ? 'fig.entry' : at < 0 ? (toe ? 'fig.pick' : 'fig.takeoff') : inAir ? 'fig.air' : 'fig.landing';
    const edge = at < 0 ? mirrorEdge(edgeCall === 'e' && at > -0.6 ? flip(takeoff) : takeoff, cw) : mirrorEdge(landing, cw);
    const parts: string[] = [t(key)];
    if (!inAir) parts.push(edge, t(edge[0] === 'L' ? 'fig.leftFoot' : 'fig.rightFoot'));
    phaseEl.current!.textContent = parts.join(' · ');
    revsEl.current!.textContent = !inAir ? '' : t('fig.revs', { n: revs.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });
  }, [view, timing, clock.time, seconds, toe, edgeCall, takeoff, landing, cw, lang, t]);

  return (
    <>
      <div ref={host} className="stage3d" role="img" aria-label={label}>
        {!timing && <span className="stage3d-wait">{t('j3d.loading')}</span>}
        <span ref={phaseEl} className="stage3d-tag" />
        <span ref={revsEl} className="stage3d-tag end" />
      </div>
      <AnimControls clock={clock} />
      <Segmented<CameraName | ''>
        label={t('j3d.camera')}
        value={camera}
        onChange={(v) => { if (v) { setCamera(v); view?.look(v); } }}
        options={(['side', 'judge', 'face', 'above', 'blade'] as const).map((v) => ({ value: v, label: t(`j3d.${v}`), disabled: !timing }))}
      />
      <div className="legend">
        <span><i className="sw" style={{ background: '#1674c4' }} />{t('anim.right')}</span>
        <span><i className="sw" style={{ background: '#c2185b' }} />{t('anim.left')}</span>
        <span>{t('j3d.drag')}</span>
      </div>
      {rotCall && <p className="small">{t('j3d.wedge')}</p>}
      <p className="small muted">
        {t(isFilmed(jump, turns) ? 'j3d.filmed' : 'j3d.estimated')}{' '}
        {t('j3d.credit')} <a href="https://github.com/ryota-takedalab/FS-Jump3D" target="_blank" rel="noreferrer">FS-Jump3D</a> (Tanaka, Suzuki, Fujii 2024),{' '}
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>{t('j3d.adapted')}
      </p>
    </>
  );
}
