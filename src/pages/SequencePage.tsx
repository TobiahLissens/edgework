import { useState } from 'react';
import type { Element } from '../data/elements';
import { useT } from '../i18n';
import type { Level } from '../lib/sov';
import { STSQ_FEATURES } from '../data/goe';
import { ElementHeader, Related } from '../components/ElementHeader';
import { Errors, PlusGoe } from '../components/GoeLists';
import { Videos } from '../components/Video';
import { LevelPicker, ValueBlock } from './SpinPage';

export function SequencePage({ el }: { el: Element }) {
  const { t, tl } = useT();
  const seq = el.sequence!;
  const [level, setLevel] = useState<Level>('4');
  const [grade, setGrade] = useState(0);
  const code = seq.levels ? seq.base + level : seq.base + '1';
  const choreo = seq.base !== 'StSq';
  const group = seq.base === 'StSq' ? 'stsq' : seq.base === 'ChSq' ? 'chsq' : 'chsp';

  return (
    <div className="wrap page">
      <ElementHeader el={el} code={code} />
      <div className="cols">
        <div className="col-main">
          <div className="value-card">
            {seq.levels && <LevelPicker level={level} setLevel={setLevel} />}
            <ValueBlock code={code} grade={grade} setGrade={setGrade} choreo={choreo} />
          </div>
          {seq.base === 'StSq' && (
            <section className="stack">
              <h2 className="h2">{t('seq.levels')}</h2>
              <ol className="list">
                {STSQ_FEATURES.map((f, i) => <li key={i}><span className="dot">{i + 1}</span><span>{tl(f)}</span></li>)}
              </ol>
            </section>
          )}
        </div>
        <aside className="col-side">
          <PlusGoe group={group} />
          <Errors group={seq.base === 'StSq' ? 'steps' : 'choreo'} />
          <Videos videos={el.videos ?? []} />
          <Related ids={el.related} />
        </aside>
      </div>
    </div>
  );
}
