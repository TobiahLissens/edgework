import { useMemo, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { fmt } from '../../lib/sov';
import { checks, clock, isValid, normalise, score, totals, type Scored } from '../../lib/program';
import { moveItem, newItem, programLength, startTimes, typicalItems, type Program } from '../../lib/planner';
import { ICON, Ico, colourOf, type Change } from './shared';

export type Say = (msg: string, undoable?: boolean) => void;

/** Scores of the scored elements, and which list row each belongs to. */
export function useScores(p: Program) {
  return useMemo(() => {
    const rows = p.items.map((it, i) => ({ i, s: it.free ? null : score(it) }));
    const scored = rows.filter((r) => r.s).map((r) => r.s!) as Scored[];
    const tot = totals(scored, p.segment);
    const byRow = new Map<number, { s: Scored; points: number; bonus: boolean }>();
    rows.filter((r) => r.s).forEach((r, k) => byRow.set(r.i, { s: r.s!, points: tot.points[k], bonus: tot.bonus.has(k) }));
    return { scored, tot, byRow };
  }, [p.items, p.segment]);
}

export function RulesPanel({ p, change }: { p: Program; change: Change }) {
  const { t } = useT();
  const { scored } = useScores(p);
  if (p.segment === 'show') return null;
  if (!p.rules) {
    return (
      <div className="panel">
        <h2 className="h2">{t('calc.rules')}</h2>
        <p className="small muted">{t('pl.rules.off')}</p>
        <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => change((q) => ({ ...q, rules: true }))}>{t('pl.rules.turnOn')}</button>
      </div>
    );
  }
  const rules = checks(scored, p.segment, p, p.music?.duration);
  return (
    <div className="panel" id="rules">
      <h2 className="h2">{t('calc.rules')}</h2>
      <p className="small muted" style={{ marginTop: -8 }}>{t(('pl.level.' + p.level) as 'pl.level.senior')} · {t(('pl.cat.' + p.category) as 'pl.cat.women')}</p>
      {rules.map((r) => (
        <div key={r.key} className="check">
          <span className={'mark ' + (r.ok === null ? 'info' : r.ok ? 'ok' : 'bad')} aria-hidden="true">{r.ok === null ? 'i' : r.ok ? '✓' : '!'}</span>
          <span><span className="sr-only">{r.ok === null ? '' : r.ok ? t('pl.ok') + ': ' : t('pl.problem') + ': '}</span>{t(r.key as 'calc.rule.axel', r.vars)}</span>
        </div>
      ))}
      <p className="small muted">{t('calc.note')}</p>
    </div>
  );
}

const GROUPS = [
  { kind: 'jump', key: 'pl.comp.jumps', colour: 'var(--ice)' },
  { kind: 'spin', key: 'pl.comp.spins', colour: 'var(--lilac)' },
  { kind: 'stsq', key: 'pl.comp.steps', colour: 'var(--teal)' },
  { kind: 'chsq', key: 'pl.comp.choreo', colour: 'var(--gold)' }
] as const;

/** Bar for one element: base value, then GOE on top (or eaten away when negative), against the biggest element. */
export function ValueBar({ bv, goe, max, colour }: { bv: number; goe: number; max: number; colour: string }) {
  if (max <= 0) return null;
  const base = Math.max(0, Math.min(bv, bv + goe));
  const plus = Math.max(0, goe);
  const minus = Math.max(0, -goe);
  const pct = (v: number) => (v / max) * 100 + '%';
  return (
    <span className="vbar" aria-hidden="true">
      <i style={{ width: pct(base), background: colour }} />
      {plus > 0 && <i className="plus" style={{ width: pct(plus), background: colour }} />}
      {minus > 0 && <i className="minus" style={{ width: pct(minus) }} />}
    </span>
  );
}

