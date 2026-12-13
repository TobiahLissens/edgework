import type { Category, Level, Segment } from './program';
import type { Sheet, SheetSkater } from './protocol';

/**
 * The Grand Prix library: programs read from the ISU's published "Judges details
 * per skater" PDFs by scripts/library.ts, stored as one JSON file per season in
 * public/library/, and loaded by the app when the library page opens.
 */

export const LIBRARY_DIR = 'library';

/** One PDF: a category and segment of an event. */
export interface LibSheet {
  url: string;
  title: string;
  category?: Category;
  segment?: Segment;
  level: Level;
}

export interface LibEvent {
  /** The event's folder on the results site, e.g. gpusa2025. */
  id: string;
  season: string;
  name: string;
  /** The event's results page. */
  url: string;
  /** When the event was last read, as an ISO date. */
  updated: string;
  sheets: LibSheet[];
}

/** One element: code with calls, Info marks, base value, second-half mark, GOE, judges (space-separated), panel score. */
export type LibEl = [string, string, number, 0 | 1, number, string, number];

export interface LibProgram {
  /** Event id and the index of the sheet in that event. */
  ev: string;
  sh: number;
  rank: number;
  name: string;
  nat: string;
  tot: number;
  tes: number;
  pcs: number;
  ded: number;
  /** Page of the PDF the skater starts on. */
  page?: number;
  els: LibEl[];
}

export interface LibSeason { season: string; events: LibEvent[]; programs: LibProgram[] }

export interface LibIndex {
  updated: string;
  seasons: { season: string; events: number; programs: number }[];
}

/** "season2526" in a results address -> "2025-26". */
export function seasonOf(url: string): string | undefined {
  const m = /season(\d\d)(\d\d)/.exec(url);
  return m ? `20${m[1]}-${m[2]}` : undefined;
}

/** "Ilia MALININ" -> "Ilia Malinin": protocols print surnames in capitals. */
export const properName = (n: string) => n.replace(/\p{Lu}{2,}/gu, (w) => w[0] + w.slice(1).toLowerCase());

/** Grand Prix event names by folder prefix, for when the results page does not give one. */
const EVENT_NAMES: Record<string, string> = {
  gpusa: 'Skate America',
  gpcan: 'Skate Canada',
  gpchn: 'Cup of China',
  gpfra: 'Grand Prix de France',
  gpfin: 'Finlandia Trophy',
  gpjpn: 'NHK Trophy',
  gprus: 'Rostelecom Cup',
  gpita: 'Grand Prix of Italy',
  gpgbr: 'MK John Wilson Trophy',
  gpesp: 'Grand Prix of Espoo',
  gpf: 'Grand Prix Final'
};

export function fallbackName(id: string): string {
  const m = /^([a-z]+?)(\d{4})$/.exec(id);
  if (!m) return id;
  const name = EVENT_NAMES[m[1]] ?? m[1].toUpperCase();
  // The Final's folder carries both years of the season (gpf2526); the others carry the calendar year.
  return m[1] === 'gpf' ? `${name} 20${m[2].slice(0, 2)}` : `${name} ${m[2]}`;
}

const el = (e: SheetSkater['elements'][number]): LibEl => [e.code, e.info.join(' '), e.bv, e.bonus ? 1 : 0, e.goe, e.judges.join(' '), e.panel];

