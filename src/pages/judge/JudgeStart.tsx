import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useT } from '../../i18n';
import type { Category, Segment } from '../../lib/program';
import { score } from '../../lib/program';
import { planCode } from '../../lib/protocol';
import { elementMatches, properName } from '../../lib/library';
import { cleanCode, isTimed, sheetKey } from '../../lib/judge';
import { clearLibCache } from '../../lib/libraryLoad';
import { KIND_COLOUR, segName } from '../programs/shared';
import { clearReports, clock, loadJudgeBest, loadReports, playable, reportText, useJudgeables, type Judgeable, type Playable } from './data';
import { loadResults } from './AutoTime';

const AS_MEANT = { clean: true, fewerRevs: false, levelCap: false, keepGoe: false };
export const colourOf = (code: string) => KIND_COLOUR[score({ code: planCode(cleanCode(code), AS_MEANT), grade: 0 }).kind] ?? 'var(--muted)';
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const PAGE = 40;

function DiceIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function JudgeStart() {
  const { t, to } = useT();
  const [params, setParams] = useSearchParams();
  const set = (next: Record<string, string | undefined>) =>
    setParams((old) => {
      const p = new URLSearchParams(old);
      for (const [k, v] of Object.entries(next)) if (v) p.set(k, v); else p.delete(k);
      return p;
    }, { replace: true });
  const [retry, setRetry] = useState(0);
  const all = useJudgeables(retry);
  const [draw, setDraw] = useState(() => Math.random());
  const [shown, setShown] = useState(PAGE);
  const best = useMemo(loadJudgeBest, []);
  const detail = useRef<HTMLElement>(null);

  const q = params.get('q') ?? '';
  const [draft, setDraft] = useState(q);
  const list: Playable[] = all.kind === 'ok' ? all.data.filter(playable) : [];
  if (params.get('timing') === '1' && all.kind === 'ok') return <TimingList all={all.data} />;
  const seasons = [...new Set(list.map((j) => j.season))].sort().reverse();
  const seasonId = seasons.includes(params.get('season') ?? '') ? params.get('season')! : seasons[0];
  const ev = params.get('event') ?? undefined;
  const cat = (params.get('cat') as Category | null) ?? undefined;
  const seg = (params.get('seg') as Segment | null) ?? undefined;
  const noBox = params.get('clean') === '1';
  const events = [...new Map(list.filter((j) => j.season === seasonId).map((j) => [j.event.id, j.event])).values()];
  const words = fold(q).trim().split(/\s+/).filter(Boolean);
  const hit = (code: string) => words.some((w) => elementMatches(cleanCode(code), w));

  const results = list.filter((j) =>
    j.season === seasonId && (!ev || j.event.id === ev) && (!cat || j.sheet.category === cat) && (!seg || j.sheet.segment === seg) &&
    (!noBox || j.video.box === false) &&
    words.every((w) => fold(j.p.name).includes(w) || j.p.nat.toLowerCase() === w || j.p.els.some((e) => elementMatches(cleanCode(e[0]), w)))
  );
  // The suggestion ignores the filters: any program with a video.
  const suggested = list.length ? list[Math.floor(draw * list.length) % list.length] : undefined;
  const picked = list.find((j) => j.key === params.get('p'));

  const where = (j: Judgeable) =>
    [j.event.name, j.sheet.category && t(('pl.cat.' + j.sheet.category) as 'pl.cat.men'), j.sheet.segment && segName(t, j.sheet.segment)].filter(Boolean).join(' · ');
  const go = (j: Judgeable) => to(`/games/judge/${j.key}/`);
  const videoKind = (j: Playable) => (j.video.box === false ? t('jg.clean') : t('jg.box')) + ' · ' + (isTimed(j.video, j.p.els.length) ? t('jg.timed') : t('jg.untimed'));

  const chip = (k: string, value: string | undefined, label: string) => (
    <button key={k + label} type="button" className="chip lib-chip" aria-pressed={params.get(k) === (value ?? null) || (!value && !params.get(k))} onClick={() => set({ [k]: value, p: undefined })}>{label}</button>
  );

  const strip = (j: Judgeable) => (
    <span className="lib-strip" aria-hidden="true">
      {j.p.els.map((e, i) => <i key={i} className={hit(e[0]) ? 'hit' : ''} style={{ background: colourOf(e[0]) }} title={cleanCode(e[0])} />)}
    </span>
  );

  const summary = (j: Playable, big: boolean) => (
    <div className="stack" style={{ gap: 6 }}>
      <span className="prog-kind">{where(j)}</span>
      <h2 className={big ? 'lib-name' : 'h2'} style={{ margin: 0 }}>{properName(j.p.name)} <span className="muted" style={{ fontSize: big ? 18 : 15 }}>{j.p.nat}</span></h2>
      <span className="small muted">{t('jg.elements', { n: j.p.els.length })} · {videoKind(j)}</span>
      {strip(j)}
    </div>
  );

  return (
    <div className="wrap page">
      <div className="el-head">
        <span className="kicker">{t('games.kicker')}</span>
        <h1 className="hero-title">{t('jg.title')}</h1>
        <p className="lede">{t('jg.lede')}</p>
      </div>

      {all.kind === 'loading' && <p className="muted" role="status">{t('lib.loading')}</p>}
      {all.kind === 'error' && (
        <div className="stack">
          <p className="error" role="alert">{t('lib.failed')}</p>
          <button type="button" className="btn ghost" onClick={() => { clearLibCache(); setRetry((n) => n + 1); }}>{t('lib.retry')}</button>
        </div>
      )}
      {all.kind === 'ok' && !list.length && <div className="empty card"><h2 className="h2">{t('jg.empty')}</h2></div>}

      {suggested && (
        <section className="card jg-suggest" aria-labelledby="jg-sug">
          <div className="stack" style={{ gap: 10, minWidth: 0 }}>
            <span className="kicker" id="jg-sug">{t('jg.suggested')}</span>
            {summary(suggested, true)}
            <span className="small muted">{t('jg.drawnFrom', { n: list.length })}</span>
          </div>
          <div className="jg-suggest-go">
            <button type="button" className="btn ghost" onClick={() => {
              const cur = Math.floor(draw * list.length) % list.length;
              let n = Math.floor(Math.random() * (list.length - 1));
              if (n >= cur) n++;
              setDraw((n + 0.5) / list.length);
            }} disabled={list.length < 2}>
              <DiceIcon />{t('jg.draw')}
            </button>
            <Link className="btn" to={go(suggested)}>{t('jg.start')} →</Link>
          </div>
        </section>
      )}

      {list.length > 0 && (
        <>
          <div className="stack lib-tools" style={{ gap: 12 }}>
            <label className="search">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              <span className="sr-only">{t('jg.searchLabel')}</span>
              <input type="search" value={draft} placeholder={t('jg.search')} autoComplete="off"
                onChange={(e) => { setDraft(e.target.value); set({ q: e.target.value || undefined }); setShown(PAGE); }} />
            </label>
            <div className="filters">
              {seasons.length > 1 && (
                <label className="lib-select">
                  <span className="sr-only">{t('lib.season')}</span>
                  <select value={seasonId} onChange={(e) => set({ season: e.target.value, event: undefined, p: undefined })}>
                    {seasons.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
              )}
              <label className="lib-select">
                <span className="sr-only">{t('lib.event')}</span>
                <select value={ev ?? ''} onChange={(e) => set({ event: e.target.value || undefined, p: undefined })}>
                  <option value="">{t('lib.allEvents')}</option>
                  {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </label>
              <span className="lib-sep" aria-hidden="true" />
              <div className="filters" role="group" aria-label={t('pl.cat')}>
                {chip('cat', undefined, t('lib.all'))}
                {chip('cat', 'women', t('pl.cat.women'))}
                {chip('cat', 'men', t('pl.cat.men'))}
              </div>
              <span className="lib-sep" aria-hidden="true" />
              <div className="filters" role="group" aria-label={t('pl.segment')}>
                {chip('seg', undefined, t('lib.all') + ' ')}
                {chip('seg', 'sp', segName(t, 'sp'))}
                {chip('seg', 'fs', segName(t, 'fs'))}
              </div>
              <span className="lib-sep" aria-hidden="true" />
              <button type="button" className="chip lib-chip" aria-pressed={noBox} onClick={() => set({ clean: noBox ? undefined : '1', p: undefined })}>{t('jg.noBox')}</button>
            </div>
          </div>

          <div className="lib-grid">
            <section className="stack" style={{ gap: 8 }} aria-label={t('jg.count', { n: results.length })}>
              <p className="small muted" role="status">{t('jg.count', { n: results.length })}</p>
              {results.length === 0 && <p className="muted">{t('jg.none')}</p>}
              <div className="lib-list">
                {results.slice(0, shown).map((j) => (
                  <button key={j.key} type="button" className="lib-row jg-row" aria-pressed={picked?.key === j.key} onClick={() => {
                    set({ p: j.key });
                    if (window.matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                  }}>
                    <span className="stack" style={{ gap: 4, minWidth: 0 }}>
                      <span className="nm">{properName(j.p.name)} <span className="muted">{j.p.nat}</span></span>
                      <span className="small muted ellipsis">{where(j)}</span>
                      {strip(j)}
                    </span>
                    {best[j.key] && <span className="small jg-best">{t('jg.judged', { n: best[j.key].closeness })}</span>}
                  </button>
                ))}
              </div>
              {results.length > shown && <button type="button" className="btn ghost" onClick={() => setShown((n) => n + PAGE)}>{t('lib.more')}</button>}
            </section>

            <section ref={detail} className="card lib-detail" aria-live="polite">
              {!picked ? <p className="muted">{t('jg.pickHint')}</p> : (
                <div className="stack" style={{ gap: 16 }}>
                  <span className="kicker">{t('jg.yourPick')}</span>
                  {summary(picked, true)}
                  <ol className="jg-pick-els">
                    {picked.p.els.map((e, i) => <li key={i}><span className="kind-dot" style={{ background: colourOf(e[0]) }} /><span className="mono">{cleanCode(e[0])}</span></li>)}
                  </ol>
                  <div className="row"><Link className="btn" to={go(picked)}>{t('jg.start')} →</Link></div>
                </div>
              )}
            </section>
          </div>
          <p className="small muted">{t('jg.finder')}</p>
        </>
      )}

      <section className="stack jg-how" aria-labelledby="jg-how">
        <h2 className="h2" id="jg-how">{t('jg.how')}</h2>
        <ol className="jg-steps">
          {(['jg.how1', 'jg.how2', 'jg.how3'] as const).map((k) => <li key={k} dangerouslySetInnerHTML={{ __html: t(k) }} />)}
        </ol>
        <div className="jg-explain">
          <div className="card stack">
            <h3>{t('jg.goeHead')}</h3>
            <p className="muted">{t('jg.goeText')}</p>
            <ul className="jg-scale">
              <li><b className="mono">+5</b>{t('jg.goeHigh')}</li>
              <li><b className="mono">0</b>{t('jg.goeZero')}</li>
              <li><b className="mono">−5</b>{t('jg.goeLow')}</li>
            </ul>
          </div>
          <div className="card stack">
            <h3>{t('jg.wrongHead')}</h3>
            <ul className="jg-flags-list">
              {(['F', 'q', '<', '<<', 'e', '!'] as const).map((f) => <li key={f}><b className="mono">{f}</b>{t(`jg.f.${f}` as 'jg.f.F')}</li>)}
            </ul>
          </div>
          <div className="card stack">
            <h3>{t('jg.scoredHead')}</h3>
            <p className="muted">{t('jg.scoredText')}</p>
            <h3>{t('jg.fairHead')}</h3>
            <p className="muted">{t('jg.fairText')}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

/** For whoever times the videos: every program with a replay, untimed first, each linking to the timing tool. */
function TimingList({ all }: { all: Judgeable[] }) {
  const { t, to } = useT();
  const todo = all.filter((j) => !playable(j));
  const done = all.filter(playable);
  const [saved, setSaved] = useState(loadResults);
  const [windows, setWindows] = useState(4);
  const [copied, setCopied] = useState(false);
  const [reports, setReports] = useState(loadReports);
  const [repCopied, setRepCopied] = useState(false);
  const segments = [...new Map(all.filter((j) => j.streams.length).map((j) => [sheetKey(j.p), j])).values()];
  // A segment is read once every replay of it has played to the end.
  const segDone = (k: string) => {
    const ids = segments.find((j) => sheetKey(j.p) === k)?.streams.map((s) => s.id) ?? [];
    return ids.length > 0 && ids.every((id) => saved.some((r) => r.id === id && r.done));
  };
  const open = segments.map((j) => sheetKey(j.p)).filter((k) => !segDone(k));
  const allLines = saved.flatMap((r) => r.lines).filter((l) => !done.some((j) => l.startsWith(JSON.stringify(j.key) + ':') && !j.video?.auto));
  // Results from other windows arrive through this device's storage.
  useEffect(() => {
    const on = () => setSaved(loadResults());
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);
  const row = (j: Judgeable) => (
    <li key={j.key}>
      <Link to={to(`/games/judge/${j.key}/`) + '?time=1'}>{properName(j.p.name)}</Link>
      <span className="small muted"> · {j.event.name} · {j.sheet.category && t(('pl.cat.' + j.sheet.category) as 'pl.cat.men')} · {j.sheet.segment && segName(t, j.sheet.segment)}
        {j.video?.start !== undefined && ` · ${clock(j.video.start)}–${j.video.end !== undefined ? clock(j.video.end) : '?'}${isTimed(j.video, j.p.els.length) ? ' · ' + t('jg.timed') : ''}`}</span>
    </li>
  );
  return (
    <div className="wrap page stack">
      <div className="el-head">
        <span className="kicker">{t('jg.title')}</span>
        <h1 className="hero-title">{t('jg.tt.list')}</h1>
        <p className="lede">{t('jg.tt.listHint', { todo: todo.length, done: done.length })}</p>
      </div>
      <h2 className="h2">{t('jg.at.segments')}</h2>
      <p className="small muted">{t('jg.at.segmentsHint')}</p>
      <ul className="jg-tlist">
        {segments.map((j) => {
          const k = sheetKey(j.p);
          const runs = saved.filter((r) => r.seg === k);
          const found = runs.reduce((a, r) => a + r.found, 0);
          return (
            <li key={k}>
              <Link to={to(`/games/judge/auto/${k}/`)}>{j.event.name} · {j.sheet.category && t(('pl.cat.' + j.sheet.category) as 'pl.cat.men')} · {j.sheet.segment && segName(t, j.sheet.segment)}</Link>
              <span className="small muted"> · {all.filter((x) => sheetKey(x.p) === k && playable(x)).length}/{all.filter((x) => sheetKey(x.p) === k).length}
                {runs.length > 0 && ' · ' + t(segDone(k) ? 'jg.at.readDone' : 'jg.at.readSome', { n: found })}</span>
            </li>
          );
        })}
      </ul>

      <h2 className="h2">{t('jg.at.parallel')}</h2>
      <p className="small muted">{t('jg.at.parallelHint')}</p>
      <div className="row" style={{ gap: 8 }}>
        {[1, 2, 3, 4, 6].map((n) => <button key={n} type="button" className="chip" aria-pressed={windows === n} onClick={() => setWindows(n)}>{n}</button>)}
      </div>
      <ul className="jg-tlist">
        {Array.from({ length: windows }, (_, w) => {
          const mine = open.filter((_, i) => i % windows === w);
          if (!mine.length) return null;
          const [head, ...rest] = mine;
          return (
            <li key={w}>
              <a href={to(`/games/judge/auto/${head}/`) + `?go=1${rest.length ? '&queue=' + rest.join(',') : ''}`} target="_blank" rel="noopener">{t('jg.at.window', { n: w + 1 })}</a>
              <span className="small muted"> · {t('jg.at.segCount', { n: mine.length })}</span>
            </li>
          );
        })}
      </ul>

      <h2 className="h2">{t('jg.at.collected', { n: allLines.length })}</h2>
      <p className="small muted">{t('jg.at.collectedHint')}</p>
      <textarea className="jg-json mono" readOnly value={allLines.join(',\n')} rows={6} aria-label="JSON" />
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn ghost" disabled={!allLines.length} onClick={() => navigator.clipboard?.writeText(allLines.join(',\n')).then(() => setCopied(true))}>
          {copied ? t('jg.tt.copied') : t('jg.tt.copy')}
        </button>
        <button type="button" className="btn ghost" onClick={() => setSaved(loadResults())}>{t('jg.at.refresh')}</button>
      </div>
      <h2 className="h2">{t('jg.rep.title', { n: reports.length })}</h2>
      <p className="small muted">{t('jg.rep.allHint')}</p>
      <textarea className="jg-json mono" readOnly value={reportText(reports)} rows={4} aria-label={t('jg.rep.title', { n: reports.length })} />
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn ghost" disabled={!reports.length} onClick={() => navigator.clipboard?.writeText(reportText(reports)).then(() => setRepCopied(true))}>
          {repCopied ? t('jg.tt.copied') : t('jg.tt.copy')}
        </button>
        <button type="button" className="btn ghost" disabled={!reports.length} onClick={() => { clearReports(); setReports([]); }}>{t('jg.rep.clear')}</button>
      </div>
      <h2 className="h2">{t('jg.at.byProgram')}</h2>
      <ol className="jg-tlist">{todo.map(row)}</ol>
      {done.length > 0 && <><h2 className="h2">{t('jg.tt.listDone')}</h2><ol className="jg-tlist">{done.map(row)}</ol></>}
    </div>
  );
}
