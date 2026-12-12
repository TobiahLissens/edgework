import sovData from '../data/sov.json';

/** One row of the ISU Scale of Values: GOE -5..-1, base value, GOE +1..+5. */
export type SovRow = number[];

const values = sovData.values as Record<string, SovRow>;
export const SOV_SOURCE: string = sovData.source;
export const SOV_SEASON: string = sovData.season;

const lower = new Map(Object.keys(values).map((k) => [k.toLowerCase(), k]));

/** The official spelling of a code typed in any case, e.g. "fccosp4" -> "FCCoSp4". */
export function canonical(code: string): string | undefined {
  return lower.get(code.toLowerCase());
}

export function allCodes(): string[] {
  return Object.keys(values);
}

export function row(code: string): SovRow | undefined {
  return values[code];
}

export function baseValue(code: string): number | undefined {
  return values[code]?.[5];
}

/** Points the GOE adds or removes for a grade from -5 to +5, from the official table. */
export function goePoints(code: string, grade: number): number | undefined {
  const r = values[code];
  if (!r) return undefined;
  const g = Math.max(-5, Math.min(5, Math.round(grade)));
  return g === 0 ? 0 : r[5 + g];
}

export function total(code: string, grade: number): number | undefined {
  const bv = baseValue(code);
  const goe = goePoints(code, grade);
  return bv === undefined || goe === undefined ? undefined : round2(bv + goe);
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function fmt(n: number, signed = false): string {
  const s = n.toFixed(2);
  return signed && n > 0 ? '+' + s : n < 0 ? s.replace('-', '−') : s;
}

// ---------- Jumps ----------

export const JUMPS = ['T', 'S', 'Lo', 'F', 'Lz', 'A'] as const;
export type Jump = (typeof JUMPS)[number];
export type EdgeCall = '' | 'e' | '!';
export type RotationCall = '' | 'q' | '<' | '<<';

/**
 * ISU code for a jump with its calls, e.g. jumpCode(3,'Lz','e','<') -> "3Lze<".
 * The table lists edge calls before rotation calls.
 */
export function jumpCode(revs: number, jump: Jump, edge: EdgeCall = '', rot: RotationCall = ''): string {
  const e = jump === 'F' || jump === 'Lz' ? edge : '';
  return `${revs}${jump}${e}${rot}`;
}

// ---------- Spins and sequences ----------

export type Level = 'B' | '1' | '2' | '3' | '4';
export const LEVELS: Level[] = ['B', '1', '2', '3', '4'];

/** e.g. spinCode('C', {flying:true, changeFoot:true}, '4') -> "FCCSp4" */
export function spinCode(position: 'U' | 'S' | 'C' | 'L' | 'Co', opts: { flying?: boolean; changeFoot?: boolean }, level: Level): string {
  return `${opts.flying ? 'F' : ''}${opts.changeFoot ? 'C' : ''}${position}Sp${level}`;
}

/** True when the ISU table has this code (some combinations, like a flying change-foot layback, do not exist). */
export function exists(code: string): boolean {
  return code in values;
}
