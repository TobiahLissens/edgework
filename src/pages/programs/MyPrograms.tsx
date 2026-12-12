import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useT } from '../../i18n';
import { copyMusic, deleteMusic } from '../../lib/music';
import { clock, score, totals } from '../../lib/program';
import {
  addPrograms, backupFile, deleteProgram, download, fileName, lastBackup, markBackup, parseFile, programFile, programLength,
  restorePrograms, saveProgram, uid, usePrograms, type Program
} from '../../lib/planner';
import { ICON, Ico, Popover, colourOf, pickFile, relTime, segName } from './shared';

type Filter = 'all' | 'sp' | 'fs' | 'show';

function tes(p: Program): number {
  return totals(p.items.filter((i) => !i.free).map(score), p.segment).tes;
}

/** Elements a complete program has: short 7, free 12 (7 jump elements, 3 spins, 2 sequences). */
const FULL: Record<string, number> = { sp: 7, fs: 12 };

/** One block per element in order, height by points; pale blocks for elements still missing. */
function ValueStrip({ p }: { p: Program }) {
  const scored = p.items.filter((i) => !i.free).map(score);
  const tot = totals(scored, p.segment);
  let k = 0;
  const pts = p.items.map((it) => (it.free ? null : tot.points[k++]));
  const max = Math.max(1, ...pts.map((v) => v ?? 0));
  const missing = p.rules && FULL[p.segment] ? Math.max(0, FULL[p.segment] - scored.length) : 0;
  if (!p.items.length && !missing) return null;
  return (
    <div className="vstrip" aria-hidden="true">
      {p.items.map((it, i) => (
        <i key={it.id} className={it.free ? 'move' : ''} style={{ height: it.free ? 10 : Math.max(6, ((pts[i] ?? 0) / max) * 24), ['--k' as string]: colourOf(it) }} />
      ))}
      {Array.from({ length: missing }, (_, i) => <i key={'m' + i} className="missing" style={{ height: 10 }} />)}
    </div>
  );
}

