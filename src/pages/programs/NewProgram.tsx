import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useT } from '../../i18n';
import type { Category, Level, Segment } from '../../lib/program';
import { addPrograms, blankProgram, parseFile, readShareCode, saveProgram, typicalItems, type Program } from '../../lib/planner';
import { Segmented } from '../../components/Segmented';
import { pickFile, segName } from './shared';

export function NewProgram() {
  const { t, to } = useT();
  const navigate = useNavigate();
  const [segment, setSegment] = useState<Segment>('fs');
  const [level, setLevel] = useState<Level>('senior');
  const [category, setCategory] = useState<Category>('women');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const create = (typical: boolean) => {
    const p = blankProgram(segment, name.trim() || segName(t, segment), { level, category, items: typical ? typicalItems(segment) : [] });
    saveProgram(p);
    navigate(to(`/programs/${p.id}/`), { replace: true });
  };
  const open = async () => {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    const parsed = parseFile(await f.text());
    if (!parsed?.programs.length) { setError(t('pl.file.bad')); return; }
    const [first] = addPrograms(parsed.programs);
    navigate(to(`/programs/${first.id}/`), { replace: true });
  };

  return (
    <div className="wrap page" style={{ maxWidth: 880 }}>
      <Link className="back" to={to('/programs/')}>‹ {t('pl.myPrograms')}</Link>
      <div className="el-head">
        <h1 className="hero-title" style={{ fontSize: 44 }}>{t('pl.newTitle')}</h1>
        <p className="lede">{t('pl.newLede')}</p>
      </div>
      <div className="panel">
        <label className="field" style={{ maxWidth: 420 }}>
          {t('pl.name')}
          <input value={name} maxLength={80} placeholder={t('pl.namePlaceholder')} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="row" style={{ gap: 24, alignItems: 'flex-start' }}>
          <Segmented label={t('pl.segment')} value={segment} onChange={setSegment} options={(['sp', 'fs', 'show'] as Segment[]).map((s) => ({ value: s, label: segName(t, s) }))} />
          {segment !== 'show' && (
            <>
              <Segmented label={t('pl.level')} value={level} onChange={setLevel} options={[{ value: 'senior', label: t('pl.level.senior') }, { value: 'junior', label: t('pl.level.junior') }]} />
              <Segmented label={t('pl.cat')} value={category} onChange={setCategory} options={[{ value: 'women', label: t('pl.cat.women') }, { value: 'men', label: t('pl.cat.men') }]} />
            </>
          )}
        </div>
        <p className="small muted">{t(('pl.req.' + segment) as 'pl.req.sp')}</p>
      </div>
      <div className="start-grid">
        <button type="button" className="card start-card main" onClick={() => create(true)}>
          <b>{t('pl.start.typical')}</b>
          <span className="small muted">{t('pl.start.typicalHint')}</span>
        </button>
        <button type="button" className="card start-card" onClick={() => create(false)}>
          <b>{t('pl.start.blank')}</b>
          <span className="small muted">{t('pl.start.blankHint')}</span>
        </button>
        <Link className="card start-card" to={to('/programs/import/')} style={{ textDecoration: 'none' }}>
          <b>{t('pl.start.sheet')}</b>
          <span className="small muted">{t('pl.start.sheetHint')}</span>
        </Link>
        <Link className="card start-card" to={to('/programs/library/')} style={{ textDecoration: 'none' }}>
          <b>{t('lib.startCard')}</b>
          <span className="small muted">{t('lib.startHint')}</span>
        </Link>
        <button type="button" className="card start-card" onClick={open}>
          <b>{t('pl.share.open')}</b>
          <span className="small muted">{t('pl.start.fileHint')}</span>
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

/** A program sent as a link: everything after # is the program, packed. Nothing is sent to a server. */
export function OpenShared() {
  const { t, to } = useT();
  const navigate = useNavigate();
  const [state, setState] = useState<{ p: Program | null; done: boolean }>({ p: null, done: false });
  useEffect(() => {
    const code = location.hash.slice(1);
    if (!code) { setState({ p: null, done: true }); return; }
    readShareCode(code).then((p) => setState({ p, done: true }));
  }, []);
  if (!state.done) return <div className="wrap page"><p className="muted">{t('pl.loading')}</p></div>;
  const p = state.p;
  if (!p) {
    return (
      <div className="wrap page">
        <div className="empty card">
          <h1 className="h2">{t('pl.share.badLink')}</h1>
          <Link className="btn" to={to('/programs/')}>{t('pl.backToPrograms')}</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <div className="el-head">
        <span className="kicker">{t('pl.share.received')}</span>
        <h1 className="hero-title" style={{ fontSize: 44 }}>{p.name}</h1>
        <p className="lede">{segName(t, p.segment)} · {t('pl.share.count', { n: p.items.length })}</p>
      </div>
      <div className="panel">
        <ol className="order-list">
          {p.items.map((it) => <li key={it.id}>{it.code}</li>)}
        </ol>
        {p.music && <p className="small muted">{t('pl.share.musicNote', { name: p.music.name })}</p>}
      </div>
      <div className="row">
        <button type="button" className="btn" onClick={() => { const [saved] = addPrograms([p]); history.replaceState(null, '', location.pathname); navigate(to(`/programs/${saved.id}/`), { replace: true }); }}>{t('pl.share.save')}</button>
        <Link className="btn ghost" to={to('/programs/')}>{t('pl.cancel')}</Link>
      </div>
    </div>
  );
}
