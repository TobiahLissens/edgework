import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useT } from '../../i18n';
import { addPrograms, download, fileName, getProgram, parseFile, programFile, saveProgram, shareCode, usePrograms, type Program } from '../../lib/planner';
import type { Segment } from '../../lib/program';
import { Segmented } from '../../components/Segmented';
import { ICON, Ico, Popover, pickFile, segName, useWide, type Change } from './shared';
import { ListView } from './ListView';
import { MusicView } from './MusicView';
import { RinkView } from './RinkView';
import { VisualiseView } from './VisualiseView';
import { BASENAME } from '../../App';

export type View = 'list' | 'music' | 'rink' | 'visualise';
const VIEWS: View[] = ['list', 'music', 'rink', 'visualise'];
const WIDE_ONLY: View[] = ['music', 'rink'];

/** Undo history for one program, kept while the editor is open. */
function useHistory(initial: Program) {
  const [state, setState] = useState({ past: [] as Program[], now: initial, future: [] as Program[], tag: '' });
  const change: Change = useCallback((fn, coalesce) => {
    setState((s) => {
      const next = fn(s.now);
      if (next === s.now) return s;
      // Typing in one field or dragging one thing counts as one step.
      const same = !!coalesce && coalesce === s.tag;
      return { past: same ? s.past : [...s.past.slice(-80), s.now], now: next, future: [], tag: coalesce ?? '' };
    });
  }, []);
  const undo = () => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1], future: [s.now, ...s.future], tag: '' } : s));
  const redo = () => setState((s) => (s.future.length ? { past: [...s.past, s.now], now: s.future[0], future: s.future.slice(1), tag: '' } : s));
  return { p: state.now, change, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

export function ProgramEditor() {
  const { id = '', view: rawView } = useParams();
  const { t, to } = useT();
  usePrograms(); // re-read when another tab changes the programs
  const program = getProgram(id);
  if (!program) {
    return (
      <div className="wrap page">
        <div className="empty card">
          <h1 className="h2">{t('pl.notFound')}</h1>
          <Link className="btn" to={to('/programs/')}>{t('pl.backToPrograms')}</Link>
        </div>
      </div>
    );
  }
  const view = (VIEWS as string[]).includes(rawView ?? '') ? (rawView as View) : 'list';
  return <Editor key={program.id} initial={program} view={view} />;
}

function Editor({ initial, view }: { initial: Program; view: View }) {
  const { t, to } = useT();
  const navigate = useNavigate();
  const wide = useWide();
  const { p, change, undo, redo, canUndo, canRedo } = useHistory(initial);
  const [toast, setToast] = useState({ msg: '', undo: false });
  const toastTimer = useRef(0);
  const say = (msg: string, undoable = false) => {
    setToast({ msg, undo: undoable });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast({ msg: '', undo: false }), 4000);
  };

  // Save every change; the list of programs updates with it.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    saveProgram(p);
  }, [p]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const base = `/programs/${p.id}/`;
  const viewPath = (v: View) => to(v === 'list' ? base : base + v + '/');
  const shown: View = !wide && WIDE_ONLY.includes(view) ? 'list' : view;

  const setSegment = (s: Segment) => change((q) => ({ ...q, segment: s, rules: s !== 'show' }));

  const copyLink = async () => {
    const code = await shareCode(p);
    const url = `${location.origin}${BASENAME}${to('/programs/open/')}#${code}`;
    try {
      await navigator.clipboard.writeText(url);
      say(t('pl.share.copied'));
    } catch {
      window.prompt(t('pl.share.copyPrompt'), url);
    }
  };
  const openFile = async () => {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    const parsed = parseFile(await f.text());
    if (!parsed?.programs.length) { say(t('pl.file.bad')); return; }
    const [first] = addPrograms(parsed.programs);
    navigate(to(`/programs/${first.id}/`));
  };

  const views = useMemo(() => VIEWS.map((v) => ({ v, off: !wide && WIDE_ONLY.includes(v) })), [wide]);

  return (
    <div className="wrap page planner">
      <div className="pl-head">
        <Link className="back" to={to('/programs/')}>‹ {t('pl.myPrograms')}</Link>
        <label className="sr-only" htmlFor="pl-name">{t('pl.name')}</label>
        <input id="pl-name" className="pl-name" value={p.name} maxLength={80} onChange={(e) => change((q) => ({ ...q, name: e.target.value }), 'name')} />
        <div className="pl-bar">
          <nav className="pl-views" aria-label={t('pl.views')}>
            {views.map(({ v, off }) =>
              off ? (
                <span key={v} className="pl-view off" aria-disabled="true" title={t('pl.wideOnly')}>{t(('pl.view.' + v) as 'pl.view.list')}</span>
              ) : (
                <Link key={v} className={'pl-view' + (shown === v ? ' on' : '')} aria-current={shown === v ? 'page' : undefined} to={viewPath(v)} replace>
                  {t(('pl.view.' + v) as 'pl.view.list')}
                </Link>
              )
            )}
          </nav>
          <div className="seg pl-seg" role="group" aria-label={t('pl.segment')}>
            {(['sp', 'fs', 'show'] as Segment[]).map((s) => (
              <button key={s} type="button" aria-pressed={p.segment === s} onClick={() => setSegment(s)}>{segName(t, s)}</button>
            ))}
          </div>
          <div className="row pl-tools">
            <Popover label={t('pl.cat.label')} button={<>{p.segment === 'show' ? t('pl.cat.show') : `${t(('pl.level.' + p.level) as 'pl.level.senior')} · ${t(('pl.cat.' + p.category) as 'pl.cat.women')}`} ▾</>}>
              {() => (
                <div className="stack" style={{ gap: 16, minWidth: 260 }}>
                  <Segmented label={t('pl.level')} value={p.level} onChange={(v) => change((q) => ({ ...q, level: v }))} options={[{ value: 'senior', label: t('pl.level.senior') }, { value: 'junior', label: t('pl.level.junior') }]} />
                  <Segmented label={t('pl.cat')} value={p.category} onChange={(v) => change((q) => ({ ...q, category: v }))} options={[{ value: 'women', label: t('pl.cat.women') }, { value: 'men', label: t('pl.cat.men') }]} />
                  <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                    <div className="stack" style={{ gap: 2 }}>
                      <span className="t" id="rules-label" style={{ fontWeight: 700 }}>{t('calc.rules')}</span>
                      <span className="small muted">{p.segment === 'show' ? t('pl.rules.showOff') : t('pl.rules.hint')}</span>
                    </div>
                    <button type="button" role="switch" className="toggle" aria-checked={p.rules && p.segment !== 'show'} disabled={p.segment === 'show'} aria-labelledby="rules-label" onClick={() => change((q) => ({ ...q, rules: !q.rules }))} />
                  </div>
                </div>
              )}
            </Popover>
            <button type="button" className="icon-btn" onClick={undo} disabled={!canUndo} aria-label={t('pl.undo')} title={t('pl.undo') + ' (Ctrl+Z)'}><Ico d={ICON.undo} /></button>
            <button type="button" className="icon-btn" onClick={redo} disabled={!canRedo} aria-label={t('pl.redo')} title={t('pl.redo') + ' (Ctrl+Shift+Z)'}><Ico d={ICON.redo} /></button>
            <Popover label={t('pl.share')} button={<><Ico d={ICON.share} size={16} /> {t('pl.share')} ▾</>}>
              {(close) => (
                <div className="menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => { close(); copyLink(); }}>{t('pl.share.link')}</button>
                  <button type="button" role="menuitem" onClick={() => { close(); download(programFile(p), fileName(p.name)); }}>{t('pl.share.download')}</button>
                  <Link role="menuitem" to={to(base + 'sheet/')} onClick={close}>{t('pl.share.print')}</Link>
                  <button type="button" role="menuitem" onClick={() => { close(); openFile(); }}>{t('pl.share.open')}</button>
                  <p className="small muted menu-note">{t('pl.share.note')}</p>
                </div>
              )}
            </Popover>
          </div>
        </div>
        {!wide && <p className="small muted">{t('pl.wideOnly')}</p>}
      </div>
      {shown === 'list' && <ListView p={p} change={change} say={say} />}
      {shown === 'music' && <MusicView p={p} change={change} say={say} />}
      {shown === 'rink' && <RinkView p={p} change={change} />}
      {shown === 'visualise' && <VisualiseView p={p} />}
      <div className="toast" role="status" aria-live="polite">
        {toast.msg && (
          <span>
            {toast.msg}
            {toast.undo && canUndo && <button type="button" onClick={() => { undo(); setToast({ msg: '', undo: false }); }}>{t('pl.undo')}</button>}
          </span>
        )}
      </div>
    </div>
  );
}
