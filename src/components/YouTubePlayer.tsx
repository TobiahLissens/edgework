import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

/** The parts of YouTube's IFrame Player API the game uses. */
interface YTPlayer {
  getCurrentTime(): number;
  getPlayerState(): number;
  getDuration(): number;
  seekTo(s: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  setPlaybackRate(r: number): void;
  mute(): void;
  unMute(): void;
  destroy(): void;
}
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: object) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<void> | null = null;
/** Load YouTube's player script once, only when a player is first shown. */
function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (!api) {
    api = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = () => { api = null; reject(new Error('YouTube player did not load')); };
      document.head.appendChild(s);
    });
  }
  return api;
}

export interface PlayerHandle {
  time(): number;
  playing(): boolean;
  seek(s: number): void;
  play(): void;
  pause(): void;
  rate(r: number): void;
  /** Has the video played to its end? */
  ended(): boolean;
  duration(): number;
  mute(on: boolean): void;
}

interface Props {
  id: string;
  title: string;
  start?: number;
  /** Called about four times a second with the playback time. */
  onTime?: (t: number, playing: boolean) => void;
  onError?: () => void;
}

/**
 * A YouTube player the page can read and steer. It opens paused on the frame at `start`:
 * YouTube only shows a frame once it has played, so it starts muted, stops at once and goes back.
 */
export const YouTubePlayer = forwardRef<PlayerHandle, Props>(function YouTubePlayer({ id, title, start, onTime, onError }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  const cb = useRef({ onTime, onError });
  cb.current = { onTime, onError };

  useImperativeHandle(ref, () => ({
    time: () => (ready.current ? player.current?.getCurrentTime() ?? 0 : 0),
    playing: () => ready.current && player.current?.getPlayerState() === 1,
    seek: (s) => ready.current && player.current?.seekTo(s, true),
    play: () => ready.current && player.current?.playVideo(),
    pause: () => ready.current && player.current?.pauseVideo(),
    rate: (r) => ready.current && player.current?.setPlaybackRate(r),
    ended: () => ready.current && player.current?.getPlayerState() === 0,
    duration: () => (ready.current ? player.current?.getDuration() ?? 0 : 0),
    mute: (on) => ready.current && (on ? player.current?.mute() : player.current?.unMute())
  }), []);

  useEffect(() => {
    let live = true, timer = 0, cueing = true;
    const el = document.createElement('div');
    host.current?.appendChild(el);
    loadApi().then(() => {
      if (!live || !window.YT) return;
      player.current = new window.YT.Player(el, {
        videoId: id,
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1, start: Math.floor(start ?? 0), autoplay: 1, mute: 1 },
        events: {
          onStateChange: (e: { data: number }) => {
            // The first play is only to show the starting frame.
            if (cueing && e.data === 1) {
              cueing = false;
              const p = player.current!;
              p.pauseVideo();
              p.seekTo(start ?? 0, true);
              p.unMute();
            }
          },
          onReady: () => {
            ready.current = true;
            // If the browser blocks even muted autoplay, the first tap on play just plays.
            window.setTimeout(() => {
              if (cueing && live) { cueing = false; player.current?.unMute(); }
            }, 4000);
            const iframe = host.current?.querySelector('iframe');
            iframe?.setAttribute('title', title);
            iframe?.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            timer = window.setInterval(() => {
              const p = player.current;
              if (p && ready.current && !cueing) cb.current.onTime?.(p.getCurrentTime(), p.getPlayerState() === 1);
            }, 250);
          },
          onError: () => cb.current.onError?.()
        }
      });
    }, () => live && cb.current.onError?.());
    return () => {
      live = false;
      ready.current = false;
      clearInterval(timer);
      player.current?.destroy();
      player.current = null;
      el.remove();
    };
    // A new video means a new player; the title and start are read once.
  }, [id]);

  return <div className="frame jg-frame" ref={host} />;
});
