import { baseValue, canonical, goePoints, round2 } from './sov';

export interface ProgramItem { code: string; grade: number }
/** Short program, free skate, or a show (exhibition/gala) program with no rules. */
export type Segment = 'sp' | 'fs' | 'show';
export type Level = 'senior' | 'junior';
export type Category = 'women' | 'men';
export interface RuleOpts { level: Level; category: Category }
export const DEFAULT_OPTS: RuleOpts = { level: 'senior', category: 'women' };

export interface Scored {
  code: string;
  parts: string[];
  bv: number;
  goe: number;
  points: number;
  kind: 'jump' | 'spin' | 'stsq' | 'chsq' | 'chsp' | 'unknown';
}

const JUMP = /^[1-5](T|S|Lo|F|Lz|A)(e|!)?(q|<<|<)?$|^Eu$/;

/** Normalise what someone typed against the official codes, ignoring case and spaces. "3lz+3t" -> "3Lz+3T". */
export function normalise(raw: string): string {
  return raw
    .replace(/\s+/g, '')
    .split('+')
    .map((p) => canonical(p) ?? p)
    .join('+');
}

export function score(item: ProgramItem): Scored {
  const code = normalise(item.code);
  const parts = code.split('+');
  const allJumps = parts.every((p) => JUMP.test(p));
  if (allJumps) {
    const bvs = parts.map((p) => baseValue(p));
    // Up to four jumps: a jump sequence such as 3A+Eu+3S+2A.
    if (bvs.some((b) => b === undefined) || parts.length > 4) return unknown(code, parts);
    // GOE follows the jump with the highest (reduced) base value.
    let hardest = parts[0];
    for (const p of parts) if ((baseValue(p) ?? 0) > (baseValue(hardest) ?? 0)) hardest = p;
    const bv = round2(bvs.reduce((a, b) => a! + b!, 0)!);
    const goe = goePoints(hardest, item.grade) ?? 0;
    return { code, parts, bv, goe, points: round2(bv + goe), kind: 'jump' };
  }
  if (parts.length !== 1) return unknown(code, parts);
  const bv = baseValue(code);
  if (bv === undefined) return unknown(code, parts);
  const goe = goePoints(code, item.grade) ?? 0;
  const kind = code.startsWith('StSq') ? 'stsq' : code.startsWith('ChSq') ? 'chsq' : code.startsWith('ChSp') ? 'chsp' : /Sp[B1-4]V?$/.test(code) ? 'spin' : 'unknown';
  if (kind === 'unknown') return unknown(code, parts);
  return { code, parts, bv, goe, points: round2(bv + goe), kind };
}

function unknown(code: string, parts: string[]): Scored {
  return { code, parts, bv: 0, goe: 0, points: 0, kind: 'unknown' };
}

export function isValid(code: string): boolean {
  return score({ code, grade: 0 }).kind !== 'unknown';
}

/** One jump of an element: revolutions and type. "3Lz<" -> { revs: 3, type: 'Lz' }. */
export function jumpInfo(part: string): { revs: number; type: string } | null {
  if (part === 'Eu') return { revs: 1, type: 'Eu' };
  const m = /^([1-5])(T|S|Lo|F|Lz|A)/.exec(part);
  return m ? { revs: Number(m[1]), type: m[2] } : null;
}

/** What a spin code says: flying entry, change of foot, and position (Co = combination). */
export function spinInfo(code: string): { flying: boolean; change: boolean; pos: 'U' | 'S' | 'C' | 'L' | 'Co' } | null {
  const m = /^(F?)(C?)(Co|U|S|C|L)Sp/.exec(code);
  return m ? { flying: m[1] === 'F', change: m[2] === 'C', pos: m[3] as 'Co' } : null;
}

/**
 * Index of each jump element that earns the 10% bonus: the last one in a short program, the last three
 * in a free skate, and only those done in the second half. `times` (start of each element) and `half`
 * (the halfway point) are optional; without them the order alone decides.
 */
export function bonusIndices(items: Scored[], segment: Segment, times?: number[], half?: number): Set<number> {
  const n = segment === 'sp' ? 1 : segment === 'fs' ? 3 : 0;
  const jumps = items.map((s, i) => (s.kind === 'jump' ? i : -1)).filter((i) => i >= 0);
  const last = n ? jumps.slice(-n) : [];
  return new Set(times && half !== undefined ? last.filter((i) => (times[i] ?? 0) >= half) : last);
}

/** Halfway point of a program, in seconds: half its required length. */
export function halfway(segment: Segment, opts: RuleOpts = DEFAULT_OPTS): number | undefined {
  const r = lengthRule(segment, opts);
  return r ? r.nominal / 2 : undefined;
}

