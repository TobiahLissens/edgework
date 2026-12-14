import { describe, expect, it } from 'vitest';
import sov from '../data/sov.json';
import { baseValue, canonical, goePoints, jumpCode, spinCode, total } from './sov';
import { bonusIndices, checks, EXAMPLES, halfway, normalise, score, totals } from './program';
import { blankProgram, fixTimes, moveItem, parseFile, programFile, readShareCode, sanitize, shareCode, snap, startTimes, typicalItems } from './planner';
import { exitOf, frameAt, buildPath, isClockwise } from './anim';
import { describeCode } from './describe';
import { elementForCode, search, suggest } from './search';
import { ELEMENTS, mirrorEdge } from '../data/elements';
import { lowestValue } from './value';
import { VARIANT_VIDEOS } from '../data/videos';
import { makeRound } from './games';
import { en } from '../i18n/en';
import { groundOffset, jumpTimeline, moveTimeline, turnSense, turnTimeline, labelAt, poseAt, sceneAt, spinTimeline, type FigureJump } from './figure';
import { nl } from '../i18n/nl';
import { allPaths, headHtml, pageMeta } from './seo';
import { elementPath, localize, splitLang } from './paths';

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
      const before = frameAt(p, (p.c0 - 1) / p.total, 'R', 'F', 'O').facing;
      const mid = frameAt(p, (p.c0 + p.c1) / 2 / p.total, 'R', 'F', 'O').facing;
      const delta = mid - before;
      expect(Math.sign(delta), kind).toBe(p.spin);
      expect(Math.abs(Math.abs(delta) - 90), kind).toBeLessThan(15);
    }
  });
  it('keeps the free foot on its own side of the body (left foot on the left) in every variant', () => {
    const kinds = ['three', 'bracket', 'rocker', 'counter', 'mohawk', 'choctaw'] as const;
    for (const kind of kinds) for (const foot of ['L', 'R'] as const) for (const dir of ['F', 'B'] as const) for (const edge of ['O', 'I'] as const) {
      const p = buildPath(kind);
      const cw = isClockwise(foot, dir, edge);
      for (let k = 0; k <= 40; k++) {
        const f = frameAt(p, k / 40, foot, dir, edge);
        // Screen space: counter-clockwise variants are drawn mirrored top to bottom.
        const sy = (y: number) => (cw ? y : 200 - y);
        const face = ((cw ? f.facing : -f.facing) * Math.PI) / 180;
        const left = [Math.sin(face), -Math.cos(face)]; // y points down on screen
        const d = [f.freeX - f.x, sy(f.freeY) - sy(f.y)];
        const onLeft = d[0] * left[0] + d[1] * left[1];
        const label = `${kind} ${foot}${dir}${edge} t=${k / 40}`;
        expect(Math.sign(onLeft), label).toBe(f.freeFoot === 'L' ? 1 : -1);
        expect(f.freeFoot, label).not.toBe(f.skatingFoot);
      }
    }
  });
  it('switches the skating foot in a step but not in a turn', () => {
    expect(frameAt(buildPath('mohawk'), 1, 'L', 'F', 'I').skatingFoot).toBe('R');
    expect(frameAt(buildPath('three'), 1, 'L', 'F', 'I').skatingFoot).toBe('L');
  });
  it('faces backward after a forward turn', () => {
    const p = buildPath('three');
    const end = frameAt(p, 1, 'R', 'F', 'O');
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
  it('Higher or Lower compares elements with close values, getting closer through the round', () => {
    for (let run = 0; run < 20; run++) {
      const round = makeRound('value');
      expect(round).toHaveLength(10);
      round.forEach((q, i) => {
        const [a, b] = q.prompt.pair!.map((c) => baseValue(c)!);
        const tol = 0.25 - 0.2 * (i / 9);
        expect(Math.abs(a - b), `${q.prompt.pair} q${i}`).toBeLessThanOrEqual(Math.max(0.1, Math.max(a, b) * tol) + 1e-9);
        expect(q.answer).toBe(a === b ? '=' : a > b ? q.prompt.pair![0] : q.prompt.pair![1]);
      });
    }
  });
});

