import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';

function usePrefersReducedMotion() {
  const [reduce] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  return reduce;
}

export interface Clock {
  time: number;
  playing: boolean;
  slow: boolean;
  setPlaying: (v: boolean) => void;
  setSlow: (v: boolean) => void;
  scrub: (t: number) => void;
}

/**
 * A looping 0..1 clock. `seconds` is one pass at normal speed; slow motion
 * plays it `slowFactor` times slower. Restarts when `resetKey` changes.
 */
export function useAnimClock(seconds: number, resetKey: string, slowFactor = 2.75, restAtEnd = 1): Clock {
  const reduce = usePrefersReducedMotion();
  const [time, setTime] = useState(reduce ? restAtEnd : 0);
  const [playing, setPlaying] = useState(!reduce);
  const [slow, setSlow] = useState(false);
  const state = useRef({ hold: 0, slow, playing, seconds, slowFactor });
  state.current.slow = slow;
  state.current.playing = playing;
  state.current.seconds = seconds;
  state.current.slowFactor = slowFactor;

  useEffect(() => {
    setTime(reduce ? restAtEnd : 0);
    state.current.hold = 0;
  }, [resetKey, reduce, restAtEnd]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const s = state.current;
      if (s.playing) {
        setTime((prev) => {
          let next = prev + dt / (s.seconds * (s.slow ? s.slowFactor : 1));
          if (next >= 1) {
            next = 1;
            s.hold += dt;
            if (s.hold > 1.2) {
              s.hold = 0;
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

  return {
    time,
    playing,
    slow,
    setPlaying,
    setSlow,
    scrub: (t) => {
      setPlaying(false);
      state.current.hold = 0;
      setTime(t);
    }
  };
}

export function AnimControls({ clock }: { clock: Clock }) {
  const { t } = useT();
  const { playing, slow } = clock;
  return (
    <div className="anim-controls">
      <button type="button" className="play-btn" onClick={() => clock.setPlaying(!playing)} aria-label={playing ? t('anim.pause') : t('anim.play')}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="var(--bg)" d={playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z'} />
        </svg>
      </button>
      <button type="button" className="chip" aria-pressed={slow} onClick={() => clock.setSlow(!slow)} style={slow ? { background: 'var(--rose)', borderColor: 'var(--rose)', color: 'var(--on-accent)' } : undefined}>
        {t('anim.slow')}
      </button>
      <input
        type="range" min={0} max={1000} step={1} value={Math.round(clock.time * 1000)}
        onChange={(e) => clock.scrub(Number(e.target.value) / 1000)}
        aria-label={t('anim.position')}
      />
    </div>
  );
}
