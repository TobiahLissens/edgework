import { useMemo, useState } from 'react';
import type { Element } from '../data/elements';
import { useT } from '../i18n';
import { baseValue, exists, fmt, goePoints, LEVELS, spinCode, total, type Level } from '../lib/sov';
import { useSettings } from '../lib/settings';
import { ElementHeader, Related } from '../components/ElementHeader';
import { GoeGrid, goeNote } from '../components/GoePanel';
import { Errors, PlusGoe } from '../components/GoeLists';
import { Videos } from '../components/Video';
import { SideFigure } from '../components/SideFigure';
import { spinTimeline } from '../lib/figure';

export function ValueBlock({ code, grade, setGrade, choreo = false }: { code: string; grade: number; setGrade: (g: number) => void; choreo?: boolean }) {
  const { t } = useT();
  const bv = baseValue(code) ?? 0;
  return (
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
          <span className="v" style={{ fontSize: 28 }}>{fmt(goePoints(code, grade) ?? 0, true)}</span>
        </div>
      </div>
      <GoeGrid code={code} grade={grade} onGrade={setGrade} />
      <p className="small muted">{goeNote(code, choreo, t)}</p>
    </>
  );
}

export function LevelPicker({ level, setLevel }: { level: Level; setLevel: (l: Level) => void }) {
  const { t } = useT();
  return (
    <div className="seg-wrap">
      <span className="seg-label">{t('spin.level')}</span>
      <div className="seg" role="group" aria-label={t('spin.level')}>
        {LEVELS.map((lv) => (
          <button key={lv} type="button" aria-pressed={lv === level} onClick={() => setLevel(lv)}>
            {lv === 'B' ? t('spin.levelB') : lv}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ label, on, set, disabled }: { label: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" className="chip" aria-pressed={on} disabled={disabled} onClick={() => set(!on)}>
      <span aria-hidden="true">{on ? '✓' : '+'}</span>{label}
    </button>
  );
}

export function SpinPage({ el }: { el: Element }) {
  const { t, tl } = useT();
  const { settings } = useSettings();
  const s = el.spin!;
  const [flying, setFlying] = useState(false);
  const [changeFoot, setChangeFoot] = useState(s.position === 'Co');
  const [level, setLevel] = useState<Level>('4');
  const [grade, setGrade] = useState(0);
  const code = spinCode(s.position, { flying, changeFoot }, level);
  const valid = exists(code);
  const timeline = useMemo(() => spinTimeline(s.position, flying, changeFoot), [s.position, flying, changeFoot]);

  return (
    <div className="wrap page">
      <ElementHeader el={el} code={code} />
      <div className="cols">
        <div className="col-main">
          <div className="value-card">
            <div className="row">
              {s.flying && <Toggle label={t('spin.flying') + ' (F)'} on={flying} set={setFlying} />}
              {s.changeFoot && <Toggle label={t('spin.changeFoot') + ' (C)'} on={changeFoot} set={setChangeFoot} />}
            </div>
            <LevelPicker level={level} setLevel={setLevel} />
            {valid ? <ValueBlock code={code} grade={grade} setGrade={setGrade} /> : <p className="error">{t('spin.notExists')}</p>}
          </div>
          <section className="panel">
            <SideFigure
              timeline={timeline}
              cw={settings.rotation === 'cw'}
              resetKey={code}
              label={t('fig.spinLabel', { name: tl(el.name) })}
            />
          </section>
          <div className="fact-grid">
            <div className="fact"><span className="k">{t('spin.foot')}</span><span className="v">{settings.rotation === 'cw' ? t('spin.footCw') : t('spin.footCcw')}</span></div>
            <div className="fact"><span className="k">{t('el.code')}</span><span className="v">{code}</span></div>
          </div>
          <section className="stack">
            <h2 className="h2">{t('spin.features')}</h2>
            <p className="muted">{t('spin.featuresBody')}</p>
          </section>
        </div>
        <aside className="col-side">
          <PlusGoe group="spin" />
          <Errors group="spin" />
          <Videos videos={el.videos ?? []} />
          <Related ids={el.related} />
        </aside>
      </div>
    </div>
  );
}