describe('side-view figure', () => {
  it('holds each move on the ice, and lands air moves upright', () => {
    for (const m of ['ina', 'eagle', 'spiral', 'charlotte', 'biellmann', 'hydro', 'canti', 'duck', 'lunge', 'split', 'butterfly', 'backflip'] as const) {
      const tl = moveTimeline(m);
      const air = ['split', 'butterfly', 'backflip'].includes(m);
      expect(tl.air.some((a) => a === 1), m).toBe(air);
      const end = sceneAt(tl, 1);
      expect(end.air, m).toBe(false);
      expect(((end.pose.flip ?? 0) % 360 + 360) % 360, m).toBe(0);
      if (air) expect(Math.max(...tl.y) - tl.y[0], m).toBeGreaterThan(0.2);
    }
  });
  it('turns one-foot turns the same way as the tracing, and ends facing the right way', () => {
    const feet = ['L', 'R'] as const, dirs = ['F', 'B'] as const, edges = ['O', 'I'] as const;
    for (const kind of ['three', 'bracket', 'rocker', 'counter', 'twizzle', 'loop'] as const)
      for (const foot of feet) for (const dir of dirs) for (const edge of edges) {
        const name = `${kind} ${foot}${dir}${edge}`;
        const s = turnSense(kind, foot, dir, edge);
        const against = kind === 'bracket' || kind === 'counter';
        expect(s.cw, name).toBe(isClockwise(foot, dir, edge) !== against);
        const tl = turnTimeline(kind, s.foot, dir, edge, 3);
        const turned = tl.yaw[tl.yaw.length - 1] - tl.yaw[0];
        expect(turned, name).toBeCloseTo(kind === 'twizzle' ? 1080 : kind === 'loop' ? 360 : 180, 0);
        expect([...tl.air].every((a) => a === 0), name).toBe(true);
        expect(Math.max(...tl.y) - Math.min(...tl.y), name).toBeLessThan(0.2);
        if (kind === 'three' || kind === 'bracket' || kind === 'rocker' || kind === 'counter') {
          const x = exitOf(kind, foot, dir, edge);
          const lab = labelAt(tl, tl.duration);
          expect(mirrorEdge(lab!.edge!, s.cw), name).toBe(x.foot + x.dir + x.edge);
          // The half turn itself is quick: most of it happens within 0.35 s.
          const f = (t: number) => tl.yaw[Math.round((t / tl.duration) * (tl.yaw.length - 1))];
          expect(f(1.45) - f(1.1), name).toBeGreaterThan(130);
        }
      }
  });
  const mod360 = (a: number) => ((Math.round(a) % 360) + 360) % 360;
  const jumps: [FigureJump, number[]][] = [['T', [1, 2, 3, 4]], ['S', [1, 4]], ['Lo', [3]], ['F', [3]], ['Lz', [4, 5]], ['A', [1.5, 3.5, 4.5]], ['Eu', [1]]];

  it('every jump turns exactly its revolutions and lands backward', () => {
    for (const [j, list] of jumps) {
      for (const r of list) {
        const tl = jumpTimeline(j, r);
        const end = sceneAt(tl, 1);
        expect(end.revs).toBeCloseTo(r, 2);
        expect(mod360(end.yaw)).toBe(180);
        expect(end.air).toBe(false);
      }
    }
  });

  it('a jump leaves the ice, then lands on the landing foot', () => {
    for (const [j, list] of jumps) {
      const tl = jumpTimeline(j, list[0]);
      const airIdx = tl.air.indexOf(1);
      expect(airIdx).toBeGreaterThan(0);
      const lastAir = tl.air.lastIndexOf(1);
      const mid = Math.round((airIdx + lastAir) / 2);
      expect(tl.y[mid] - tl.y[0]).toBeGreaterThan(0.25);
      const landFoot = j === 'Eu' ? 'L' : 'R';
      const t = tl.duration * 0.98;
      // Settled after landing: the landing blade is on the ice.
      expect(Math.abs(tl.y[tl.y.length - 1] - groundOffset(poseAt(tl, t), landFoot))).toBeLessThan(0.02);
    }
  });

  it('jumps take as long in the air as recorded jumps, and rise to match', () => {
    const flight = (tl: ReturnType<typeof jumpTimeline>) => (tl.air.lastIndexOf(1) - tl.air.indexOf(1)) * (tl.duration / (tl.air.length - 1));
    const triple = jumpTimeline('Lz', 3), double = jumpTimeline('Lz', 2);
    expect(flight(triple)).toBeGreaterThan(0.55);
    expect(flight(triple)).toBeLessThan(0.65);
    expect(flight(double)).toBeGreaterThan(0.42);
    expect(flight(double)).toBeLessThan(0.5);
    // Part of the turn is done on the ice before take-off.
    const a0 = triple.air.indexOf(1), dt = triple.duration / (triple.air.length - 1);
    expect((triple.yaw[a0] - triple.yaw[a0 - Math.round(0.2 / dt)]) / 360).toBeGreaterThan(0.35);
  });

  it('spins end facing backward, and a change of foot moves to the other foot', () => {
    for (const pos of ['U', 'S', 'C', 'L', 'Co'] as const) {
      for (const flying of [false, true]) {
        for (const change of [false, true]) {
          const tl = spinTimeline(pos, flying, change);
          expect(mod360(sceneAt(tl, 1).yaw)).toBe(180);
          const feet = tl.keys.filter((k) => k.label?.key.startsWith('fig.pos.')).map((k) => k.label!.foot);
          const first = flying ? 'R' : 'L';
          expect(feet[0]).toBe(first);
          expect(feet[feet.length - 1]).toBe(change ? (first === 'L' ? 'R' : 'L') : first);
          expect(sceneAt(tl, 0.99).revs).toBeGreaterThanOrEqual(3);
          expect(labelAt(tl, tl.duration)?.key).toBe('fig.exit');
        }
      }
    }
  });
});

