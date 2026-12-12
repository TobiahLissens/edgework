import { ELEMENTS } from '../data/elements';
import { allCodes, baseValue, exists, jumpCode, spinCode, type Jump, type Level } from './sov';

export type GameId = 'jump' | 'code' | 'value';
export const GAMES: GameId[] = ['jump', 'code', 'value'];

export interface Question {
  /** What to show: clues for "jump", a code for "code", two codes for "value". */
  prompt: { clues?: { key: string; vars?: Record<string, string> }[]; code?: string; pair?: [string, string] };
  options: string[];
  answer: string;
  /** For the results screen: element id to study. */
  studyId?: string;
}

const rand = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const JUMP_ELS = ELEMENTS.filter((e) => e.jump && e.code !== 'Eu');

export function jumpQuestion(): Question {
  const el = rand(JUMP_ELS);
  const j = el.jump!;
  const clues: Question['prompt']['clues'] = [{ key: 'quiz.clue.edge', vars: { edge: j.takeoff } }];
  clues.push({ key: j.toe ? 'quiz.clue.toe' : 'quiz.clue.noToe' });
  if (j.jump === 'A') clues.push({ key: 'quiz.clue.forward' }, { key: 'quiz.clue.half' });
  else clues.push({ key: 'quiz.clue.entry', vars: { entryId: el.id } });
  const others = shuffle(JUMP_ELS.filter((e) => e.id !== el.id)).slice(0, 3);
  return { prompt: { clues }, options: shuffle([el, ...others].map((e) => e.id)), answer: el.id, studyId: el.id };
}

const JUMPS: Jump[] = ['T', 'S', 'Lo', 'F', 'Lz', 'A'];
const POSITIONS = ['U', 'S', 'C', 'L', 'Co'] as const;
const LEVELS: Level[] = ['B', '1', '2', '3', '4'];

function randomCode(): string {
  const r = Math.random();
  if (r < 0.55) {
    const jump = rand(JUMPS);
    const revs = 1 + Math.floor(Math.random() * 4);
    const edge = (jump === 'F' || jump === 'Lz') && Math.random() < 0.3 ? rand(['e', '!'] as const) : '';
    const rot = Math.random() < 0.35 ? rand(['q', '<', '<<'] as const) : '';
    const code = jumpCode(revs, jump, edge, rot);
    return exists(code) ? code : jumpCode(revs, jump);
  }
  if (r < 0.9) {
    const code = spinCode(rand([...POSITIONS]), { flying: Math.random() < 0.4, changeFoot: Math.random() < 0.5 }, rand(LEVELS));
    return exists(code) ? code : 'CCoSp4';
  }
  return 'StSq' + rand(LEVELS);
}

/** Codes that look alike, so the wrong answers are tempting. */
function lookalikes(code: string): string[] {
  const out = new Set<string>();
  const j = code.match(/^([1-5])(T|S|Lo|F|Lz|A)(e|!)?(q|<<|<)?$/);
  for (let tries = 0; out.size < 6 && tries < 40; tries++) {
    let c: string;
    if (j) {
      const pick = Math.random();
      const revs = pick < 0.33 ? Math.max(1, Math.min(4, Number(j[1]) + rand([-1, 1]))) : Number(j[1]);
      const jump = pick >= 0.33 && pick < 0.66 ? rand(JUMPS) : (j[2] as Jump);
      const rot = pick >= 0.66 ? rand(['', 'q', '<', '<<'] as const) : ((j[4] ?? '') as '' | 'q' | '<' | '<<');
      c = jumpCode(revs, jump, (j[3] ?? '') as '' | 'e' | '!', rot);
    } else c = randomCode();
    if (c !== code && exists(c)) out.add(c);
  }
  return [...out];
}

export function codeQuestion(): Question {
  const code = randomCode();
  const options = shuffle([code, ...shuffle(lookalikes(code)).slice(0, 3)]);
  return { prompt: { code }, options, answer: code };
}

/** Single skating codes with a value, for comparisons: jumps (with calls), spins, sequences. */
let valuePool: { code: string; bv: number }[] | null = null;
function pool() {
  if (!valuePool) {
    valuePool = allCodes()
      .filter((c) => /^[1-4](T|S|Lo|F|Lz|A)(e|!)?(q|<<|<)?$/.test(c) || /^F?C?(U|S|C|L|Co)Sp[B1-4]$/.test(c) || /^StSq[B1-4]$/.test(c) || c === 'ChSq1' || c === 'ChSp1')
      .map((code) => ({ code, bv: baseValue(code) ?? 0 }))
      .filter((x) => x.bv > 0);
  }
  return valuePool;
}

const family = (c: string) => (/Sp/.test(c) ? 'spin' : /Sq/.test(c) ? 'seq' : c.replace(/^\d/, '').replace(/[e!q<]+$/, ''));

/**
 * Two elements with close base values. The gap narrows as the round goes on:
 * about 25% apart for the first question, about 5% by the last. Pairs of the same
 * kind of element are avoided so the answer isn't just "more rotations".
 */
export function valueQuestion(index = 0, total = 10): Question {
  const all = pool();
  const tolerance = 0.25 - 0.2 * (total > 1 ? index / (total - 1) : 0);
  for (let tries = 0; tries < 60; tries++) {
    const a = rand(all);
    const close = all.filter((b) => b.code !== a.code && family(b.code) !== family(a.code) && Math.abs(b.bv - a.bv) <= Math.max(0.1, a.bv * tolerance));
    // Sometimes offer an exact tie, so "worth the same" is a real option.
    const ties = close.filter((b) => b.bv === a.bv);
    const pickFrom = ties.length && Math.random() < 0.15 ? ties : close.filter((b) => b.bv !== a.bv);
    if (!pickFrom.length) continue;
    const b = rand(pickFrom);
    const pair: [string, string] = Math.random() < 0.5 ? [a.code, b.code] : [b.code, a.code];
    const answer = a.bv === b.bv ? '=' : a.bv > b.bv ? a.code : b.code;
    return { prompt: { pair }, options: [...pair, '='], answer };
  }
  return { prompt: { pair: ['3Lz', '3F'] }, options: ['3Lz', '3F', '='], answer: '3Lz' };
}

export function makeRound(game: GameId, n = 10): Question[] {
  const gen = game === 'jump' ? jumpQuestion : game === 'code' ? codeQuestion : () => valueQuestion(qs.length, n);
  const qs: Question[] = [];
  let guard = 0;
  while (qs.length < n && guard++ < 200) {
    const q = gen();
    // Avoid the same question twice in a row.
    if (qs.length && JSON.stringify(qs[qs.length - 1].prompt) === JSON.stringify(q.prompt)) continue;
    qs.push(q);
  }
  return qs;
}

// ---------- Best scores, on this device ----------
const KEY = 'edgework.games.v1';
export interface GameStats { best: number; bestStreak: number; plays: number }

export function loadStats(): Partial<Record<GameId, GameStats>> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}

export function saveResult(game: GameId, score: number, streak: number): { newBest: boolean } {
  const all = loadStats();
  const prev = all[game];
  const newBest = !prev || score > prev.best;
  all[game] = { best: Math.max(prev?.best ?? 0, score), bestStreak: Math.max(prev?.bestStreak ?? 0, streak), plays: (prev?.plays ?? 0) + 1 };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ }
  return { newBest };
}

export function resetStats() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
