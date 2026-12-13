import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ELEMENTS, type Element } from '../data/elements';
import { useT } from '../i18n';
import { useSettings } from '../lib/settings';
import { moveTimeline } from '../lib/figure';
import { elementPath } from '../lib/paths';
import { ElementHeader, Related } from '../components/ElementHeader';
import { Segmented } from '../components/Segmented';
import { SideFigure } from '../components/SideFigure';
import { Videos } from '../components/Video';

const MOVES = ELEMENTS.filter((e) => e.move);

export function MovePage({ el }: { el: Element }) {
  const { t, tl, to } = useT();
  const { settings, update } = useSettings();
  const info = el.move!;
  const cw = settings.rotation === 'cw';
  const timeline = useMemo(() => moveTimeline(info.kind), [info.kind]);
  const feet = t(('move.feet.' + info.feet) as 'move.feet.one');

  return (
    <div className="wrap page">
      <ElementHeader el={el} kicker={t('cat1.move') + ' · ' + feet.toLowerCase()} />
      <div className="cols">
        <div className="col-main">
          <section className="panel">
            <SideFigure
              timeline={timeline}
              cw={cw}
              resetKey={info.kind}
              label={t('fig.moveLabel', { name: tl(el.name) })}
              note={t('fig.moveNote')}
            />
            <Segmented
              label={t('jump.iRotate')}
              value={settings.rotation}
              onChange={(v) => update({ rotation: v })}
              options={[{ value: 'ccw', label: t('jump.ccw') }, { value: 'cw', label: t('jump.cw') }]}
            />
          </section>
          <div className="fact-grid">
            <div className="fact"><span className="k">{t('move.feet')}</span><span className="v">{feet}</span></div>
            <div className="fact"><span className="k">{t('move.edges')}</span><span className="v">{tl(info.edges)}</span></div>
            <div className="fact"><span className="k">{t('move.where')}</span><span className="v">{tl(info.where)}</span></div>
          </div>
          <div className="card" style={{ padding: 18 }}>
            <strong>{t('move.notScored')}</strong>
            <p className="small muted" style={{ marginTop: 6 }}>{t('move.notScoredBody')}</p>
          </div>
        </div>
        <aside className="col-side">
          <section className="stack">
            <h2 className="h2">{t('move.compare')}</h2>
            <div className="scroll-x">
              <table className="tt" style={{ minWidth: 400 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '34%' }}>{t('move.colMove')}</th>
                    <th scope="col" style={{ width: '24%' }}>{t('move.feet')}</th>
                    <th scope="col" style={{ width: '42%' }}>{t('move.where')}</th>
                  </tr>
                </thead>
                <tbody>
                  {MOVES.map((m) => {
                    const on = m.id === el.id;
                    return (
                      <tr key={m.id}>
                        <th scope="row" style={{ fontWeight: 700 }}>
                          {on ? <span style={{ color: 'var(--ice)' }}>{tl(m.name)}</span> : <Link to={to(elementPath(m))}>{tl(m.name)}</Link>}
                        </th>
                        <td style={on ? { fontWeight: 700 } : undefined}>{t(('move.feet.' + m.move!.feet) as 'move.feet.one')}</td>
                        <td style={on ? { fontWeight: 700 } : undefined}>{tl(m.move!.where)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <Videos videos={el.videos ?? []} />
          <Related ids={el.related} />
        </aside>
      </div>
    </div>
  );
}