describe('addresses and search-engine tags', () => {
  const site = 'https://example.org/edgework';

  it('keeps English paths in Dutch, with only a /nl prefix', () => {
    expect(localize('/', 'nl')).toBe('/nl/');
    expect(localize('/jumps/lutz/', 'nl')).toBe('/nl/jumps/lutz/');
    expect(localize('/jumps/lutz/', 'en')).toBe('/jumps/lutz/');
    for (const p of allPaths()) {
      expect(splitLang(localize(p, 'nl'))).toEqual({ lang: 'nl', path: p });
      expect(splitLang(p)).toEqual({ lang: 'en', path: p });
    }
  });

  it('gives every element its own indexed page with a title and description in both languages', () => {
    const paths = allPaths();
    expect(new Set(paths).size).toBe(paths.length);
    for (const e of ELEMENTS) {
      expect(paths).toContain(elementPath(e));
      for (const lang of ['en', 'nl'] as const) {
        const m = pageMeta(localize(elementPath(e), lang), site);
        expect(m.lang).toBe(lang);
        expect(m.noindex).toBeFalsy();
        expect(m.title).toContain(e.name[lang]);
        expect(m.description.length).toBeGreaterThan(40);
        expect(m.description.length).toBeLessThanOrEqual(160);
      }
    }
  });

  it('links both languages to each other and keeps personal pages out of search', () => {
    const head = headHtml(pageMeta('/nl/spins/camel-spin/', site), site);
    expect(head).toContain(`<link rel="canonical" href="${site}/nl/spins/camel-spin/" />`);
    expect(head).toContain(`hreflang="en" href="${site}/spins/camel-spin/"`);
    expect(head).toContain(`hreflang="x-default" href="${site}/spins/camel-spin/"`);
    expect(pageMeta('/settings/').noindex).toBe(true);
    expect(pageMeta('/nl/play/jump/').noindex).toBe(true);
    expect(pageMeta('/jumps/not-a-jump/').noindex).toBe(true);
  });
});

describe('program rules by category', () => {
  const sp = EXAMPLES.sp.map(score);
  it('asks women for a layback and men for a sit or camel spin in the short program', () => {
    expect(checks(sp, 'sp', { level: 'senior', category: 'women' }).find((c) => c.key === 'calc.rule.spinLayback')?.ok).toBe(true);
    expect(checks(sp, 'sp', { level: 'senior', category: 'men' }).find((c) => c.key === 'calc.rule.spinSitCamel')?.ok).toBe(false);
    const men = sp.map((s) => (s.code === 'LSp4' ? score({ code: 'CSSp4', grade: 0 }) : s));
    expect(checks(men, 'sp', { level: 'senior', category: 'men' }).filter((c) => c.ok === false)).toEqual([]);
  });
  it('flags a jump repeated in the short program', () => {
    const rep = sp.map((s) => (s.code === '3F' ? score({ code: '3Lz', grade: 0 }) : s));
    expect(checks(rep, 'sp').find((c) => c.key === 'calc.rule.noRepeat')?.ok).toBe(false);
  });
  it('applies the Zayak rule in the free skate', () => {
    const fs = EXAMPLES.fs.map(score);
    const three = fs.map((s) => (s.code === '3Lo' ? score({ code: '3T', grade: 0 }) : s));
    expect(checks(three, 'fs').find((c) => c.key === 'calc.rule.zayak')?.ok).toBe(false);
  });
  it('checks the music length when it is known', () => {
    expect(checks(sp, 'sp', undefined, 165).find((c) => c.key === 'calc.rule.length')?.ok).toBe(true);
    expect(checks(sp, 'sp', undefined, 185).find((c) => c.key === 'calc.rule.length')?.ok).toBe(false);
    expect(checks(sp, 'show')).toEqual([]);
  });
  it('gives the bonus to the last jump element (short) and last three (free)', () => {
    const t = totals(sp, 'sp');
    expect([...t.bonus]).toEqual([2]);
    expect(t.points[2]).toBe(Math.round((sp[2].bv * 1.1 + sp[2].goe) * 100) / 100);
    expect(totals(EXAMPLES.fs.map(score), 'fs').bonus.size).toBe(3);
  });
});

