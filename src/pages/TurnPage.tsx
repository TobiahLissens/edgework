import { useMemo, useState } from 'react';
import type { Element } from '../data/elements';
import { VARIANT_VIDEOS } from '../data/videos';
import { useT } from '../i18n';
import { exitOf, type Dir, type Edge, type Foot } from '../lib/anim';
import { edgeName } from '../lib/edges';
import { ElementHeader, Related } from '../components/ElementHeader';
import { Segmented } from '../components/Segmented';
import { BladeAnimation } from '../components/BladeAnimation';
import { Videos } from '../components/Video';
import { LoopTracing, type TwizzleRevs } from '../components/LoopTracing';
import { SideFigure } from '../components/SideFigure';
import { turnSense, turnTimeline } from '../lib/figure';

export function VariantPickers({ foot, dir, edge, setFoot, setDir, setEdge, footLabel }: {
  foot: Foot; dir: Dir; edge: Edge;
  setFoot: (f: Foot) => void; setDir: (d: Dir) => void; setEdge: (e: Edge) => void;
  footLabel?: string;
}) {
  const { t } = useT();
  return (
    <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
      <Segmented label={footLabel ?? t('turn.foot')} value={foot} onChange={setFoot} options={[{ value: 'L', label: t('turn.left') }, { value: 'R', label: t('turn.right') }]} />
      <Segmented label={t('turn.direction')} value={dir} onChange={setDir} options={[{ value: 'F', label: t('turn.forward') }, { value: 'B', label: t('turn.backward') }]} />
      <Segmented label={t('turn.edge')} value={edge} onChange={setEdge} options={[{ value: 'O', label: t('turn.outside') }, { value: 'I', label: t('turn.inside') }]} />
    </div>
  );
}

/** The side-view figure for turns is hidden for now; flip to show it again. */
const SHOW_TURN_FIGURE = false;

const RULES = {
  three: { edge: 'turn.edgeChanges', rot: 'turn.with', circle: 'turn.same' },
  bracket: { edge: 'turn.edgeChanges', rot: 'turn.against', circle: 'turn.same' },
  rocker: { edge: 'turn.edgeStays', rot: 'turn.with', circle: 'turn.switch' },
  counter: { edge: 'turn.edgeStays', rot: 'turn.against', circle: 'turn.switch' }
} as const;

export function TurnPage({ el }: { el: Element }) {
  const { t, tl, lang } = useT();
  const kind = el.turn!.kind;
  const [foot, setFoot] = useState<Foot>('R');
  const [dir, setDir] = useState<Dir>('F');
  const [edge, setEdge] = useState<Edge>('O');
  const entryCode = foot + dir + edge;
  const animated = kind === 'three' || kind === 'bracket' || kind === 'rocker' || kind === 'counter';
  const exit = animated ? exitOf(kind, foot, dir, edge) : kind === 'loop' ? { foot, dir, edge } : null;
  const exitCode = exit ? exit.foot + exit.dir + exit.edge : '';
  const variant = `${tl(el.name)} · ${edgeName(entryCode, lang)}`;
  const video = VARIANT_VIDEOS[`${kind}-${dir}-${edge}`];
  const code = kind === 'three' ? entryCode + '3' : `${entryCode} ${el.code}`;
  const [revs, setRevs] = useState<TwizzleRevs>('3');
  const sense = turnSense(kind, foot, dir, edge);
  const timeline = useMemo(() => turnTimeline(kind, sense.foot, dir, edge, Number(revs)), [kind, sense.foot, dir, edge, revs]);

  return (
    <div className="wrap page">
      <ElementHeader el={el} code={code} kicker={t('cat1.turn') + ' · 1 ' + (lang === 'nl' ? 'voet' : 'foot')} />
      <div className="cols">
        <div className="col-main">
          <VariantPickers foot={foot} dir={dir} edge={edge} setFoot={setFoot} setDir={setDir} setEdge={setEdge} />
          <section className="panel">
            <span style={{ fontFamily: 'var(--display)', fontStyle: 'italic', fontWeight: 700, fontSize: 24, color: 'var(--rose)' }}>{variant}</span>
            {animated ? (
              <BladeAnimation kind={kind} foot={foot} dir={dir} edge={edge} variantLabel={variant} />
            ) : (
              <LoopTracing kind={kind === 'twizzle' ? 'twizzle' : 'loop'} foot={foot} variantLabel={variant} revs={revs} setRevs={setRevs} />
            )}
          </section>
          {SHOW_TURN_FIGURE && <section className="panel">
            <SideFigure
              timeline={timeline}
              cw={sense.cw}
              resetKey={`${kind}-${entryCode}-${revs}`}
              label={t('fig.turnLabel', { name: variant })}
              note={t('fig.turnNote')}
            />
          </section>}
          <div className="fact-grid">
            <div className="fact"><span className="k">{t('turn.entry')}</span><span className="v">{entryCode} · {edgeName(entryCode, lang, false)}</span></div>
            {exit && <div className="fact"><span className="k">{t('turn.exit')}</span><span className="v">{exitCode} · {edgeName(exitCode, lang, false)}</span></div>}
            {animated && (
              <>
                <div className="fact"><span className="k">{t('turn.rotation')}</span><span className="v">{t(RULES[kind].rot)}</span></div>
                <div className="fact"><span className="k">{t('turn.circle')}</span><span className="v">{t(RULES[kind].circle)}</span></div>
              </>
            )}
          </div>
          <div className="card" style={{ padding: 18 }}>
            <strong>{t('el.notScored')}</strong>
            <p className="small muted" style={{ marginTop: 6 }}>{t('el.notScoredBody')}</p>
          </div>
        </div>
        <aside className="col-side">
          <section className="stack">
            <h2 className="h2">{t('turn.compare')}</h2>
            <div className="scroll-x">
              <table className="tt" style={{ minWidth: 400 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '22%' }}>{t('turn.colTurn')}</th>
                    <th scope="col" style={{ width: '26%' }}>{t('turn.colEdge')}</th>
                    <th scope="col" style={{ width: '26%' }}>{t('turn.colRot')}</th>
                    <th scope="col" style={{ width: '26%' }}>{t('turn.colCircle')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(Object.keys(RULES) as (keyof typeof RULES)[]).map((k) => {
                    const on = k === kind;
                    const names = { three: { en: 'Three turn', nl: 'Drie' }, bracket: { en: 'Bracket', nl: 'Bracket' }, rocker: { en: 'Rocker', nl: 'Rocker' }, counter: { en: 'Counter', nl: 'Counter' } };
                    const style = on ? { fontWeight: 700 } : undefined;
                    return (
                      <tr key={k}>
                        <th scope="row" style={{ fontWeight: 700, color: on ? 'var(--ice)' : undefined }}>{tl(names[k])}</th>
                        <td style={style}>{t(RULES[k].edge)}</td>
                        <td style={style}>{t(RULES[k].rot)}</td>
                        <td style={style}>{t(k === 'rocker' || k === 'counter' ? 'turn.switchCircle' : 'turn.sameCircle')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="small muted">{t('turn.compareNote')}</p>
          </section>
          <Videos videos={video ? [video] : el.videos ?? []} />
          <Related ids={el.related} />
        </aside>
      </div>
    </div>
  );
}
