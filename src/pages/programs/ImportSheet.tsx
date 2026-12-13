import { useMemo, useState, type DragEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useT } from '../../i18n';
import type { Category, Level, Segment } from '../../lib/program';
import { score } from '../../lib/program';
import { blankProgram, newItem, saveProgram } from '../../lib/planner';
import { DEFAULT_SIMPLIFY, parseProtocol, planRows, readPdfText, type Sheet, type SimplifyOpts } from '../../lib/protocol';
import { Segmented } from '../../components/Segmented';
import { pickFile, segName } from './shared';

import { properName } from '../../lib/library';

type State = { kind: 'idle' } | { kind: 'reading' } | { kind: 'error'; msg: string } | { kind: 'ready'; sheet: Sheet; file: string };

/** What the library hands over when you plan from one of its programs. */
export interface ImportPreload { sheet: Sheet; from: 'library' }

const isPreload = (x: unknown): x is ImportPreload =>
  !!x && typeof x === 'object' && (x as ImportPreload).from === 'library' && Array.isArray((x as ImportPreload).sheet?.skaters);

export function ImportSheet() {
  const { t, to } = useT();
  const navigate = useNavigate();
  const pre = useLocation().state;
  const preload = isPreload(pre) ? pre.sheet : null;
  const [state, setState] = useState<State>(preload ? { kind: 'ready', sheet: preload, file: preload.title } : { kind: 'idle' });
  const [pick, setPick] = useState(0);
  const [opts, setOpts] = useState<SimplifyOpts>(DEFAULT_SIMPLIFY);
  const [segment, setSegment] = useState<Segment>(preload?.segment ?? 'fs');
  const [level, setLevel] = useState<Level>(preload?.level ?? 'senior');
  const [category, setCategory] = useState<Category>(preload?.category ?? 'women');
  const [drag, setDrag] = useState(false);

  const read = async (f: File) => {
    setState({ kind: 'reading' });
    try {
      const text = await readPdfText(await f.arrayBuffer());
      const sheet = parseProtocol(text.lines, text.pages);
      if (!sheet?.skaters.length) { setState({ kind: 'error', msg: t('imp.bad') }); return; }
      setPick(0);
      setSegment(sheet.segment ?? 'fs');
      setLevel(sheet.level);
      if (sheet.category) setCategory(sheet.category);
      setState({ kind: 'ready', sheet, file: f.name });
    } catch {
      setState({ kind: 'error', msg: t('imp.failed') });
    }
  };
  const choose = async () => {
    const f = await pickFile('.pdf,application/pdf');
    if (f) void read(f);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files[0];
    if (f) void read(f);
  };

  const sheet = state.kind === 'ready' ? state.sheet : null;
  const skater = sheet?.skaters[pick];
  const rows = useMemo(() => (skater ? planRows(skater, opts) : []), [skater, opts]);
  const total = rows.reduce((a, r) => a + score({ code: r.code, grade: 0 }).bv, 0);

  const create = () => {
    if (!skater) return;
    const p = blankProgram(segment, `${properName(skater.name)} · ${segName(t, segment)}`, {
      level,
      category,
      items: rows.filter((r) => r.code).map((r) => newItem(r.code, r.grade))
    });
    saveProgram(p);
    navigate(to(`/programs/${p.id}/`), { replace: true });
  };

  const toggles: [keyof SimplifyOpts, string, string][] = [
    ['clean', t('imp.clean'), t('imp.cleanHint')],
    ['fewerRevs', t('imp.fewer'), t('imp.fewerHint')],
    ['levelCap', t('imp.cap'), t('imp.capHint')],
    ['keepGoe', t('imp.goe'), t('imp.goeHint')]
  ];

  return (
    <div className="wrap page">
      {preload
        ? <Link className="back" to={to('/grand-prix/')}>‹ {t('lib.title')}</Link>
        : <Link className="back" to={to('/programs/new/')}>‹ {t('pl.newTitle')}</Link>}
      <div className="el-head">
        <h1 className="hero-title" style={{ fontSize: 44 }}>{t('imp.title')}</h1>
        <p className="lede">{t('imp.lede')}</p>
      </div>

      {!sheet ? (
        <div
          className={'card imp-drop' + (drag ? ' over' : '')}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
        >
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--ice)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
          <div className="row" style={{ gap: 12 }}>
            <button type="button" className="btn" onClick={choose} disabled={state.kind === 'reading'}>{t('imp.pick')}</button>
            <span className="muted">{t('imp.drop')}</span>
          </div>
          <span className="small muted" aria-live="polite">{state.kind === 'reading' ? t('imp.reading') : 'Judges details per skater · PDF'}</span>
          {state.kind === 'error' && <p className="error" role="alert">{state.msg}</p>}
        </div>
      ) : (
        <>
          <div className="row imp-file">
            <span><b>{sheet.title || (state.kind === 'ready' ? state.file : '')}</b> {!(preload && sheet === preload) && <span className="muted">· {t('imp.skaters', { n: sheet.skaters.length })}</span>}</span>
            <button type="button" className="btn ghost" onClick={choose}>{t('imp.another')}</button>
          </div>
          <div className="imp-grid">
            <section className="stack" aria-labelledby="imp-who">
              <h2 className="h2" id="imp-who">{t('imp.choose')}</h2>
              <div className="imp-skaters" role="radiogroup" aria-labelledby="imp-who">
                {sheet.skaters.map((s, i) => (
                  <button key={i} type="button" role="radio" aria-checked={i === pick} className="imp-skater" onClick={() => setPick(i)}>
                    <span className="rk">{s.rank}</span>
                    <span className="nm">{properName(s.name)} <span className="muted">{s.nation}</span></span>
                    <span className="pts">{s.total.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </section>

            {skater && (
              <section className="stack" aria-labelledby="imp-plan">
                <h2 className="h2" id="imp-plan">{properName(skater.name)}</h2>
                <div className="scroll-x">
                  <table className="tt" style={{ minWidth: 420 }}>
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: 36 }}>{t('imp.no')}</th>
                        <th scope="col">{t('imp.asSkated')}</th>
                        <th scope="col">{t('imp.planned')}</th>
                        <th scope="col" style={{ textAlign: 'right' }}>{t('imp.grade')}</th>
                        <th scope="col" style={{ textAlign: 'right' }}>{t('imp.bv')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const fall = r.el.info.includes('F');
                        return (
                          <tr key={r.el.no}>
                            <td className="muted">{r.el.no}</td>
                            <td>
                              <span className="mono">{r.el.code}</span>
                              {fall && <span className="tag imp-fall">{t('imp.fall')}</span>}
                            </td>
                            {!r.code ? (
                              <th scope="row" colSpan={2} className="muted small" style={{ fontWeight: 600 }}>{t('imp.notCounted')}</th>
                            ) : (
                              <>
                                <th scope="row" className="mono" style={{ fontWeight: 700, color: r.known ? undefined : 'var(--rose)' }} title={r.known ? undefined : t('imp.unknown')}>
                                  {r.code}{!r.known && ' ?'}
                                </th>
                                <td style={{ textAlign: 'right' }} className="mono">{r.grade > 0 ? '+' + r.grade : r.grade}</td>
                              </>
                            )}
                            <td style={{ textAlign: 'right' }} className="mono">{r.known ? score({ code: r.code, grade: 0 }).bv.toFixed(2) : '–'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row" colSpan={4}>{t('imp.total')}</th>
                        <td style={{ textAlign: 'right' }} className="mono">{total.toFixed(2)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                {rows.some((r) => !r.known) && <p className="small" style={{ color: 'var(--rose)' }}>{t('imp.unknown')}</p>}
              </section>
            )}

            <aside className="card imp-side stack" aria-labelledby="imp-simplify">
              <h2 className="h2" id="imp-simplify">{t('imp.simplify')}</h2>
              {toggles.map(([k, label, hint]) => (
                <div key={k} className="row imp-toggle">
                  <div className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                    <span id={'imp-' + k} style={{ fontWeight: 700 }}>{label}</span>
                    <span className="small muted">{hint}</span>
                  </div>
                  <button type="button" role="switch" className="toggle" aria-checked={opts[k]} aria-labelledby={'imp-' + k} onClick={() => setOpts((o) => ({ ...o, [k]: !o[k] }))} />
                </div>
              ))}
              <div className="stack" style={{ gap: 14, paddingTop: 6 }}>
                <Segmented label={t('pl.segment')} value={segment} onChange={setSegment} options={(['sp', 'fs', 'show'] as Segment[]).map((s) => ({ value: s, label: segName(t, s) }))} />
                {segment !== 'show' && (
                  <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
                    <Segmented label={t('pl.level')} value={level} onChange={setLevel} options={[{ value: 'senior', label: t('pl.level.senior') }, { value: 'junior', label: t('pl.level.junior') }]} />
                    <Segmented label={t('pl.cat')} value={category} onChange={setCategory} options={[{ value: 'women', label: t('pl.cat.women') }, { value: 'men', label: t('pl.cat.men') }]} />
                  </div>
                )}
              </div>
              <button type="button" className="btn" onClick={create} disabled={!skater}>{t('imp.create')}</button>
              <p className="small muted">{t('imp.note')}</p>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
