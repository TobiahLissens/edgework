import { useState } from 'react';
import type { Element } from '../data/elements';
import { VARIANT_VIDEOS } from '../data/videos';
import { useT } from '../i18n';
import { exitOf, type Dir, type Edge, type Foot } from '../lib/anim';
import { edgeName } from '../lib/edges';
import { ElementHeader, Related } from '../components/ElementHeader';
import { BladeAnimation } from '../components/BladeAnimation';
import { Videos } from '../components/Video';
import { VariantPickers } from './TurnPage';

export function StepPage({ el }: { el: Element }) {
  const { t, tl, lang } = useT();
  const kind = el.step!.kind;
  const [foot, setFoot] = useState<Foot>('L');
  const [dir, setDir] = useState<Dir>('F');
  const [edge, setEdge] = useState<Edge>('I');
  const entryCode = foot + dir + edge;
  const exit = exitOf(kind, foot, dir, edge);
  const exitCode = exit.foot + exit.dir + exit.edge;
  const variant = `${tl(el.name)} · ${edgeName(entryCode, lang)}`;
  const video = VARIANT_VIDEOS[`${kind}-${dir}-${edge}`];
  const isMohawk = kind === 'mohawk';

  return (
    <div className="wrap page">
      <ElementHeader el={el} code={`${entryCode}–${exitCode}`} kicker={t('cat1.step') + ' · 2 ' + (lang === 'nl' ? 'voeten' : 'feet')} />
      <div className="cols">
        <div className="col-main">
          <VariantPickers foot={foot} dir={dir} edge={edge} setFoot={setFoot} setDir={setDir} setEdge={setEdge} footLabel={t('step.startOn')} />
          <section className="panel">
            <span style={{ fontFamily: 'var(--display)', fontStyle: 'italic', fontWeight: 700, fontSize: 24, color: 'var(--rose)' }}>{variant}</span>
            <BladeAnimation kind={kind} foot={foot} dir={dir} edge={edge} variantLabel={variant} />
          </section>
          <div className="fact-grid">
            <div className="fact"><span className="k">{t('step.entry')}</span><span className="v">{entryCode} · {edgeName(entryCode, lang)}</span></div>
            <div className="fact"><span className="k">{t('step.exit')}</span><span className="v">{exitCode} · {edgeName(exitCode, lang)}</span></div>
            <div className="fact"><span className="k">{t('step.edgeType')}</span><span className="v">{isMohawk ? t('turn.edgeStays') : t('turn.edgeChanges')}</span></div>
            <div className="fact"><span className="k">{t('step.aka')}</span><span className="v">{isMohawk ? 'C-step' : 'S-step'}</span></div>
          </div>
          <div className="card" style={{ padding: 18 }}>
            <strong>{t('el.notScored')}</strong>
            <p className="small muted" style={{ marginTop: 6 }}>{t('el.notScoredBody')}</p>
          </div>
        </div>
        <aside className="col-side">
          <section className="stack">
            <h2 className="h2">{t('step.compare')}</h2>
            <div className="scroll-x">
              <table className="tt" style={{ minWidth: 400 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '22%' }}>{t('step.step')}</th>
                    <th scope="col" style={{ width: '20%' }}>{t('step.aka')}</th>
                    <th scope="col" style={{ width: '26%' }}>{t('step.edgeType')}</th>
                    <th scope="col" style={{ width: '32%' }}>{t('step.tracing')}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={{ fontWeight: 700, color: isMohawk ? 'var(--ice)' : undefined }}>Mohawk</th>
                    <td>C-step</td><td>{t('turn.edgeStays')}</td><td>{t('step.keepsCurve')}</td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: 700, color: !isMohawk ? 'var(--ice)' : undefined }}>Choctaw</th>
                    <td>S-step</td><td>{t('turn.edgeChanges')}</td><td>{t('step.reverses')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="small muted">{t('step.compareNote')}</p>
          </section>
          <Videos videos={video ? [video] : []} />
          <Related ids={el.related} />
        </aside>
      </div>
    </div>
  );
}
