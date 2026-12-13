import { describe, expect, it } from 'vitest';
import { DEFAULT_SIMPLIFY, panelGrade, parseProtocol, planCode, planRows, type Line } from './protocol';
import { score } from './program';

// Lines as the PDF reader gives them for a Swiss Timing "Judges details per skater" sheet.
const L = (s: string): Line => s.split(' | ');
const SHEET: Line[] = [
  'JUDGES DETAILS PER SKATER',
  'MEN SHORT PROGRAM',
  'Total | Total | Total Program',
  'Rank | Name | Nation | Segment | Element | Component',
  '1 | Ilia MALININ | USA | 12 | 114.81 | 68.40 | 46.41 | 0.00',
  'Base | Scores of',
  '# | Executed Elements | GOE | J1 | J2 | J3 | J4 | J5 | J6 | J7 | J8 | J9 | Ref.',
  'Info | Value | Panel',
  '1 | 4F | 11.00 | 4.71 | 4 | 5 | 3 | 4 | 4 | 4 | 5 | 5 | 4 | 15.71',
  '2 | 3A | 8.00 | 3.09 | 4 | 5 | 4 | 3 | 4 | 3 | 4 | 4 | 4 | 11.09',
  '3 | CCSp4 | 3.80 | 0.76 | 3 | 3 | 2 | 0 | 2 | 2 | 2 | 2 | 1 | 4.56',
  '4 | 4Lz+3T | 17.27 | x | 3.61 | 3 | 4 | 3 | 3 | 3 | 3 | 4 | 3 | 2 | 20.88',
  '5 | FSSp4 | 3.60 | 0.82 | 3 | 3 | 2 | 2 | 2 | 3 | 2 | 1 | 2 | 4.42',
  '6 | StSq4 | 4.10 | 1.76 | 4 | 5 | 5 | 3 | 5 | 4 | 4 | 5 | 3 | 5.86',
  '7 | CCoSp4 | 4.20 | 1.68 | 4 | 5 | 4 | 4 | 4 | 4 | 4 | 4 | 3 | 5.88',
  '51.97 | 68.40',
  'Program Components | Factor',
  'Composition | 1.67 | 9.00 | 9.50 | 9.50 | 9.25 | 9.50 | 8.75 | 9.50 | 9.50 | 9.50 | 9.39',
  'Judges Total Program Component Score (factored) | 46.41',
  'Deductions: | 0.00',
  '7 | Vladimir SAMOILOV | POL | 5 | 86.72 | 50.03 | 37.69 | -1.00',
  '1 | 4Lzq | F | q | 11.50 | -5.75 | -5 | -5 | -5 | -5 | -5 | -5 | -5 | -5 | -5 | 5.75',
  '2 | 3A | 8.00 | 1.83 | 3 | 3 | 2 | 1 | 2 | 2 | 2 | 3 | 2 | 9.83',
  '3 | 3Lz! | ! | 6.49 | x | 0.42 | 0 | 0 | 1 | 1 | 1 | 2 | 1 | 1 | 0 | 6.91',
  'Deductions: | Falls | -1.00 | (1) | -1.00',
  'printed: | 27.11.2026 20:33 | report created by | Page 1 / 6'
].map(L);

