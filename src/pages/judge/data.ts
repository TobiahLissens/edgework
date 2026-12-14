import { useEffect, useState } from 'react';
import type { LibEvent, LibProgram, LibSeason, LibSheet } from '../../lib/library';
import { programKey, videoFor, type JudgeVideo, type Persona, type VideoDb } from '../../lib/judge';
import { loadLib, seasonOfEvent, type Load } from '../../lib/libraryLoad';

/** A program that has a checked video, with what the pages show about it. */
export interface Judgeable {
  key: string;
  p: LibProgram;
  event: LibEvent;
  sheet: LibSheet;
  video: JudgeVideo;
  season: string;
}

/** Every program in videos.json whose sheet is in the library and whose skater matches. */
export function useJudgeables(retry = 0): Load<Judgeable[]> {
  const [state, setState] = useState<Load<Judgeable[]>>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    setState({ kind: 'loading' });
    (async () => {
      const db = await loadLib<VideoDb>('videos.json');
      const seasons = [...new Set(Object.keys(db.videos).map((k) => seasonOfEvent(k.split('.')[0])).filter((s): s is string => !!s))];
      const loaded = await Promise.all(seasons.map((s) => loadLib<LibSeason>(`${s}.json`).catch(() => null)));
      const out: Judgeable[] = [];
      for (const s of loaded) {
        if (!s) continue;
        const events = new Map(s.events.map((e) => [e.id, e]));
        for (const p of s.programs) {
          const video = videoFor(db, p);
          const event = events.get(p.ev);
          const sheet = event?.sheets[p.sh];
          if (video && event && sheet && p.els.length) out.push({ key: programKey(p), p, event, sheet, video, season: s.season });
        }
      }
      return out;
    })().then((data) => live && setState({ kind: 'ok', data }), () => live && setState({ kind: 'error' }));
    return () => { live = false; };
  }, [retry]);
  return state;
}

/** The player's best result per program, kept on this device only. */
export interface JudgeBest { closeness: number; persona: Persona; at: string }
const KEY = 'edgework.judge.v1';

export function loadJudgeBest(): Record<string, JudgeBest> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}

export function saveJudgeResult(key: string, r: { closeness: number; persona: Persona }) {
  const all = loadJudgeBest();
  if (!all[key] || all[key].closeness <= r.closeness) all[key] = { closeness: r.closeness, persona: r.persona, at: new Date().toISOString() };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ }
}

export const clearJudgeBest = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };

/** 83 -> "1:23". */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
