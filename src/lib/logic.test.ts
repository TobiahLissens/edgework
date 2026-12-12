import { describe, expect, it } from 'vitest';
import sov from '../data/sov.json';
import { baseValue, canonical, goePoints, jumpCode, spinCode, total } from './sov';
import { checks, EXAMPLES, normalise, score } from './program';
import { exitOf, frameAt, buildPath, isClockwise } from './anim';
import { describeCode } from './describe';
import { elementForCode, search, suggest } from './search';
import { ELEMENTS, mirrorEdge } from '../data/elements';
import { lowestValue } from './value';
import { VARIANT_VIDEOS } from '../data/videos';
import { en } from '../i18n/en';
import { nl } from '../i18n/nl';

describe('ISU scale of values 2026-27', () => {
  it('has the official base values', () => {
    expect(baseValue('3Lz')).toBe(5.9);
    expect(baseValue('4Lz')).toBe(11.5);
    expect(baseValue('3A')).toBe(8.0);
    expect(baseValue('4A')).toBe(12.5);
    expect(baseValue('StSq4')).toBe(4.1);
    expect(baseValue('CCoSp4')).toBe(4.2);
    expect(baseValue('ChSq1')).toBe(3.5);
  });
  it('reads GOE from the table, including reduced values', () => {
    expect(goePoints('3Lz', 2)).toBe(1.18);
    expect(goePoints('3Lz', -5)).toBe(-2.95);
    expect(goePoints('1Lz<', 1)).toBe(0.05);
    expect(goePoints('ChSq1', 1)).toBe(0.5);
    expect(total('3F', 1)).toBe(5.83);
  });
  it('builds codes in table order', () => {
    expect(jumpCode(3, 'Lz', 'e', '<')).toBe('3Lze<');
    expect(jumpCode(3, 'T', 'e', 'q')).toBe('3Tq'); // edge calls only on F and Lz
    expect(baseValue(jumpCode(3, 'Lz', 'e', '<'))).toBe(baseValue('3Lze<'));
    expect(spinCode('C', { flying: true, changeFoot: true }, '4')).toBe('FCCSp4');
  });
  it('downgrade is valued as one revolution less', () => {
    expect(baseValue('3Lz<<')).toBe(baseValue('2Lz'));
    expect(baseValue('2A<<')).toBe(baseValue('1A'));
  });
  it('every row has 11 values and 10% steps around the base', () => {
    for (const [code, row] of Object.entries(sov.values as Record<string, number[]>)) {
      expect(row, code).toHaveLength(11);
      // Choreographic elements use bigger steps; pairs' novice death-spiral bonus rows are laid out differently.
      if (!code.startsWith('Ch') && !/Ds\db$/.test(code)) expect(Math.abs(row[6] - row[5] * 0.1), code).toBeLessThan(0.0051);
    }
  });
  it('codes stay unique when case is ignored', () => {
    const keys = Object.keys(sov.values);
    expect(new Set(keys.map((k) => k.toLowerCase())).size).toBe(keys.length);
    expect(canonical('fccosp4')).toBe('FCCoSp4');
  });
});

describe('program calculator', () => {
  it('scores combinations with the harder jump for GOE', () => {
    const s = score({ code: '3lz+3t', grade: 2 });
    expect(s.code).toBe('3Lz+3T');
    expect(s.bv).toBe(10.1);
    expect(s.goe).toBe(1.18);
    expect(s.points).toBe(11.28);
  });
  it('uses the reduced value when picking the harder jump', () => {
    // 3T (4.20) is harder than 3Lo< (3.92), per remark 4 of Communication 2786.
    const s = score({ code: '3Lo<+3T', grade: 1 });
    expect(s.goe).toBe(goePoints('3T', 1));
  });
  it('rejects unknown codes', () => {
    expect(score({ code: '6Lz', grade: 0 }).kind).toBe('unknown');
    expect(score({ code: 'FUSp9', grade: 0 }).kind).toBe('unknown');
  });
  it('example short program passes the rules check', () => {
    const scored = EXAMPLES.sp.map(score);
    expect(scored.every((s) => s.kind !== 'unknown')).toBe(true);
    expect(checks(scored, 'sp').filter((c) => c.ok === false)).toEqual([]);
    expect(checks(EXAMPLES.fs.map(score), 'fs').filter((c) => c.ok === false)).toEqual([]);
  });
  it('normalises spacing and case', () => {
    expect(normalise(' ccosp4 ')).toBe('CCoSp4');
    expect(normalise('2a + 3t')).toBe('2A+3T');
  });
});