export function MyPrograms() {
  const { t, to } = useT();
  const navigate = useNavigate();
  const programs = usePrograms();
  const [filter, setFilter] = useState<Filter>('all');
  const [msg, setMsg] = useState('');
  const [backupAt, setBackupAt] = useState(lastBackup);
  const shown = useMemo(() => programs.filter((p) => filter === 'all' || p.segment === filter), [programs, filter]);

  const openFile = async () => {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    const parsed = parseFile(await f.text());
    if (!parsed?.programs.length) { setMsg(t('pl.file.bad')); return; }
    if (parsed.backup) {
      restorePrograms(parsed.programs);
      setMsg(t('pl.backup.restored', { n: parsed.programs.length }));
    } else {
      const [first] = addPrograms(parsed.programs);
      navigate(to(`/programs/${first.id}/`));
    }
  };
  const backup = () => {
    download(backupFile(programs), fileName('edgework-backup-' + new Date().toISOString().slice(0, 10), '.json'));
    markBackup();
    setBackupAt(Date.now());
  };
  const duplicate = (p: Program) => {
    const copy = { ...p, id: uid(), name: t('pl.copyOf', { name: p.name }), created: Date.now() };
    saveProgram(copy);
    copyMusic(p.id, copy.id);
  };
  const remove = (p: Program) => {
    if (!window.confirm(t('pl.confirmDelete', { name: p.name }))) return;
    deleteProgram(p.id);
    deleteMusic(p.id);
  };

  return (
    <div className="wrap page">
      <div className="el-head">
        <span className="kicker">{t('pl.kicker')}</span>
        <h1 className="hero-title">{t('pl.title1')}<em style={{ color: 'var(--ice)' }}>{t('pl.title2')}</em></h1>
        <p className="lede">{t('pl.lede')}</p>
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="filters" role="group" aria-label={t('pl.filter')}>
          {(['all', 'sp', 'fs', 'show'] as Filter[]).map((f) => (
            <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'all' ? t('pl.all') : segName(t, f)}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn ghost" onClick={openFile}>{t('pl.share.open')}</button>
          <Link className="btn" to={to('/programs/new/')}><Ico d={ICON.plus} /> {t('pl.new')}</Link>
        </div>
      </div>
      {msg && <p className="small" role="status">{msg}</p>}

      {programs.length === 0 ? (
        <div className="empty card">
          <h2 className="h2">{t('pl.none')}</h2>
          <p className="muted">{t('pl.noneHint')}</p>
          <Link className="btn" to={to('/programs/new/')}>{t('pl.new')}</Link>
        </div>
      ) : (
        <div className="prog-grid">
          {shown.map((p) => (
            <div key={p.id} className="card prog-card">
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                  <Link className="prog-name" to={to(`/programs/${p.id}/`)}>{p.name}</Link>
                  <span className="row" style={{ gap: 6 }}>
                    {p.segment !== 'show' && <span className="tag">{t(('pl.level.' + p.level) as 'pl.level.senior')} · {t(('pl.cat.' + p.category) as 'pl.cat.women')}</span>}
                    <span className="tag">{segName(t, p.segment)}</span>
                    {p.rules && FULL[p.segment] && p.items.filter((i) => !i.free).length < FULL[p.segment] && <span className="tag bad">{t('pl.unfinished')}</span>}
                  </span>
                </div>
                <Popover label={t('pl.actions', { name: p.name })} button={<Ico d={ICON.more} />} className="icon-btn">
                  {(close) => (
                    <div className="menu" role="menu">
                      <Link role="menuitem" to={to(`/programs/${p.id}/`)} onClick={close}>{t('pl.open')}</Link>
                      <button type="button" role="menuitem" onClick={() => { close(); const n = window.prompt(t('pl.rename'), p.name)?.trim(); if (n) saveProgram({ ...p, name: n.slice(0, 80) }); }}>{t('pl.rename')}</button>
                      <button type="button" role="menuitem" onClick={() => { close(); duplicate(p); }}>{t('pl.duplicate')}</button>
                      <button type="button" role="menuitem" onClick={() => { close(); download(programFile(p), fileName(p.name)); }}>{t('pl.share.download')}</button>
                      <Link role="menuitem" to={to(`/programs/${p.id}/sheet/`)} onClick={close}>{t('pl.share.print')}</Link>
                      <button type="button" role="menuitem" className="danger" onClick={() => { close(); remove(p); }}>{t('pl.delete')}</button>
                    </div>
                  )}
                </Popover>
              </div>
              <ValueStrip p={p} />
              <div className="prog-stats">
                {p.segment === 'show' ? (
                  <span><b>{clock(programLength(p))}</b> {t('pl.showLength')}</span>
                ) : (
                  <span><b>{tes(p).toFixed(2)}</b> {t('pl.planned')}</span>
                )}
                <span>{p.rules && FULL[p.segment] && p.items.filter((i) => !i.free).length < FULL[p.segment]
                  ? t('pl.ofElements', { n: p.items.filter((i) => !i.free).length, m: FULL[p.segment] })
                  : <><b>{p.items.length}</b> {t('pl.elements')}</>}</span>
              </div>
              <div className="small muted row" style={{ gap: 6 }}>
                <Ico d={ICON.music} size={14} />
                <span className="ellipsis">{p.music ? p.music.name : t('pl.noMusic')}</span>
              </div>
              <span className="small muted">{t('pl.edited', { when: relTime(t, p.updated) })}</span>
            </div>
          ))}
        </div>
      )}

      <div className="card backup-bar">
        <div className="stack" style={{ gap: 2 }}>
          <b>{t('pl.backup.title')}</b>
          <span className="small muted">
            {backupAt ? t('pl.backup.last', { when: relTime(t, backupAt) }) : t('pl.backup.never')} {t('pl.backup.why')}
          </span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn ghost small-btn" onClick={backup} disabled={!programs.length}>{t('pl.backup.download')}</button>
          <button type="button" className="btn ghost small-btn" onClick={openFile}>{t('pl.backup.restore')}</button>
        </div>
      </div>
    </div>
  );
}