export interface Totals { bv: number; goe: number; tes: number; bonus: Set<number>; points: number[] }

/** Technical score of a program, with the jump bonus applied to base values. */
export function totals(items: Scored[], segment: Segment, times?: number[], half?: number): Totals {
  const bonus = bonusIndices(items, segment, times, half);
  const points = items.map((s, i) => round2((bonus.has(i) ? s.bv * 1.1 : s.bv) + s.goe));
  const bv = round2(items.reduce((a, s, i) => a + (bonus.has(i) ? s.bv * 1.1 : s.bv), 0));
  const goe = round2(items.reduce((a, s) => a + s.goe, 0));
  return { bv, goe, tes: round2(bv + goe), bonus, points };
}

/** Program length in seconds and the allowed tolerance. */
export function lengthRule(segment: Segment, opts: RuleOpts = DEFAULT_OPTS): { nominal: number; tol: number } | null {
  if (segment === 'sp') return { nominal: 160, tol: 10 };
  if (segment === 'fs') return { nominal: opts.level === 'junior' ? 210 : 240, tol: 10 };
  return null;
}

export interface Check { key: string; ok: boolean | null; vars?: Record<string, string | number> }

const SP_SPIN_NEEDS = ['flying', 'third', 'combo'] as const;
const FS_SPIN_NEEDS = ['combo', 'flying', 'single'] as const;

/** Match spins to requirements, each spin used once, meeting as many requirements as possible (three spins at most). */
function matchSpins(spins: string[], fits: (code: string, need: string) => boolean, needs: readonly string[]): Record<string, boolean> {
  let best: string[] = [];
  const go = (k: number, used: number[], got: string[]) => {
    if (k === needs.length) {
      if (got.length > best.length) best = got;
      return;
    }
    go(k + 1, used, got);
    spins.forEach((c, i) => {
      if (!used.includes(i) && fits(c, needs[k])) go(k + 1, [...used, i], [...got, needs[k]]);
    });
  };
  go(0, [], []);
  return Object.fromEntries(needs.map((n) => [n, best.includes(n)]));
}

/**
 * A simplified check against the singles requirements for the chosen level and category.
 * `ok: null` means informational. `lengthSec`, when known, is checked against the allowed time.
 */
