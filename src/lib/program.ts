import { baseValue, canonical, goePoints, round2 } from './sov';

export interface ProgramItem { code: string; grade: number }
export type Segment = 'sp' | 'fs';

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
    if (bvs.some((b) => b === undefined) || parts.length > 3) return unknown(code, parts);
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

export interface Check { key: string; ok: boolean | null; vars?: Record<string, number> }

/** A simplified check against senior singles requirements. `ok: null` means informational. */
export function checks(items: Scored[], segment: Segment): Check[] {
  const jumps = items.filter((i) => i.kind === 'jump');
  const hasAxel = jumps.some((j) => j.parts.some((p) => /A/.test(p) && p !== 'Eu'));
  const combos = jumps.filter((j) => j.parts.length > 1).length;
  const spins = items.filter((i) => i.kind === 'spin').length;
  const steps = items.filter((i) => i.kind === 'stsq').length;
  const choreo = items.filter((i) => i.kind === 'chsq').length;
  const maxJumps = segment === 'sp' ? 3 : 7;
  const out: Check[] = [
    { key: 'calc.rule.axel', ok: hasAxel },
    { key: 'calc.rule.combo', ok: combos >= 1 && (segment === 'fs' || combos === 1) },
    { key: 'calc.rule.jumps', ok: jumps.length <= maxJumps && jumps.length > 0, vars: { n: jumps.length, max: maxJumps } },
    { key: 'calc.rule.spins', ok: spins === 3 },
    { key: 'calc.rule.steps', ok: steps === 1 }
  ];
  if (segment === 'fs') out.push({ key: 'calc.rule.choreo', ok: choreo === 1 });
  out.push({ key: 'calc.rule.bonus', ok: null });
  return out;
}

export const EXAMPLES: Record<Segment, ProgramItem[]> = {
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