describe('program planner', () => {
  const prog = () => blankProgram('sp', 'Test', { items: typicalItems('sp') });
  it('keeps time slots when an element moves in the list', () => {
    const p = fixTimes(prog());
    const before = startTimes(p);
    const moved = moveItem(p, 0, 3);
    expect(startTimes(moved)).toEqual(before);
    expect(moved.items[3].code).toBe(p.items[0].code);
  });
  it('round-trips a program through a share link', async () => {
    const p = prog();
    const back = await readShareCode(await shareCode(p));
    expect(back?.items.map((i) => i.code)).toEqual(p.items.map((i) => i.code));
    expect(back?.id).not.toBe(p.id);
  });
  it('reads program files and refuses other JSON', () => {
    const p = prog();
    expect(parseFile(programFile(p))?.programs[0].name).toBe('Test');
    expect(parseFile('{"format":"other"}')).toBeNull();
    expect(parseFile('not json')).toBeNull();
    expect(sanitize({ segment: 'sp', items: [{ code: '3lz', grade: 99, x: 500 }] })?.items[0]).toMatchObject({ code: '3Lz', grade: 5, }); 
  });
  it('snaps to the beat when a tempo is set', () => {
    const p = { ...prog(), bpm: 120, beat0: 0.2 };
    expect(snap(p, 10.1)).toBe(10.2);
    expect(snap(prog(), 10.4)).toBe(10);
  });
});

describe('jump bonus in the second half', () => {
  it('only counts the last jump elements that start after halfway', () => {
    const sp = EXAMPLES.sp.map(score);
    // The last jump (index 2, 3F) at 60 s, before halfway (80 s): no bonus.
    expect(bonusIndices(sp, 'sp', [10, 30, 60, 70, 90, 110, 130], 80).size).toBe(0);
    expect([...bonusIndices(sp, 'sp', [10, 30, 90, 100, 110, 120, 130], 80)]).toEqual([2]);
    expect(halfway('fs', { level: 'junior', category: 'men' })).toBe(105);
  });
});

describe('free foot in one-foot turns', () => {
  // Positive: the free foot is in front of the body; negative: behind it.
  const frontness = (kind: 'three' | 'bracket' | 'rocker' | 'counter', dir: 'F' | 'B', edge: 'O' | 'I', t: number) => {
    const f = frameAt(buildPath(kind), t, 'R', dir, edge);
    const r = (f.facing * Math.PI) / 180;
    return (f.freeX - f.x) * Math.cos(r) + (f.freeY - f.y) * Math.sin(r);
  };
  it('holds a forward inside counter free leg in front before and after the turn', () => {
    expect(frontness('counter', 'F', 'I', 0.15)).toBeGreaterThan(10);
    expect(frontness('counter', 'F', 'I', 0.85)).toBeGreaterThan(10);
  });
  it('keeps a forward outside three free leg behind on both edges', () => {
    expect(frontness('three', 'F', 'O', 0.15)).toBeLessThan(-10);
    expect(frontness('three', 'F', 'O', 0.85)).toBeLessThan(-10);
  });
  it('extends the free leg to the front after a forward rocker and to the back after a backward one', () => {
    expect(frontness('rocker', 'F', 'O', 0.85)).toBeGreaterThan(10);
    expect(frontness('rocker', 'B', 'O', 0.85)).toBeLessThan(-10);
  });
});
