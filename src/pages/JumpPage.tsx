import { useMemo, useState } from 'react';
import { mirrorEdge, type Element } from '../data/elements';
import { useT } from '../i18n';
import { baseValue, exists, fmt, goePoints, jumpCode, total, type EdgeCall, type RotationCall } from '../lib/sov';
import { useSettings } from '../lib/settings';
import { edgeName } from '../lib/edges';
import { ElementHeader, Related } from '../components/ElementHeader';
import { GoeGrid, goeNote } from '../components/GoePanel';
import { Errors, PlusGoe } from '../components/GoeLists';
import { Videos } from '../components/Video';
import { Segmented } from '../components/Segmented';
import { SideFigure } from '../components/SideFigure';
import { Jump3D } from '../components/Jump3D';
import { jumpTimeline, type FigureJump } from '../lib/figure';

const ROT_KEYS = ['jump.single', 'jump.double', 'jump.triple', 'jump.quad', 'jump.quint'] as const;

export function JumpPage({ el }: { el: Element }) {
  const { t, tl, lang } = useT();
  const { settings, update } = useSettings();
  const info = el.jump!;
  const isEuler = el.code === 'Eu';
  const isAxel = info.jump === 'A';
  const maxRevs = isAxel ? 4 : 5;
  const [revs, setRevs] = useState(isEuler ? 1 : 3);
  const [edgeCall, setEdgeCall] = useState<EdgeCall>('');
  const [rotCall, setRotCall] = useState<RotationCall>('');
  const [grade, setGrade] = useState(0);
  const [no3d, setNo3d] = useState(false);

  const edgeJump = info.jump === 'F' || info.jump === 'Lz';
  const code = isEuler ? 'Eu' : jumpCode(revs, info.jump, edgeJump ? edgeCall : '', rotCall);
  const valid = exists(code);
  const bv = baseValue(code) ?? 0;
  const goe = goePoints(code, grade) ?? 0;
  const cw = settings.rotation === 'cw';
  const airRevs = isEuler ? 1 : revs + (isAxel ? 0.5 : 0);
  const figJump: FigureJump = isEuler ? 'Eu' : info.jump;
  const timeline = useMemo(() => jumpTimeline(figJump, airRevs), [figJump, airRevs]);

  const facts = [
    { k: t('jump.takeoff'), v: info.takeoff && edgeName(mirrorEdge(info.takeoff, cw), lang) + ' · ' + mirrorEdge(info.takeoff, cw) },
    { k: t('jump.toe'), v: info.toe ? (lang === 'nl' ? (mirrorEdge(info.toeFoot + 'BO', cw)[0] === 'L' ? 'Linker' : 'Rechter') + ' teenijzer' : (mirrorEdge(info.toeFoot + 'BO', cw)[0] === 'L' ? 'Left' : 'Right') + ' toe pick') : t('jump.noToe') },
    { k: t('jump.landing'), v: edgeName(mirrorEdge(info.landing, cw), lang) + ' · ' + mirrorEdge(info.landing, cw) }
  ];

  const rotCalls: { c: RotationCall; label: string }[] = [
    { c: '', label: t('call.none') },
    { c: 'q', label: t('call.q') },
    { c: '<', label: t('call.<') },
    { c: '<<', label: t('call.<<') }
  ];
  const edgeCalls: { c: EdgeCall; label: string }[] = [
    { c: '', label: t('call.none') },
    { c: '!', label: t('call.!') },
    { c: 'e', label: t('call.e') }
  ];
  const callNote = rotCall ? t(('call.' + rotCall + '.body') as 'call.q.body') : edgeCall ? t(('call.' + edgeCall + '.body') as 'call.e.body') : '';

  return (
    <div className="wrap page">
      <ElementHeader el={el} code={isEuler ? 'Eu' : code} kicker={t('cat1.jump') + ' · ' + t(info.toe ? 'jump.kindToe' : 'jump.kindEdge')} />
      <div className="cols">
        <div className="col-main">
          <section className="panel">
            {/* The drawing stays for the Euler and quints, which have no recording to go by, and where 3D cannot run. */}
            {figJump === 'Eu' || revs > 4 || no3d ? (
              <SideFigure
                timeline={timeline}
                cw={cw}
                resetKey={`${figJump}-${airRevs}`}
                label={t('fig.jumpLabel', { name: tl(el.name) })}
              />
            ) : (
              <Jump3D
                jump={figJump}
                turns={revs}
                takeoff={info.takeoff!}
                landing={info.landing}
                toe={!!info.toe}
                rotCall={rotCall}
                edgeCall={edgeJump ? edgeCall : ''}
                cw={cw}
                label={t('j3d.label', { name: tl(el.name) })}
                onFail={() => setNo3d(true)}
              />
            )}
            <Segmented
              label={t('jump.iRotate')}
              value={settings.rotation}
              onChange={(v) => update({ rotation: v })}
              options={[{ value: 'ccw', label: t('jump.ccw') }, { value: 'cw', label: t('jump.cw') }]}
            />
            <span className="small muted">{t('jump.swapNote')}</span>
          </section>
          {!isEuler && (
            <div className="value-card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="seg-label">{t('jump.rotations')}</span>
                <span className="small muted">{t('jump.revs', { n: airRevs })}</span>
              </div>
              <div className="seg" role="group" aria-label={t('jump.rotations')}>
                {Array.from({ length: maxRevs }, (_, i) => i + 1).map((n) => (
                  <button key={n} type="button" aria-pressed={n === revs} onClick={() => setRevs(n)}>
                    {t(ROT_KEYS[n - 1])}
                  </button>
                ))}
              </div>
              {revs === 5 && <p className="small muted">{t('jump.quintNote')}</p>}

              <div className="stack" style={{ gap: 10 }}>
                <span className="seg-label">{t('jump.calls')}</span>
                <div className="calls" role="group" aria-label={t('jump.rotCalls')}>
                  <span className="calls-label" aria-hidden="true">{t('jump.rotCalls')}</span>
                  {rotCalls.map(({ c, label }) => (
                    <button key={'r' + c} type="button" className={'call' + (c === '' ? ' clean' : '')} aria-pressed={rotCall === c} onClick={() => setRotCall(c)}>
                      {c && <b>{c}</b>}{label}
                    </button>
                  ))}
                </div>
                {edgeJump && (
                  <div className="calls" role="group" aria-label={t('jump.edgeCalls')}>
                    <span className="calls-label" aria-hidden="true">{t('jump.edgeCalls')}</span>
                    {edgeCalls.map(({ c, label }) => (
                      <button key={'e' + c} type="button" className={'call' + (c === '' ? ' clean' : '')} aria-pressed={edgeCall === c} onClick={() => setEdgeCall(c)}>
                        {c && <b>{c}</b>}{label}
                      </button>
                    ))}
                  </div>
                )}
                {callNote && <p className="small muted" aria-live="polite">{callNote}</p>}
              </div>

              {valid ? (
                <>
                  <div className="value-big">
                    <div className="stack" style={{ gap: 4 }}>
                      <span className="k">{t('el.baseValue')}</span>
                      <span className="v">{bv.toFixed(2)}</span>
                    </div>
                    <div className="stack" style={{ gap: 4 }}>
                      <span className="k">{t('el.withGoe', { goe: (grade > 0 ? '+' : '') + grade })}</span>
                      <span className="v total">{(total(code, grade) ?? 0).toFixed(2)}</span>
                    </div>
                    <div className="stack" style={{ gap: 4 }}>
                      <span className="k">GOE</span>
                      <span className="v" style={{ fontSize: 28 }}>{fmt(goe, true)}</span>
                    </div>
                  </div>
                  <GoeGrid code={code} grade={grade} onGrade={setGrade} />
                  <p className="small muted">{goeNote(code, false, t)}</p>
                </>
              ) : (
                <p className="error">{t('spin.notExists')}</p>
              )}
            </div>
          )}

          {isEuler && (
            <div className="value-card">
              <div className="value-big">
                <div className="stack" style={{ gap: 4 }}>
                  <span className="k">{t('el.baseValue')}</span>
                  <span className="v">{(baseValue('Eu') ?? 0).toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}


          <div className="fact-grid">
            {facts.map((f) => (
              <div key={f.k} className="fact"><span className="k">{f.k}</span><span className="v">{f.v}</span></div>
            ))}
          </div>

          {!isEuler && (
            <section className="stack">
              <h2 className="h2">{t('el.abbr')}</h2>
              <p className="muted">{Array.from({ length: maxRevs }, (_, i) => `${i + 1}${info.jump}`).join(' · ')}</p>
            </section>
          )}
        </div>

        <aside className="col-side">
          {!isEuler && <PlusGoe group="jump" />}
          {!isEuler && <Errors group="jump" />}
          <Videos videos={el.videos ?? []} />
          <Related ids={el.related} />
          {isEuler && <p className="small muted">{tl(el.summary)}</p>}
        </aside>
      </div>
    </div>
  );
}