export function toLibPrograms(sheet: Sheet, ev: string, sh: number): LibProgram[] {
  return sheet.skaters.map((s) => ({
    ev, sh, rank: s.rank, name: s.name, nat: s.nation, tot: s.total, tes: s.tes, pcs: s.pcs, ded: s.deductions,
    ...(s.page ? { page: s.page } : {}),
    els: s.elements.map(el)
  }));
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Problems with a program as read: element scores that do not add up to the
 * printed element score, or parts that do not add up to the total.
 */
export function checkProgram(p: LibProgram): string[] {
  const out: string[] = [];
  const sum = r2(p.els.reduce((a, e) => a + e[6], 0));
  if (Math.abs(sum - p.tes) > 0.06) out.push(`elements add up to ${sum}, sheet says ${p.tes}`);
  const total = r2(p.tes + p.pcs + p.ded);
  if (Math.abs(total - p.tot) > 0.06) out.push(`parts add up to ${total}, sheet says ${p.tot}`);
  if (!p.els.length) out.push('no elements');
  return out;
}

/** Put an event (with its programs) into a season, replacing what was there for it. */
export function mergeEvent(season: LibSeason, ev: LibEvent, programs: LibProgram[]): LibSeason {
  return {
    season: season.season,
    events: [...season.events.filter((e) => e.id !== ev.id), ev].sort((a, b) => a.id.localeCompare(b.id)),
    programs: [...season.programs.filter((p) => p.ev !== ev.id), ...programs]
  };
}

export function buildIndex(seasons: LibSeason[], updated: string): LibIndex {
  return {
    updated,
    seasons: seasons
      .filter((s) => s.events.length)
      .sort((a, b) => b.season.localeCompare(a.season))
      .map((s) => ({ season: s.season, events: s.events.length, programs: s.programs.length }))
  };
}

/** A season file with one program per line, so updates make readable diffs. */
export function seasonJson(s: LibSeason): string {
  const lines = (xs: unknown[]) => xs.map((x) => '  ' + JSON.stringify(x)).join(',\n');
  return `{"season":${JSON.stringify(s.season)},\n"events":[\n${lines(s.events)}\n],\n"programs":[\n${lines(s.programs)}\n]}\n`;
}

/** The official PDF, opened at the skater's page. */
export function pdfLink(sheet: LibSheet, p: LibProgram): string {
  return sheet.url + (p.page ? `#page=${p.page}` : '');
}

/** A program as the score-sheet importer reads it, so "Plan from this" reuses it. */
export function toSheet(p: LibProgram, sheet: LibSheet): Sheet {
  return {
    title: sheet.title,
    segment: sheet.segment,
    category: sheet.category,
    level: sheet.level,
    skaters: [{
      rank: p.rank, name: p.name, nation: p.nat, total: p.tot, tes: p.tes, pcs: p.pcs, deductions: p.ded, page: p.page,
      elements: p.els.map(([code, info, bv, x, goe, judges, panel], i) => ({
        no: i + 1, code, info: info ? info.split(' ') : [], bv, bonus: x === 1, goe, judges: judges ? judges.split(' ').map(Number) : [], panel
      }))
    }]
  };
}

export interface LibFilters { event?: string; category?: Category; segment?: Segment; level?: Level }

/** Letters only, without accents, for matching names typed in any way. */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** A jump or element code without the panel's calls: 4Lzq -> 4lz. */
const bare = (c: string) => c.toLowerCase().replace(/(e|!)?(q|<<|<)?\*?$/, '');

/** Whether an element matches a code search such as "4lz" or "ccosp4". */
export function elementMatches(code: string, q: string): boolean {
  const qq = q.toLowerCase();
  return code.toLowerCase() === qq || code.split('+').some((c) => bare(c) === qq || c.toLowerCase() === qq);
}

/** Programs matching a search (skater name, nation, or element code) and the filters. */
export function searchPrograms(season: LibSeason, q: string, f: LibFilters = {}): LibProgram[] {
  const sheets = new Map(season.events.map((e) => [e.id, e.sheets]));
  const words = fold(q).trim().split(/\s+/).filter(Boolean);
  return season.programs.filter((p) => {
    const sh = sheets.get(p.ev)?.[p.sh];
    if (f.event && p.ev !== f.event) return false;
    if (f.category && sh?.category !== f.category) return false;
    if (f.segment && sh?.segment !== f.segment) return false;
    if (f.level && sh?.level !== f.level) return false;
    return words.every((w) => fold(p.name).includes(w) || p.nat.toLowerCase() === w || p.els.some((e) => elementMatches(e[0], w)));
  });
}
