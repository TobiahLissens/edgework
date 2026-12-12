import { useEffect, useMemo, useState } from 'react';
import { useT } from '../i18n';
import { fmt, round2 } from '../lib/sov';
import { checks, EXAMPLES, isValid, normalise, score, type ProgramItem, type Segment } from '../lib/program';

const KEY = 'edgework.calculator.v1';

function load(): { segment: Segment; items: Record<Segment, ProgramItem[]> } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { segment: 'sp', items: { sp: EXAMPLES.sp, fs: EXAMPLES.fs } };
}

export function Calculator() {
  const { t } = useT();
  const [state, setState] = useState(load);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [state]);

  const items = state.items[state.segment];
  const scored = useMemo(() => items.map(score), [items]);
  const bv = round2(scored.reduce((a, s) => a + s.bv, 0));
  const goe = round2(scored.reduce((a, s) => a + s.goe, 0));
  const tes = round2(bv + goe);
  const rules = checks(scored, state.segment);
  const issues = rules.filter((r) => r.ok === false).length;

  const setItems = (next: ProgramItem[]) => setState((s) => ({ ...s, items: { ...s.items, [s.segment]: next } }));
  const add = () => {
    const code = normalise(draft);
    if (!code || !isValid(code)) { setError(true); return; }
    setItems([...items, { code, grade: 0 }]);
    setDraft('');
    setError(false);
  };

  return (
    <div className="wrap page">
      <div className="el-head">
        <span className="kicker">{t('calc.kicker')}</span>
        <h1 className="hero-title">{t('calc.title1')}<em style={{ color: 'var(--ice)' }}>{t('calc.title2')}</em></h1>
        <p className="lede">{t('calc.lede')}</p>
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="seg" role="group" aria-label={t('calc.kicker')} style={{ minWidth: 280 }}>
          {(['sp', 'fs'] as Segment[]).map((s) => (
            <button key={s} type="button" aria-pressed={state.segment === s} onClick={() => setState((st) => ({ ...st, segment: s }))}>
              {t(s === 'sp' ? 'calc.sp' : 'calc.fs')}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn ghost" onClick={() => setItems(EXAMPLES[state.segment])}>{t('calc.reset')}</button>
          <button type="button" className="btn ghost" onClick={() => setItems([])}>{t('calc.clear')}</button>
        </div>
      </div>
      <div className="cols">
        <div className="col-main" style={{ flexBasis: 600 }}>
          <div className="calc-table-wrap">
            <table className="tt calc-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '6%' }}>#</th>
                  <th scope="col" style={{ width: '34%' }}>{t('calc.element')}</th>
                  <th scope="col" className="num" style={{ width: '16%' }}>{t('calc.bv')}</th>
                  <th scope="col" style={{ width: '22%' }}>{t('calc.goe')}</th>
                  <th scope="col" className="num" style={{ width: '14%' }}>{t('calc.points')}</th>
                  <th scope="col" style={{ width: '8%' }}><span className="sr-only">{t('calc.remove', { code: '' })}</span></th>
                </tr>
              </thead>
              <tbody>
                {scored.length === 0 && (
                  <tr><td colSpan={6} className="muted">{t('calc.empty')}</td></tr>
                )}
                {scored.map((s, i) => (
                  <tr key={i}>
                    <td className="muted c-n">{i + 1}</td>
                    <th scope="row" className="c-code" style={{ fontWeight: 700 }}>{s.code}</th>
                    <td className="num c-bv"><span className="c-label">{t('calc.bv')} </span>{s.bv.toFixed(2)}</td>
                    <td className="c-goe">
                      <select
                        className="goe-select"
                        value={items[i].grade}
                        aria-label={`${t('calc.goe')} ${s.code}`}
                        onChange={(e) => setItems(items.map((it, k) => (k === i ? { ...it, grade: Number(e.target.value) } : it)))}
                      >
                        {Array.from({ length: 11 }, (_, k) => 5 - k).map((g) => <option key={g} value={g}>{g > 0 ? '+' + g : g}</option>)}
                      </select>{' '}
                      <span className="small muted">{fmt(s.goe, true)}</span>
                    </td>
                    <td className="num c-pts" style={{ fontWeight: 700 }}>{s.points.toFixed(2)}</td>
                    <td className="c-x">
                      <button type="button" className="icon-btn" aria-label={t('calc.remove', { code: s.code })} onClick={() => setItems(items.filter((_, k) => k !== i))}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="c-n" />
                  <th scope="row" className="c-code">{t('calc.total')}</th>
                  <td className="num c-bv"><span className="c-label">{t('calc.bv')} </span>{bv.toFixed(2)}</td>
                  <td className="c-goe"><span className="c-label">GOE </span>{fmt(goe, true)}</td>
                  <td className="num c-pts">{tes.toFixed(2)}</td>
                  <td className="c-x" />
                </tr>
              </tfoot>
            </table>
          </div>
          <form className="calc-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
            <label className="sr-only" htmlFor="add-code">{t('calc.add')}</label>
            <input id="add-code" value={draft} onChange={(e) => { setDraft(e.target.value); setError(false); }} placeholder={t('calc.addPlaceholder')} autoComplete="off" autoCapitalize="off" spellCheck={false} />
            <button type="submit" className="btn">+ {t('calc.add')}</button>
          </form>
          {error && <p className="error" role="alert">{t('calc.unknown')}</p>}
        </div>
        <aside className="col-side" style={{ flexBasis: 300 }}>
          <div className="panel">
            <span className="seg-label">{t('calc.tech')}</span>
            <span style={{ fontFamily: 'var(--display)', fontSize: 52, fontWeight: 700, lineHeight: 1, color: 'var(--ice)' }}>{tes.toFixed(2)}</span>
            <span className="small muted">{t('calc.techSub', { bv: bv.toFixed(2), goe: fmt(goe, true) })}</span>
          </div>
          <div className="panel" id="rules">
            <h2 className="h2">{t('calc.rules')} · {t(state.segment === 'sp' ? 'calc.sp' : 'calc.fs')}</h2>
            {rules.map((r) => (
              <div key={r.key} className="check">
                <span className={'mark ' + (r.ok === null ? 'info' : r.ok ? 'ok' : 'bad')} aria-hidden="true">{r.ok === null ? 'i' : r.ok ? '✓' : '!'}</span>
                <span>{t(r.key as 'calc.rule.axel', r.vars)}</span>
              </div>
            ))}
            <p className="small muted">{t('calc.note')}</p>
          </div>
        </aside>
      </div>
      {/* Phones: the score stays in view while editing the list. */}
      <a href="#rules" className="calc-bar" onClick={(e) => { e.preventDefault(); document.getElementById('rules')?.scrollIntoView({ behavior: 'smooth' }); }}>
        <span className="calc-bar-score">{tes.toFixed(2)}</span>
        <span className="small">{t('calc.techSub', { bv: bv.toFixed(2), goe: fmt(goe, true) })}</span>
        <span className={'calc-bar-rules ' + (issues ? 'bad' : 'ok')}>{issues ? '! ' + issues : '✓'}</span>
      </a>
    </div>
  );
}
