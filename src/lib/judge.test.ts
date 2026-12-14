import { describe, expect, it } from 'vitest';
import type { LibEl, LibProgram } from './library';
import { callsOf, cleanCode, flagsFor, isTimed, pauseAt, scoreJudge, toggleFlag, trimmedMean, videoFor, type VideoDb } from './judge';

// Kazuki Tomono, Skate Canada 2026 short program, as in the library.
const TOMONO: LibEl[] = [
  ['4T+2T', '', 11.8, 0, 2.04, '1 2 2 1 3 3 2 3 2', 13.84],
  ['4Sq', 'q', 9.7, 0, -0.83, '-1 -1 -1 -1 1 -1 -2 -2 1', 8.87],
  ['FCSp3', '', 2.8, 0, 0.87, '2 3 2 3 1 3 2 4 3', 3.67],
  ['3A', 'F', 8.8, 1, -4, '-5 -5 -5 -5 -5 -5 -5 -5 -5', 4.8],
  ['CSSp4', '', 3, 0, 0.36, '0 2 2 1 0 2 0 3 0', 3.36],
  ['StSq4', '', 3.9, 0, 1.64, '4 4 4 4 4 4 3 4 5', 5.54],
  ['CCoSp4', '', 3.5, 0, 0.6, '1 2 1 -1 1 3 -1 3 3', 4.1]
];

describe('judge game', () => {
  it('hides the calls from the codes the player sees', () => {
    expect(cleanCode('4Sq')).toBe('4S');
    expect(cleanCode('4Lzq+3T<')).toBe('4Lz+3T');
    expect(cleanCode('3F!+2A<<+2A+SEQ')).toBe('3F+2A+2A+SEQ');
    expect(cleanCode('3Lze')).toBe('3Lz');
    expect(cleanCode('CCoSp4')).toBe('CCoSp4');
  });

  it('reads the calls from the Info column and the code', () => {
    expect(callsOf(['4S<', 'F <', 9, 0, -3.88, '', 0])).toEqual(['F', '<']);
    expect(callsOf(['3F!+3T', '!', 9.5, 0, 0.83, '', 0])).toEqual(['!']);
    expect(callsOf(['4Lzq+3T', '', 17, 1, 0, '', 0])).toEqual(['q']);
    expect(callsOf(['StSq4', '', 3.9, 0, 1, '', 0])).toEqual([]);
  });

  it('offers edge flags only on flips and Lutzes', () => {
    expect(flagsFor('3Lz+3T')).toContain('e');
    expect(flagsFor('4T+2T')).not.toContain('e');
    expect(flagsFor('CCoSp4')).toEqual(['F']);
  });

  it('keeps rotation flags and edge flags one at a time', () => {
    expect(toggleFlag(['q'], '<')).toEqual(['<']);
    expect(toggleFlag(['F', 'e'], '!')).toEqual(['F', '!']);
    expect(toggleFlag(['F'], 'F')).toEqual([]);
  });

  it('drops the highest and lowest judge', () => {
    expect(trimmedMean([4, 5, 3, 4, 4, 4, 5, 5, 4])).toBeCloseTo(30 / 7);
  });

  it('scores a player against the panel', () => {
    const r = scoreJudge(TOMONO, [2, -1, 2, -5, 1, 3, 1], [[], ['<'], [], ['F'], [], [], []]);
    expect(r.closeness).toBe(87);
    expect(r.place).toBe(1);
    expect(r.ranking).toHaveLength(10);
    expect(r.persona).toBe('tenth');
    expect(r.calls).toEqual({ hit: 1, miss: 1, extra: 1 });
    expect(r.within).toBe(7);
  });

  it('calls a generous player generous and a strict one strict', () => {
    expect(scoreJudge(TOMONO, [4, 1, 4, -5, 3, 5, 3], TOMONO.map(() => [])).persona).toBe('grandma');
    expect(scoreJudge(TOMONO, [0, -3, 1, -5, -1, 2, -1], TOMONO.map(() => [])).persona).toBe('coach');
  });

  it('only gives a video to the skater it was checked for', () => {
    const p = { ev: 'gpcan2026', sh: 0, rank: 3, name: 'Kazuki TOMONO' } as LibProgram;
    const db: VideoDb = { updated: '', videos: { 'gpcan2026.0.3': { id: 'x', name: 'Kazuki TOMONO', checked: '2026-12-14' } } };
    expect(videoFor(db, p)?.id).toBe('x');
    expect(videoFor(db, { ...p, name: 'Someone ELSE' })).toBeUndefined();
  });

  it('pauses a second before each score, once the video is timed', () => {
    const v = { id: 'x', name: 'n', checked: '', end: 170, els: [[12, 20, 23], [34, 40, 43]] as [number, number, number?][] };
    expect(isTimed(v, 2)).toBe(true);
    expect(isTimed(v, 3)).toBe(false);
    expect(isTimed({ ...v, els: [[12, 20], [34, 40]] }, 2)).toBe(false);
    expect(isTimed({ ...v, box: false, els: [[12, 20], [34, 40]] }, 2)).toBe(true);
    expect(pauseAt(v, 1)).toBe(42);
  });
});

describe('streams', () => {
  it('finds a segment replay by event and sheet, and needs a start to play', async () => {
    const { streamsFor, isPlayable } = await import('./judge');
    const db = { updated: '', streams: { 'gpcan2026.0': [{ id: 'x', title: 't', checked: '' }] }, videos: {} };
    const p = { ev: 'gpcan2026', sh: 0, rank: 3, name: 'A', nat: '', tot: 0, tes: 0, pcs: 0, ded: 0, els: [] };
    expect(streamsFor(db, p).map((s) => s.id)).toEqual(['x']);
    expect(streamsFor(db, { ...p, sh: 1 })).toEqual([]);
    expect(isPlayable({ id: 'x', name: 'A', checked: '' })).toBe(false);
    expect(isPlayable({ id: 'x', name: 'A', checked: '', start: 0 })).toBe(true);
  });
});
