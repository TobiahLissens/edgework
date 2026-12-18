import { useEffect, useState } from 'react';
import type { LibEvent, LibProgram, LibSeason, LibSheet } from '../../lib/library';
import { isPlayable, isTimed, programKey, streamsFor, videoFor, type JudgeVideo, type Persona, type StreamVideo, type VideoDb } from '../../lib/judge';
import { loadLib, seasonOfEvent, type Load } from '../../lib/libraryLoad';

/** A program with an official replay: playable once `video` has the skate and every element timed. */
export interface Judgeable {
  key: string;
  p: LibProgram;
  event: LibEvent;
  sheet: LibSheet;
  video?: JudgeVideo;
  streams: StreamVideo[];
  season: string;
}
export type Playable = Judgeable & { video: JudgeVideo };
export const playable = (j: Judgeable): j is Playable => isPlayable(j.video) && isTimed(j.video, j.p.els.length);

/** Every program that videos.json has a replay for, timed or not. */
export function useJudgeables(retry = 0): Load<Judgeable[]> {
  const [state, setState] = useState<Load<Judgeable[]>>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    setState({ kind: 'loading' });
    (async () => {
      const db = await loadLib<VideoDb>('videos.json');
      const keys = [...Object.keys(db.videos), ...Object.keys(db.streams ?? {})];
      const seasons = [...new Set(keys.map((k) => seasonOfEvent(k.split('.')[0])).filter((s): s is string => !!s))];
      const loaded = await Promise.all(seasons.map((s) => loadLib<LibSeason>(`${s}.json`).catch(() => null)));
      const out: Judgeable[] = [];
      for (const s of loaded) {
        if (!s) continue;
        const events = new Map(s.events.map((e) => [e.id, e]));
        for (const p of s.programs) {
          const video = videoFor(db, p);
          const streams = streamsFor(db, p);
          const event = events.get(p.ev);
          const sheet = event?.sheets[p.sh];
          if ((video || streams.length) && event && sheet && p.els.length) out.push({ key: programKey(p), p, event, sheet, video, streams, season: s.season });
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

/** A player's note that an element's timing looked wrong, kept on this device until they send it. */
export type ReportKind = 'early' | 'late' | 'other';
export interface TimingReport { key: string; id: string; el: number; code: string; kind: ReportKind; at: number; pause?: number; on: string }
const REPORTS = 'edgework.judge.reports';

export function loadReports(): TimingReport[] {
  try { return JSON.parse(localStorage.getItem(REPORTS) ?? '[]'); } catch { return []; }
}

/** One report per element: a newer one replaces it. */
export function addReport(r: TimingReport) {
  const all = loadReports().filter((x) => !(x.key === r.key && x.el === r.el));
  try { localStorage.setItem(REPORTS, JSON.stringify([...all, r])); } catch { /* ignore */ }
}

export const clearReports = () => { try { localStorage.removeItem(REPORTS); } catch { /* ignore */ } };

/** Plain lines to paste in a message: program, element, what was wrong, and a link to that moment. */
export const reportText = (rs: TimingReport[]) => rs.map((r) =>
  `${r.key} #${r.el + 1} ${r.code}: ${r.kind} at ${clock(r.at)}${r.pause !== undefined ? ` (pause ${clock(r.pause)})` : ''} https://www.youtube.com/watch?v=${r.id}&t=${Math.max(0, Math.floor(r.at) - 5)}s`).join('\n');

/** 83 -> "1:23", 6336 -> "1:45:36". */
export const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
