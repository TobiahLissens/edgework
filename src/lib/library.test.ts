import { describe, expect, it } from 'vitest';
import {
  buildIndex, checkProgram, elementMatches, fallbackName, mergeEvent, pdfLink, searchPrograms, seasonJson, seasonOf,
  toLibPrograms, toSheet, type LibEvent, type LibProgram, type LibSeason
} from './library';
import { parseProtocol, type Line } from './protocol';

const URL = 'https://results.isu.org/results/season2526/gpusa2025/FSKMSINGLES-----------QUAL000100--_JudgesDetailsperSkater.pdf';
const ev = (id: string, sheets: LibEvent['sheets'] = []): LibEvent => ({ id, season: '2025-26', name: fallbackName(id), url: '', updated: '2025-10-20', sheets });
const prog = (o: Partial<LibProgram>): LibProgram => ({ ev: 'gpusa2025', sh: 0, rank: 1, name: 'Ilia MALININ', nat: 'USA', tot: 0, tes: 0, pcs: 0, ded: 0, els: [], ...o });

const SEASON: LibSeason = {
  season: '2025-26',
  events: [
    ev('gpusa2025', [
      { url: URL, title: 'Men Short Program', category: 'men', segment: 'sp', level: 'senior' },
      { url: URL.replace('MSINGLES', 'WSINGLES'), title: 'Women Free Skating', category: 'women', segment: 'fs', level: 'senior' }
    ])
  ],
  programs: [
    prog({ name: 'Ilia MALININ', els: [['4Lz+3T', '', 17.27, 1, 3.61, '3 4 3', 20.88], ['3A', '', 8, 0, 3.09, '', 11.09]] }),
    prog({ rank: 2, name: 'Kévin AYMOZ', nat: 'FRA', els: [['4Lzq', 'q', 11.5, 0, -1, '', 10.5]] }),
    prog({ sh: 1, name: 'Kaori SAKAMOTO', nat: 'JPN', els: [['CCoSp4', '', 3.5, 0, 1, '', 4.5]] })
  ]
};

describe('library', () => {
  it('reads the season and event names from addresses', () => {
    expect(seasonOf(URL)).toBe('2025-26');
    expect(seasonOf('https://example.org/')).toBeUndefined();
    expect(fallbackName('gpusa2025')).toBe('Skate America 2025');
    expect(fallbackName('gpf2526')).toBe('Grand Prix Final 2025');
    expect(fallbackName('odd')).toBe('odd');
  });

  it('matches element codes with or without calls', () => {
    expect(elementMatches('4Lzq', '4lz')).toBe(true);
    expect(elementMatches('4Lz+3T', '3t')).toBe(true);
    expect(elementMatches('3Lze<', '3lz')).toBe(true);
    expect(elementMatches('4Lz+3T', '4lz+3t')).toBe(true);
    expect(elementMatches('4F', '4lz')).toBe(false);
    expect(elementMatches('CCoSp4', 'ccosp4')).toBe(true);
  });

  it('searches by name without accents, nation and element, with filters', () => {
    const names = (q: string, f = {}) => searchPrograms(SEASON, q, f).map((p) => p.name);
    expect(names('kevin')).toEqual(['Kévin AYMOZ']);
    expect(names('jpn')).toEqual(['Kaori SAKAMOTO']);
    expect(names('4lz')).toEqual(['Ilia MALININ', 'Kévin AYMOZ']);
    expect(names('4lz usa')).toEqual(['Ilia MALININ']);
    expect(names('', { category: 'women' })).toEqual(['Kaori SAKAMOTO']);
    expect(names('', { segment: 'sp' })).toHaveLength(2);
    expect(names('', { event: 'gpcan2025' })).toEqual([]);
  });

  it('flags programs whose numbers do not add up', () => {
    const ok = prog({ tes: 31.97, pcs: 40, ded: -1, tot: 70.97, els: SEASON.programs[0].els });
    expect(checkProgram(ok)).toEqual([]);
    expect(checkProgram({ ...ok, tes: 30 })).toHaveLength(2);
    expect(checkProgram({ ...ok, els: [] })).toContain('no elements');
  });

  it('replaces an event when it is read again', () => {
    const again = mergeEvent(SEASON, ev('gpusa2025'), [prog({ name: 'Only ONE' })]);
    expect(again.events).toHaveLength(1);
    expect(again.programs.map((p) => p.name)).toEqual(['Only ONE']);
    const more = mergeEvent(SEASON, ev('gpcan2025'), [prog({ ev: 'gpcan2025' })]);
    expect(more.events.map((e) => e.id)).toEqual(['gpcan2025', 'gpusa2025']);
    expect(more.programs).toHaveLength(4);
    expect(buildIndex([more, { season: '2024-25', events: [], programs: [] }], '2025-11-01').seasons)
      .toEqual([{ season: '2025-26', events: 2, programs: 4 }]);
  });

  it('writes season files that read back the same', () => {
    expect(JSON.parse(seasonJson(SEASON))).toEqual(SEASON);
    expect(seasonJson(SEASON).split('\n').length).toBeGreaterThan(SEASON.programs.length + SEASON.events.length);
  });

  it('links to the skater’s page of the official PDF', () => {
    const sheet = SEASON.events[0].sheets[0];
    expect(pdfLink(sheet, prog({ page: 3 }))).toBe(URL + '#page=3');
    expect(pdfLink(sheet, prog({}))).toBe(URL);
  });

  it('turns a parsed sheet into library programs and back', () => {
    const L = (s: string): Line => s.split(' | ');
    const sheet = parseProtocol([
      'JUDGES DETAILS PER SKATER', 'MEN SHORT PROGRAM',
      '1 | Ilia MALININ | USA | 12 | 26.80 | 26.80 | 0.00 | 0.00',
      '1 | 4F | 11.00 | 4.71 | 4 | 5 | 3 | 4 | 4 | 4 | 5 | 5 | 4 | 15.71',
      '2 | 3A | 8.00 | x | 3.09 | 4 | 5 | 4 | 3 | 4 | 3 | 4 | 4 | 4 | 11.09',
      'Deductions: | 0.00'
    ].map(L), [1, 1, 2, 2, 2, 2])!;
    const [p] = toLibPrograms(sheet, 'gpusa2025', 0);
    expect(p.page).toBe(2);
    expect(p.els[1]).toEqual(['3A', '', 8, 1, 3.09, '4 5 4 3 4 3 4 4 4', 11.09]);
    expect(checkProgram(p)).toEqual([]);
    const back = toSheet(p, SEASON.events[0].sheets[0]);
    expect(back.segment).toBe('sp');
    expect(back.skaters[0].elements.map((e) => [e.code, e.bonus, e.judges.length])).toEqual([['4F', false, 9], ['3A', true, 9]]);
  });
});
