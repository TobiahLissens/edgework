import { useEffect, useRef, useState } from 'react';
import { getMusic, peaks as readPeaks } from '../../lib/music';
import { programLength, type Program } from '../../lib/planner';

export interface Player {
  time: number;
  playing: boolean;
  rate: number;
  length: number;
  /** True when the program's music file is on this device. */
  hasAudio: boolean;
  peaks: number[];
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (t: number) => void;
  setRate: (r: number) => void;
  /** Load the music again after it was added or replaced. */
  reload: () => void;
}

/**
 * Plays the program's music, or, without music, runs a clock for the program's length,
 * so the timeline and the run-through work either way.
 */
export function usePlayer(p: Program): Player {
  const length = programLength(p);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRateState] = useState(1);
  const [hasAudio, setHasAudio] = useState(false);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [version, setVersion] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const clock = useRef({ last: 0, time: 0 });

  useEffect(() => {
    let url = '';
    let cancelled = false;
    setHasAudio(false);
    setPeaks([]);
    getMusic(p.id).then((blob) => {
      if (cancelled || !blob) return;
      url = URL.createObjectURL(blob);
      const a = new Audio(url);
      a.preload = 'auto';
      a.onended = () => setPlaying(false);
      audio.current = a;
      setHasAudio(true);
      readPeaks(blob).then((pk) => { if (!cancelled) setPeaks(pk); });
    });
    return () => {
      cancelled = true;
      audio.current?.pause();
      audio.current = null;
      if (url) URL.revokeObjectURL(url);
    };
  }, [p.id, version]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    clock.current.last = performance.now();
    const tick = (now: number) => {
      const a = audio.current;
      if (a) {
        setTime(a.currentTime);
      } else {
        const c = clock.current;
        c.time = Math.min(length, c.time + ((now - c.last) / 1000) * rate);
        c.last = now;
        setTime(c.time);
        if (c.time >= length) setPlaying(false);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, rate, length]);

  const seek = (t: number) => {
    const v = Math.max(0, Math.min(length, t));
    clock.current.time = v;
    if (audio.current) audio.current.currentTime = v;
    setTime(v);
  };
  const play = () => {
    if (time >= length - 0.05) seek(0);
    if (audio.current) {
      audio.current.playbackRate = rate;
      audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else setPlaying(true);
  };
  const pause = () => {
    audio.current?.pause();
    setPlaying(false);
  };
  return {
    time,
    playing,
    rate,
    length,
    hasAudio,
    peaks,
    play,
    pause,
    toggle: () => (playing ? pause() : play()),
    seek,
    setRate: (r) => {
      setRateState(r);
      if (audio.current) audio.current.playbackRate = r;
    },
    reload: () => setVersion((v) => v + 1)
  };
}
