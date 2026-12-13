import { useMemo } from 'react';
import type { Element } from '../data/elements';
import { jumpTimeline, moveTimeline, MOVE_T, sceneAt, spinTimeline, type FigureJump } from '../lib/figure';
import { MiniFigure, MINI_GROUND as G, MINI_W, type MiniLayer } from './MiniFigure';
import { Trace } from './Trace';

/**
 * The moment of each animation that best shows the element: the take-off for jumps
 * (in the air they all look alike at this size), the held position for spins.
 */
/** Jumps: seconds into the entry, the reach before the pick or the coiled edge before take-off. */
const JUMP_T: Record<FigureJump, number> = { T: 0.76, S: 0.63, Lo: 0.51, F: 0.76, Lz: 0.76, A: 0.45, Eu: 0.53 };
const SPIN_T = { U: 0.21, S: 0.58, C: 0.32, L: 0.34 } as const;

/** Card icon: a small side-view skater for jumps and spins, the traced edge for everything else. */
export function ElementIcon({ el }: { el: Element }) {
  const icon = useMemo(() => {
    if (el.jump) {
      const j = (el.code === 'Eu' ? 'Eu' : el.jump.jump) as FigureJump;
      const tl = jumpTimeline(j, j === 'A' ? 1.5 : 1);
      const sc = sceneAt(tl, JUMP_T[j] / tl.duration);
      return { layers: [{ scene: sc, cx: 22 }] as MiniLayer[], kind: 'jump' as const };
    }
    if (el.spin && el.spin.position !== 'Co') {
      const p = el.spin.position;
      const sc = sceneAt(spinTimeline(p, false, false), SPIN_T[p]);
      return { layers: [{ scene: sc }] as MiniLayer[], kind: 'spin' as const };
    }
    if (el.spin) {
      // Combination: a camel fading into a sit spin.
      const camel = sceneAt(spinTimeline('C', false, false), SPIN_T.C);
      const sit = sceneAt(spinTimeline('S', false, false), SPIN_T.S);
      return { layers: [{ scene: camel, cx: 22, opacity: 0.3 }, { scene: sit, cx: 44 }] as MiniLayer[], kind: 'spin' as const };
    }
    if (el.move) {
      const sc = sceneAt(moveTimeline(el.move.kind), MOVE_T[el.move.kind]);
      return { layers: [{ scene: sc }] as MiniLayer[], kind: el.move.feet === 'air' ? ('air' as const) : ('move' as const) };
    }
    return null;
  }, [el]);

  if (!icon) return <Trace d={el.trace} />;
  if (icon.kind === 'jump')
    return (
      <MiniFigure
        layers={icon.layers}
        back={
          <>
            {/* Flight path and rotation, leaving from the take-off foot. */}
            <path d={`M26 ${G - 2} C 36 ${G - 40}, 50 ${G - 40}, 58 ${G - 2}`} fill="none" stroke="var(--cat, var(--ice))" strokeWidth="1.6" strokeDasharray="0.5 4" strokeLinecap="round" opacity="0.8" />
            <ellipse cx="45" cy={G - 33} rx="5" ry="2" fill="none" stroke="var(--cat, var(--ice))" strokeWidth="1.3" opacity="0.7" />
          </>
        }
      />
    );
  if (icon.kind === 'move') return <MiniFigure layers={icon.layers} />;
  if (icon.kind === 'air')
    return (
      <MiniFigure
        layers={icon.layers}
        back={<path d={`M8 ${G - 1} C 18 ${G - 46}, 46 ${G - 46}, 56 ${G - 1}`} fill="none" stroke="var(--cat, var(--ice))" strokeWidth="1.4" strokeDasharray="0.5 4" strokeLinecap="round" opacity="0.7" />}
      />
    );
  const cx = icon.layers[icon.layers.length - 1].cx ?? MINI_W / 2;
  return (
    <MiniFigure
      layers={icon.layers}
      back={<ellipse cx={cx} cy={G + 1} rx="9" ry="2.2" fill="none" stroke="var(--cat, var(--ice))" strokeWidth="1.4" strokeDasharray="3 2.5" opacity="0.8" />}
    />
  );
}
