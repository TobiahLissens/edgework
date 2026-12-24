import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { durationOf, positions, programLength, RINK_H, RINK_W, startTimes, type Program } from '../lib/planner';
import type { Jump3DView, Program3DOptions, Program3DTiming } from '../skater3d/skater3d';

/** What the 3D skater needs to know about a program: which elements, when and where. */
function planFor(p: Program, cw: boolean): Program3DOptions {
  const ts = startTimes(p);
  const ps = positions(p);
  return {
    items: p.items.map((it, i) => ({
      id: it.id, code: it.code, free: it.free, t: ts[i], dur: durationOf(it), x: ps[i].x - RINK_W / 2, z: ps[i].y - RINK_H / 2
    })),
    length: programLength(p),
    bpm: p.bpm,
    beat0: p.beat0,
    cw
  };
}

/** The planned program, skated in 3D. Follows `time`; calls `onFail` when the browser cannot show it. */
export function Program3D({ p, time, cw, label, onReady, onFail }: {
  p: Program;
  time: number;
  cw: boolean;
  label: string;
  onReady: (t: Program3DTiming | null) => void;
  onFail: () => void;
}) {
  const { t } = useT();
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<Jump3DView | null>(null);
  const [ready, setReady] = useState(false);
  const cb = useRef({ onReady, onFail });
  cb.current = { onReady, onFail };
  // Only a change to what she skates starts the work again, not a new name or grade.
  const plan = JSON.stringify(planFor(p, cw));

  useEffect(() => {
    let gone = false;
    let made: Jump3DView | undefined;
    const lost = () => { if (!gone) cb.current.onFail(); };
    import('../skater3d/skater3d')
      .then((m) => (gone ? undefined : m.createView(host.current!, { onLost: lost, rink: true })))
      .then((v) => {
        if (!v) return;
        if (gone) return v.destroy();
        made = v;
        setView(v);
      })
      .catch(lost);
    return () => { gone = true; made?.destroy(); };
  }, []);

  useEffect(() => {
    if (!view) return;
    let gone = false;
    setReady(false);
    cb.current.onReady(null);
    view.setProgram(JSON.parse(plan) as Program3DOptions)
      .then((x) => { if (x && !gone) { setReady(true); cb.current.onReady(x); } })
      .catch(() => { if (!gone) cb.current.onFail(); });
    return () => { gone = true; };
  }, [view, plan]);

  useEffect(() => { if (view && ready) view.show(time); }, [view, ready, time]);

  return (
    <div ref={host} className="stage3d wide" role="img" aria-label={label}>
      {!ready && <span className="stage3d-wait">{t('pl.3d.loading')}</span>}
    </div>
  );
}