describe('judges details protocol', () => {
  const sheet = parseProtocol(SHEET)!;

  it('reads the segment and the skaters', () => {
    expect(sheet).not.toBeNull();
    expect(sheet.segment).toBe('sp');
    expect(sheet.category).toBe('men');
    expect(sheet.level).toBe('senior');
    expect(sheet.skaters.map((s) => [s.rank, s.name, s.nation, s.total])).toEqual([
      [1, 'Ilia MALININ', 'USA', 114.81],
      [7, 'Vladimir SAMOILOV', 'POL', 86.72]
    ]);
    expect(sheet.skaters[1].deductions).toBe(-1);
  });

  it('reads each element with its calls, bonus mark and judges', () => {
    const [m, s] = sheet.skaters;
    expect(m.elements.map((e) => e.code)).toEqual(['4F', '3A', 'CCSp4', '4Lz+3T', 'FSSp4', 'StSq4', 'CCoSp4']);
    expect(m.elements[3]).toMatchObject({ bv: 17.27, bonus: true, goe: 3.61, panel: 20.88 });
    expect(m.elements[3].judges).toHaveLength(9);
    expect(s.elements[0]).toMatchObject({ code: '4Lzq', info: ['F', 'q'], bv: 11.5, bonus: false });
    expect(s.elements[2]).toMatchObject({ code: '3Lz!', info: ['!'], bonus: true });
  });

  it('turns judges into the panel grade like the ISU trimmed mean', () => {
    expect(panelGrade([4, 5, 3, 4, 4, 4, 5, 5, 4])).toBe(4);
    expect(panelGrade([-2, 1, -1, -2, -1, -1, -1, 0, -2])).toBe(-1);
    expect(panelGrade([-5, -5, -5, -5, -5, -5, -5, -5, -5])).toBe(-5);
    // The trimmed mean times a tenth of the base value gives the printed GOE: 4F, 11.00, +4.71.
    const g = [4, 5, 3, 4, 4, 4, 5, 5, 4].sort().slice(1, -1);
    expect(Math.round((g.reduce((a, b) => a + b) / g.length) * 1.1 * 100) / 100).toBe(4.71);
  });

  it('plans codes the app can score', () => {
    const rows = planRows(sheet.skaters[1], DEFAULT_SIMPLIFY);
    expect(rows.map((r) => r.code)).toEqual(['4Lz', '3A', '3Lz']);
    expect(rows.every((r) => r.known)).toBe(true);
    expect(rows[0].grade).toBe(-5);
    expect(planRows(sheet.skaters[1], { ...DEFAULT_SIMPLIFY, clean: false }).map((r) => r.code)).toEqual(['4Lzq', '3A', '3Lz!']);
    expect(planRows(sheet.skaters[1], { ...DEFAULT_SIMPLIFY, keepGoe: false }).every((r) => r.grade === 0)).toBe(true);
  });

  it('simplifies jumps and levels', () => {
    const o = { ...DEFAULT_SIMPLIFY, fewerRevs: true, levelCap: true };
    expect(planCode('4Lz+3T', o)).toBe('3Lz+2T');
    expect(planCode('1A', o)).toBe('1A');
    expect(planCode('CCoSp4', o)).toBe('CCoSp2');
    expect(planCode('FCSp3V', o)).toBe('FCSp2V');
    expect(planCode('StSq3', o)).toBe('StSq2');
    expect(planCode('StSqB', o)).toBe('StSqB');
    expect(planCode('ChSq1', o)).toBe('ChSq1');
  });

  it('drops protocol-only marks', () => {
    expect(planCode('2A+1Eu+3S', DEFAULT_SIMPLIFY)).toBe('2A+Eu+3S');
    expect(planCode('3Lz+REP', DEFAULT_SIMPLIFY)).toBe('3Lz');
    expect(planCode('4T*', DEFAULT_SIMPLIFY)).toBe('4T');
    expect(score({ code: planCode('2A+1Eu+3S', DEFAULT_SIMPLIFY), grade: 0 }).kind).toBe('jump');
  });

  it('refuses text that is not a protocol', () => {
    expect(parseProtocol([['Hello'], ['1', 'world']])).toBeNull();
  });

  it('reads Info marks joined by a comma', () => {
    const L = (s: string): Line => s.split(' | ');
    const sheet = parseProtocol([
      'JUDGES DETAILS PER SKATER', 'MEN FREE SKATING',
      '5 | Daniel GRASSL | ITA | 9 | 37.21 | 17.21 | 20.00 | 0.00',
      '1 | 4Lz | 11.50 | -2.46 | -3 | -2 | -4 | -2 | -3 | -2 | -1 | -1 | -2 | 9.04',
      '2 | 4F!q | !,q | 11.00 | -2.83 | -3 | -3 | -2 | -3 | -2 | -2 | -2 | -3 | -4 | 8.17',
      'Deductions: | 0.00'
    ].map(L))!;
    expect(sheet.skaters[0].elements.map((e) => [e.code, e.info])).toEqual([['4Lz', []], ['4F!q', ['!', 'q']]]);
  });

  it('keeps an invalid element without grades', () => {
    const L = (s: string): Line => s.split(' | ');
    const sheet = parseProtocol([
      'JUDGES DETAILS PER SKATER', 'WOMEN SHORT PROGRAM',
      '8 | Young YOU | KOR | 2 | 4.20 | 4.20 | 0.00 | 0.00',
      '1 | 2A | 3.30 | 0.90 | 3 | 3 | 3 | 2 | 2 | 3 | 2 | 3 | 3 | 4.20',
      '2 | 1F!* | !,* | 0.00 | x | 0.00 | - | - | - | - | - | - | - | - | - | 0.00',
      'Deductions: | 0.00'
    ].map(L))!;
    expect(sheet.skaters[0].elements.map((e) => [e.code, e.judges.length, e.panel])).toEqual([['2A', 9, 4.2], ['1F!*', 0, 0]]);
  });

  it('plans sequences, Eulers with calls, spins without a level and jumps that did not count', () => {
    const c = (code: string) => planCode(code, DEFAULT_SIMPLIFY);
    expect(c('3A+Eu+3S+2A+SEQ')).toBe('3A+Eu+3S+2A');
    expect(c('3Lz!+1Eu<<+3S<')).toBe('3Lz+Eu+3S');
    expect(c('2A+2A+A+SEQ')).toBe('2A+2A');
    expect(c('3Lz+A+SEQ')).toBe('3Lz');
    expect(c('Lz')).toBe('');
    expect(c('CSSp')).toBe('CSSpB');
    expect(c('FCCoSp')).toBe('FCCoSpB');
    for (const code of ['3A+Eu+3S+2A', '3Lz+Eu+3S', 'CSSpB', 'FCCoSpB']) expect(score({ code, grade: 0 }).kind).not.toBe('unknown');
    expect(score({ code: '3A+Eu+3S+2A', grade: 0 }).bv).toBe(15.6);
    const rows = planRows({ rank: 1, name: '', nation: '', total: 0, tes: 0, pcs: 0, deductions: 0, elements: [
      { no: 1, code: 'Lz', info: [], bv: 0, bonus: false, goe: 0, judges: [], panel: 0 }
    ] }, DEFAULT_SIMPLIFY);
    expect(rows[0]).toMatchObject({ code: '', known: false, grade: 0 });
  });
});