describe('turn and step animation', () => {
  it('knows which way each edge curves', () => {
    expect(isClockwise('R', 'F', 'O')).toBe(true);
    expect(isClockwise('L', 'F', 'O')).toBe(false);
    expect(isClockwise('L', 'F', 'I')).toBe(true);
    expect(isClockwise('L', 'B', 'O')).toBe(true);
  });
  it('gives the right exit edge per turn', () => {
    expect(exitOf('three', 'R', 'F', 'O')).toEqual({ foot: 'R', dir: 'B', edge: 'I' });
    expect(exitOf('bracket', 'R', 'F', 'O')).toEqual({ foot: 'R', dir: 'B', edge: 'I' });
    expect(exitOf('rocker', 'R', 'F', 'O')).toEqual({ foot: 'R', dir: 'B', edge: 'O' });
    expect(exitOf('counter', 'L', 'B', 'I')).toEqual({ foot: 'L', dir: 'F', edge: 'I' });
    expect(exitOf('mohawk', 'L', 'F', 'I')).toEqual({ foot: 'R', dir: 'B', edge: 'I' });
    expect(exitOf('choctaw', 'R', 'F', 'I')).toEqual({ foot: 'L', dir: 'B', edge: 'O' });
  });
  it('turns the skater half a revolution, with or against the curve', () => {
    for (const kind of ['three', 'bracket', 'rocker', 'counter'] as const) {
      const p = buildPath(kind);
      const before = frameAt(p, (p.c0 - 1) / p.total, 'F').facing;
      const mid = frameAt(p, (p.c0 + p.c1) / 2 / p.total, 'F').facing;
      const delta = mid - before;
      expect(Math.sign(delta), kind).toBe(p.spin);
      expect(Math.abs(Math.abs(delta) - 90), kind).toBeLessThan(15);
    }
  });
  it('faces backward after a forward turn', () => {
    const p = buildPath('three');
    const end = frameAt(p, 1, 'F');
    const travelEnd = Math.atan2(p.pts.at(-1)![1] - p.pts.at(-2)![1], p.pts.at(-1)![0] - p.pts.at(-2)![0]) * 180 / Math.PI;
    expect(Math.abs(((end.facing - travelEnd) % 360 + 360) % 360 - 180)).toBeLessThan(1);
  });
});

describe('content', () => {
  it('describes codes in both languages', () => {
    expect(describeCode('3Lz<', 'en')).toBe('Triple Lutz, under-rotated');
    expect(describeCode('FCCoSp4', 'en')).toBe('Flying change-foot combination spin, level 4');
    expect(describeCode('2A', 'nl')).toBe('Dubbele Axel');
    expect(describeCode('StSqB', 'nl')).toBe('Stappenserie, niveau basis');
  });
  it('finds elements by ISU code and name', () => {
    expect(elementForCode('3Lz<')?.id).toBe('lutz');
    expect(elementForCode('FCCoSp4')?.id).toBe('combination-spin');
    expect(search('camel').map((e) => e.id)).toContain('camel-spin');
    expect(search('zitpirouette').map((e) => e.id)).toEqual(['sit-spin']);
    expect(suggest('luts').map((e) => e.id)).toContain('lutz');
  });
  it('mirrors edges for clockwise skaters', () => {
    expect(mirrorEdge('LBO', true)).toBe('RBO');
    expect(mirrorEdge('LBO', false)).toBe('LBO');
  });
  it('every element has unique ids, both languages and valid related links', () => {
    const ids = new Set(ELEMENTS.map((e) => e.id));
    expect(ids.size).toBe(ELEMENTS.length);
    for (const e of ELEMENTS) {
      expect(e.name.nl, e.id).toBeTruthy();
      expect(e.description.nl, e.id).toBeTruthy();
      for (const r of e.related ?? []) expect(ids.has(r), `${e.id} -> ${r}`).toBe(true);
      if (e.jump || e.spin || e.sequence) expect(lowestValue(e), e.id).not.toBeUndefined();
    }
  });
  it('Dutch has every UI string', () => {
    expect(Object.keys(nl).sort()).toEqual(Object.keys(en).sort());
  });
  it('video ids look like YouTube ids and are not repeated across elements', () => {
    const ids = [...ELEMENTS.flatMap((e) => (e.videos ?? []).map((v) => v.id)), ...Object.values(VARIANT_VIDEOS).map((v) => v.id)];
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{11}$/);
    const perElement = ELEMENTS.flatMap((e) => (e.videos ?? []).map((v) => v.id));
    expect(new Set(perElement).size).toBe(perElement.length);
  });
});