export function ScorePanel({ p }: { p: Program }) {
  const { t } = useT();
  const { tot, byRow } = useScores(p);
  const groups = GROUPS.map((g) => {
    const rows = [...byRow.values()].filter((r) => r.s.kind === g.kind);
    return { ...g, n: rows.length, points: rows.reduce((a, r) => a + r.points, 0) };
  }).filter((g) => g.n > 0);
  const top = Math.max(0.01, ...groups.map((g) => g.points));
  if (p.segment === 'show') {
    const moves = p.items.filter((i) => i.free).length;
    return (
      <div className="panel">
        <span className="seg-label">{t('pl.showOverview')}</span>
        <span className="pl-big">{clock(programLength(p))}</span>
        <span className="small muted">{t('pl.showSub', { n: p.items.length - moves, m: moves })}</span>
      </div>
    );
  }
  return (
    <div className="panel">
      <span className="seg-label">{t('calc.tech')}</span>
      <span className="pl-big">{tot.tes.toFixed(2)}</span>
      <span className="small muted">{t('calc.techSub', { bv: tot.bv.toFixed(2), goe: fmt(tot.goe, true) })}</span>
      {groups.length > 0 && (
        <div className="comp-bars">
          <span className="seg-label">{t('pl.comp.title')}</span>
          {groups.map((g) => (
            <div key={g.kind} className="comp-row">
              <span className="comp-name">{t(g.key)} <span className="muted">· {g.n}</span></span>
              <span className="comp-val">{g.points.toFixed(2)} <span className="muted">{tot.tes > 0 ? Math.round((g.points / tot.tes) * 100) : 0}%</span></span>
              <span className="comp-track" aria-hidden="true"><i style={{ width: (g.points / top) * 100 + '%', background: g.colour }} /></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ListView({ p, change, say }: { p: Program; change: Change; say: Say }) {
  const { t } = useT();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  const { tot, byRow, scored } = useScores(p);
  const maxPts = Math.max(0, ...[...byRow.values()].map((r) => Math.max(r.points, (r.bonus ? r.s.bv * 1.1 : r.s.bv))));
  const times = startTimes(p);
  const timed = p.items.some((i) => i.t !== undefined) || !!p.music;
  const show = p.segment === 'show';
  const issues = p.rules && !show ? checks(scored, p.segment, p, p.music?.duration).filter((r) => r.ok === false).length : 0;

  // Dragging a row by its handle: pointer events, so it works with a mouse, a pen and a finger.
  const body = useRef<HTMLTableSectionElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const targetAt = (y: number) => {
    const rows = [...(body.current?.querySelectorAll('tr[data-row]') ?? [])];
    let to = rows.length - 1;
    for (let k = 0; k < rows.length; k++) {
      const r = rows[k].getBoundingClientRect();
      if (y < r.top + r.height / 2) { to = k; break; }
    }
    return to;
  };

  const add = (asMove = false) => {
    const raw = draft.trim();
    if (!raw) return;
    const code = normalise(raw);
    if (!asMove && isValid(code)) {
      change((q) => ({ ...q, items: [...q.items, newItem(code)] }));
    } else if (show) {
      change((q) => ({ ...q, items: [...q.items, newItem(raw, 0, true)] }));
      if (!asMove) say(t('pl.addedMove', { name: raw }));
    } else {
      setError(true);
      return;
    }
    setDraft('');
    setError(false);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= p.items.length || from === to) return;
    change((q) => moveItem(q, from, to));
    say(t('pl.moved', { code: p.items[from].code, n: to + 1 }), true);
  };

  return (
    <div className="cols">
      <div className="col-main" style={{ flexBasis: 600 }}>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn ghost small-btn" onClick={() => change((q) => ({ ...q, items: typicalItems(q.segment) }))}>{t('calc.reset')}</button>
          <button type="button" className="btn ghost small-btn" onClick={() => { change((q) => ({ ...q, items: [] })); say(t('pl.cleared'), true); }}>{t('calc.clear')}</button>
        </div>
        <div className="calc-table-wrap">
          <table className="tt calc-table pl-table">
            <thead>
              <tr>
                <th scope="col" style={{ width: 36 }}><span className="sr-only">{t('pl.reorder')}</span></th>
                <th scope="col" style={{ width: '5%' }}>#</th>
                <th scope="col">{t('calc.element')}</th>
                {timed && <th scope="col" className="num">{t('pl.at')}</th>}
                {!show && <th scope="col" className="num">{t('calc.bv')}</th>}
                <th scope="col">{t('calc.goe')}</th>
                {!show && <th scope="col" className="num">{t('calc.points')}</th>}
                <th scope="col" style={{ width: 44 }}><span className="sr-only">{t('calc.remove', { code: '' })}</span></th>
              </tr>
            </thead>
            <tbody ref={body}>
              {p.items.length === 0 && (
                <tr><td colSpan={8} className="muted">{t(show ? 'pl.emptyShow' : 'calc.empty')}</td></tr>
              )}
              {p.items.map((it, i) => {
                const sc = byRow.get(i);
                const over = drag && drag.to === i && drag.from !== i;
                return (
                  <tr key={it.id} data-row className={(drag?.from === i ? 'dragging ' : '') + (over ? (drag!.to > drag!.from ? 'drop-after' : 'drop-before') : '')}>
                    <td className="c-grip">
                      <button
                        type="button"
                        className="grip"
                        aria-label={t('pl.moveRow', { code: it.code, n: i + 1 })}
                        title={t('pl.moveHint')}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowUp') { e.preventDefault(); move(i, i - 1); requestAnimationFrame(() => (body.current?.querySelectorAll('.grip')[i - 1] as HTMLElement | undefined)?.focus()); }
                          if (e.key === 'ArrowDown') { e.preventDefault(); move(i, i + 1); requestAnimationFrame(() => (body.current?.querySelectorAll('.grip')[i + 1] as HTMLElement | undefined)?.focus()); }
                        }}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setDrag({ from: i, to: i });
                        }}
                        onPointerMove={(e) => { if (drag) setDrag({ ...drag, to: targetAt(e.clientY) }); }}
                        onPointerUp={() => { if (drag) move(drag.from, drag.to); setDrag(null); }}
                        onPointerCancel={() => setDrag(null)}
                      >
                        <Ico d={ICON.grip} />
                      </button>
                    </td>
                    <td className="muted c-n">{i + 1}</td>
                    <th scope="row" className="c-code">
                      <span className="kind-dot" style={{ background: colourOf(it) }} aria-hidden="true" />
                      {it.free ? <span>{it.code} <span className="tag">{t('pl.move')}</span></span> : <span style={{ fontWeight: 700 }}>{sc?.s.code ?? it.code}</span>}
                      {sc?.s.kind === 'unknown' && <span className="tag bad">{t('pl.unknown')}</span>}
                      {sc && sc.s.kind !== 'unknown' && !show && <ValueBar bv={sc.bonus ? sc.s.bv * 1.1 : sc.s.bv} goe={sc.s.goe} max={maxPts} colour={colourOf(it)} />}
                    </th>
                    {timed && <td className="num c-at muted">{clock(times[i])}</td>}
                    {!show && (
                      <td className="num c-bv">
                        <span className="c-label">{t('calc.bv')} </span>
                        {sc ? (sc.bonus ? <span title={t('pl.bonusTitle')}>{(sc.s.bv * 1.1).toFixed(2)} <span className="tag">×1.1</span></span> : sc.s.bv.toFixed(2)) : '–'}
                      </td>
                    )}
                    <td className="c-goe">
                      {it.free ? <span className="muted small">{t('pl.noScore')}</span> : (
                        <>
                          <select
                            className="goe-select"
                            value={it.grade}
                            aria-label={`${t('calc.goe')} ${it.code}`}
                            onChange={(e) => { const g = Number(e.target.value); change((q) => ({ ...q, items: q.items.map((x) => (x.id === it.id ? { ...x, grade: g } : x)) })); }}
                          >
                            {Array.from({ length: 11 }, (_, k) => 5 - k).map((g) => <option key={g} value={g}>{g > 0 ? '+' + g : g}</option>)}
                          </select>{' '}
                          {!show && <span className="small muted">{fmt(sc?.s.goe ?? 0, true)}</span>}
                        </>
                      )}
                    </td>
                    {!show && <td className="num c-pts" style={{ fontWeight: 700 }}>{sc ? sc.points.toFixed(2) : '–'}</td>}
                    <td className="c-x">
                      <button type="button" className="icon-btn" aria-label={t('calc.remove', { code: it.code })} onClick={() => { change((q) => ({ ...q, items: q.items.filter((x) => x.id !== it.id) })); say(t('pl.removed', { code: it.code }), true); }}>×</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {!show && (
              <tfoot>
                <tr>
                  <td className="c-grip" />
                  <td className="c-n" />
                  <th scope="row" className="c-code">{t('calc.total')}</th>
                  {timed && <td className="c-at" />}
                  <td className="num c-bv"><span className="c-label">{t('calc.bv')} </span>{tot.bv.toFixed(2)}</td>
                  <td className="c-goe"><span className="c-label">GOE </span>{fmt(tot.goe, true)}</td>
                  <td className="num c-pts">{tot.tes.toFixed(2)}</td>
                  <td className="c-x" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <form className="calc-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <label className="sr-only" htmlFor="add-code">{t('calc.add')}</label>
          <input id="add-code" value={draft} onChange={(e) => { setDraft(e.target.value); setError(false); }} placeholder={t(show ? 'pl.addShowPlaceholder' : 'calc.addPlaceholder')} autoComplete="off" autoCapitalize="off" spellCheck={false} />
          <button type="submit" className="btn">+ {t('calc.add')}</button>
          {show && <button type="button" className="btn ghost" onClick={() => add(true)}>+ {t('pl.freeMove')}</button>}
        </form>
        {error && <p className="error" role="alert">{t('calc.unknown')}</p>}
        <p className="small muted">{t('pl.listHint')}</p>
      </div>
      <aside className="col-side" style={{ flexBasis: 300 }}>
        <ScorePanel p={p} />
        <RulesPanel p={p} change={change} />
      </aside>
      {!show && (
        <a href="#rules" className="calc-bar" onClick={(e) => { e.preventDefault(); document.getElementById('rules')?.scrollIntoView({ behavior: 'smooth' }); }}>
          <span className="calc-bar-score">{tot.tes.toFixed(2)}</span>
          <span className="small">{t('calc.techSub', { bv: tot.bv.toFixed(2), goe: fmt(tot.goe, true) })}</span>
          {p.rules && <span className={'calc-bar-rules ' + (issues ? 'bad' : 'ok')}>{issues ? '! ' + issues : '✓'}</span>}
        </a>
      )}
    </div>
  );
}
