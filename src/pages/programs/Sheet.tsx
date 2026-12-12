import { Link, useParams } from 'react-router-dom';
import { useT } from '../../i18n';
import { fmt, SOV_SEASON } from '../../lib/sov';
import { clock } from '../../lib/program';
import { getProgram, programLength, startTimes, usePrograms } from '../../lib/planner';
import { segName } from './shared';
import { useScores } from './ListView';
import type { Program } from '../../lib/planner';

/** A printable page with the planned program content. */
export function ProgramSheet() {
  const { id = '' } = useParams();
  const { t, to } = useT();
  usePrograms();
  const p = getProgram(id);
  if (!p) {
    return (
      <div className="wrap page">
        <div className="empty card">
          <h1 className="h2">{t('pl.notFound')}</h1>
          <Link className="btn" to={to('/programs/')}>{t('pl.backToPrograms')}</Link>
        </div>
      </div>
    );
  }
  return <Sheet p={p} />;
}

function Sheet({ p }: { p: Program }) {
  const { t, to } = useT();
  const { tot, byRow } = useScores(p);
  const times = startTimes(p);
  const show = p.segment === 'show';
  const timed = p.items.some((i) => i.t !== undefined) || !!p.music;
  return (
    <div className="wrap page sheet-page">
      <div className="row no-print" style={{ justifyContent: 'space-between' }}>
        <Link className="back" to={to(`/programs/${p.id}/`)}>‹ {p.name}</Link>
        <button type="button" className="btn" onClick={() => window.print()}>{t('pl.print')}</button>
      </div>
      <article className="sheet">
        <header className="sheet-head">
          <span className="kicker">{t('pl.sheet.kicker')}</span>
          <h1>{p.name}</h1>
          <p>
            {segName(t, p.segment)}
            {!show && ` · ${t(('pl.level.' + p.level) as 'pl.level.senior')} · ${t(('pl.cat.' + p.category) as 'pl.cat.women')}`}
            {` · ${clock(programLength(p))}`}
            {p.music && ` · ${p.music.name}`}
          </p>
        </header>
        <table className="sheet-table">
          <thead>
            <tr>
              <th>#</th>
              <th>{t('calc.element')}</th>
              {timed && <th className="num">{t('pl.at')}</th>}
              {!show && <th className="num">{t('calc.bv')}</th>}
              {!show && <th className="num">{t('pl.sheet.goe')}</th>}
              {!show && <th className="num">{t('calc.points')}</th>}
            </tr>
          </thead>
          <tbody>
            {p.items.map((it, i) => {
              const sc = byRow.get(i);
              return (
                <tr key={it.id}>
                  <td>{i + 1}</td>
                  <td><b>{it.code}</b>{it.free && <span className="muted"> · {t('pl.move')}</span>}</td>
                  {timed && <td className="num">{clock(times[i])}</td>}
                  {!show && <td className="num">{sc ? (sc.bonus ? `${(sc.s.bv * 1.1).toFixed(2)} ×1.1` : sc.s.bv.toFixed(2)) : '–'}</td>}
                  {!show && <td className="num">{sc ? (it.grade > 0 ? '+' : '') + it.grade : '–'}</td>}
                  {!show && <td className="num">{sc ? sc.points.toFixed(2) : '–'}</td>}
                </tr>
              );
            })}
          </tbody>
          {!show && (
            <tfoot>
              <tr>
                <td />
                <td>{t('pl.sheet.total')}</td>
                {timed && <td />}
                <td className="num">{tot.bv.toFixed(2)}</td>
                <td className="num">{fmt(tot.goe, true)}</td>
                <td className="num">{tot.tes.toFixed(2)}</td>
              </tr>
            </tfoot>
          )}
        </table>
        <footer className="sheet-foot">
          <span>{t('pl.sheet.note', { season: SOV_SEASON })}</span>
          <span>edgework.eu</span>
        </footer>
      </article>
    </div>
  );
}