export function checks(items: Scored[], segment: Segment, opts: RuleOpts = DEFAULT_OPTS, lengthSec?: number): Check[] {
  if (segment === 'show') return [];
  const jumps = items.filter((i) => i.kind === 'jump');
  const spins = items.filter((i) => i.kind === 'spin').map((s) => s.code);
  const steps = items.filter((i) => i.kind === 'stsq').length;
  const choreo = items.filter((i) => i.kind === 'chsq').length;
  const combos = jumps.filter((j) => j.parts.length > 1);
  const out: Check[] = [];

  if (segment === 'sp') {
    const solos = jumps.filter((j) => j.parts.length === 1);
    const axel = solos.find((j) => jumpInfo(j.parts[0])?.type === 'A' && (jumpInfo(j.parts[0])?.revs ?? 0) >= 2);
    const solo = solos.find((j) => j !== axel && (jumpInfo(j.parts[0])?.revs ?? 0) >= 3);
    const combo = combos.length === 1 && combos[0].parts.length === 2 ? combos[0] : undefined;
    const comboOk = !!combo && (() => {
      const r = combo.parts.map((p) => jumpInfo(p)?.revs ?? 0);
      return Math.max(...r) >= 3 && Math.min(...r) >= 2;
    })();
    out.push({ key: 'calc.rule.spAxel', ok: !!axel });
    out.push({ key: 'calc.rule.spSolo', ok: !!solo });
    out.push({ key: 'calc.rule.spCombo', ok: comboOk });
    out.push({ key: 'calc.rule.jumps', ok: jumps.length === 3, vars: { n: jumps.length, max: 3 } });
    const key = (p: string) => { const j = jumpInfo(p); return j ? j.revs + j.type : p; };
    const comboJumps = new Set((combo?.parts ?? []).map(key));
    const repeat = (solo && comboJumps.has(key(solo.parts[0]))) || (axel && comboJumps.has(key(axel.parts[0])));
    out.push({ key: 'calc.rule.noRepeat', ok: !repeat });
    const fits = (c: string, need: string) => {
      const s = spinInfo(c);
      if (!s) return false;
      if (need === 'flying') return s.flying && s.pos !== 'Co';
      if (need === 'combo') return s.pos === 'Co' && s.change;
      return opts.category === 'women' ? s.pos === 'L' && !s.flying : (s.pos === 'S' || s.pos === 'C') && !s.flying;
    };
    const m = matchSpins(spins, fits, SP_SPIN_NEEDS);
    out.push({ key: 'calc.rule.spinFlying', ok: m.flying });
    out.push({ key: opts.category === 'women' ? 'calc.rule.spinLayback' : 'calc.rule.spinSitCamel', ok: m.third });
    out.push({ key: 'calc.rule.spinCombo', ok: m.combo });
    out.push({ key: 'calc.rule.spinCount', ok: spins.length === 3, vars: { n: spins.length } });
    out.push({ key: 'calc.rule.steps', ok: steps === 1 });
  } else {
    const hasAxel = jumps.some((j) => j.parts.some((p) => jumpInfo(p)?.type === 'A'));
    out.push({ key: 'calc.rule.axel', ok: hasAxel });
    out.push({ key: 'calc.rule.jumps', ok: jumps.length > 0 && jumps.length <= 7, vars: { n: jumps.length, max: 7 } });
    out.push({ key: 'calc.rule.combos', ok: combos.length <= 3, vars: { n: combos.length } });
    // Zayak rule: only two different triples or quads may be done twice, and each of those at least once in a combination or sequence.
    const seen = new Map<string, { n: number; inCombo: boolean }>();
    for (const j of jumps) for (const p of j.parts) {
      const info = jumpInfo(p);
      if (!info || info.revs < 3) continue;
      const k = info.revs + info.type;
      const e = seen.get(k) ?? { n: 0, inCombo: false };
      e.n++;
      e.inCombo ||= j.parts.length > 1;
      seen.set(k, e);
    }
    const repeated = [...seen.entries()].filter(([, e]) => e.n > 1);
    const zayakOk = repeated.length <= 2 && repeated.every(([, e]) => e.n <= 2 && e.inCombo);
    out.push({ key: 'calc.rule.zayak', ok: zayakOk, vars: { jumps: repeated.map(([k]) => k).join(', ') || '–' } });
    const fits = (c: string, need: string) => {
      const s = spinInfo(c);
      if (!s) return false;
      if (need === 'combo') return s.pos === 'Co';
      if (need === 'flying') return s.flying;
      return s.pos !== 'Co';
    };
    const m = matchSpins(spins, fits, FS_SPIN_NEEDS);
    out.push({ key: 'calc.rule.spinCombo2', ok: m.combo });
    out.push({ key: 'calc.rule.spinFlying2', ok: m.flying });
    out.push({ key: 'calc.rule.spinSingle', ok: m.single });
    out.push({ key: 'calc.rule.spinCount', ok: spins.length === 3, vars: { n: spins.length } });
    out.push({ key: 'calc.rule.steps', ok: steps === 1 });
    out.push({ key: 'calc.rule.choreo', ok: choreo === 1 });
  }
  const len = lengthRule(segment, opts)!;
  if (lengthSec !== undefined && lengthSec > 0) {
    out.push({ key: 'calc.rule.length', ok: Math.abs(lengthSec - len.nominal) <= len.tol, vars: { len: clock(lengthSec), want: clock(len.nominal) } });
  }
  out.push({ key: segment === 'sp' ? 'calc.rule.bonusSp' : 'calc.rule.bonusFs', ok: null, vars: { half: clock(len.nominal / 2) } });
  if (opts.level === 'junior') out.push({ key: 'calc.rule.junior', ok: null });
  return out;
}

/** 160 -> "2:40". */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export const EXAMPLES: Record<'sp' | 'fs', ProgramItem[]> = {
  sp: [
    { code: '3Lz+3T', grade: 2 },
    { code: '2A', grade: 1 },
    { code: '3F', grade: 1 },
    { code: 'FCSp4', grade: 2 },
    { code: 'StSq4', grade: 1 },
    { code: 'LSp4', grade: 3 },
    { code: 'CCoSp4', grade: 2 }
  ],
  fs: [
    { code: '3Lz+3T', grade: 1 },
    { code: '3F', grade: 1 },
    { code: '2A+3T', grade: 1 },
    { code: '3Lo', grade: 0 },
    { code: '3S', grade: 1 },
    { code: '3F+2T+2Lo', grade: 0 },
    { code: '2A', grade: 2 },
    { code: 'FCSp4', grade: 1 },
    { code: 'StSq3', grade: 1 },
    { code: 'ChSq1', grade: 2 },
    { code: 'FCCoSp4', grade: 2 },
    { code: 'CCoSp4', grade: 2 }
  ]
};
