import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useT } from '../../i18n';
import type { Category, Segment } from '../../lib/program';
import { score } from '../../lib/program';
import { planCode } from '../../lib/protocol';
import {
  elementMatches, LIBRARY_DIR, pdfLink, properName, searchPrograms, toSheet,
  type LibEl, type LibIndex, type LibProgram, type LibSeason
} from '../../lib/library';
import type { ImportPreload } from './ImportSheet';
import { KIND_COLOUR, segName } from './shared';

const base = `${import.meta.env.BASE_URL}${LIBRARY_DIR}/`;
const cache = new Map<string, Promise<unknown>>();
function load<T>(file: string): Promise<T> {
  let p = cache.get(file);
  if (!p) {
    p = fetch(base + file).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p as Promise<T>;
}

/** A program's address in the page: event, sheet and place. */
const keyOf = (p: LibProgram) => `${p.ev}.${p.sh}.${p.rank}`;
const AS_MEANT = { clean: true, fewerRevs: false, levelCap: false, keepGoe: false };
const colourOf = (code: string) => KIND_COLOUR[score({ code: planCode(code, AS_MEANT), grade: 0 }).kind] ?? 'var(--muted)';
const PAGE = 40;

type Load<T> = { kind: 'loading' } | { kind: 'error' } | { kind: 'ok'; data: T };

export function Library() {
  const { t, to, lang } = useT();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [draft, setDraft] = useState(q);
  const set = (next: Record<string, string | undefined>) =>
    setParams((old) => {
      const p = new URLSearchParams(old);
      for (const [k, v] of Object.entries(next)) if (v) p.set(k, v); else p.delete(k);
      return p;
    }, { replace: true });

  const [index, setIndex] = useState<Load<LibIndex>>({ kind: 'loading' });
  const [season, setSeason] = useState<Load<LibSeason>>({ kind: 'loading' });
  const [shown, setShown] = useState(PAGE);
  const [retry, setRetry] = useState(0);
  const detail = useRef<HTMLElement>(null);

  useEffect(() => {
    let live = true;
    load<LibIndex>('index.json').then(
      (data) => live && setIndex({ kind: 'ok', data }),
      () => live && setIndex({ kind: 'error' })
    );
    return () => { live = false; };
  }, [retry]);

  const seasons = index.kind === 'ok' ? index.data.seasons : [];
  const seasonId = seasons.find((s) => s.season === params.get('season'))?.season ?? seasons[0]?.season;

  useEffect(() => {
    if (!seasonId) return;
    let live = true;
    setSeason({ kind: 'loading' });
    load<LibSeason>(`${seasonId}.json`).then(
      (data) => live && setSeason({ kind: 'ok', data }),
      () => live && setSeason({ kind: 'error' })
    );
    return () => { live = false; };
  }, [seasonId, retry]);

  const data = season.kind === 'ok' ? season.data : null;
  const ev = params.get('event') ?? undefined;
  const category = (params.get('cat') as Category | null) ?? undefined;
  const segment = (params.get('seg') as Segment | null) ?? undefined;
  const results = useMemo(
    () => (data ? searchPrograms(data, q, { event: ev, category, segment }) : []),
    [data, q, ev, category, segment]
  );
  useEffect(() => setShown(PAGE), [q, ev, category, segment, seasonId]);

  const picked = results.find((p) => keyOf(p) === params.get('p')) ?? (params.get('p') ? data?.programs.find((p) => keyOf(p) === params.get('p')) : undefined);
  const events = data ? new Map(data.events.map((e) => [e.id, e])) : new Map();
  const sheetOf = (p: LibProgram) => events.get(p.ev)?.sheets[p.sh];
  const words = q.trim().split(/\s+/).filter(Boolean);
  const hit = (code: string) => words.some((w) => elementMatches(code, w));

  const plan = (p: LibProgram) => {
    const sh = sheetOf(p);
    if (!sh) return;
    const sheet = toSheet(p, sh);
    sheet.title = [events.get(p.ev)?.name, sh.category && t(('pl.cat.' + sh.category) as 'pl.cat.men'), sh.segment && segName(t, sh.segment)].filter(Boolean).join(' · ');
    const state: ImportPreload = { sheet, from: 'library' };
    navigate(to('/programs/import/'), { state });
  };

  const dateFmt = (iso: string) => new Date(iso).toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  const head = (
    <>
      <Link className="back" to={to('/programs/')}>‹ {t('pl.myPrograms')}</Link>
      <div className="el-head">
        <h1 className="hero-title" style={{ fontSize: 44 }}>{t('lib.title')}</h1>
        <p className="lede">{t('lib.lede')}</p>
      </div>
    </>
  );

  if (index.kind === 'loading') return <div className="wrap page">{head}<p className="muted" role="status">{t('lib.loading')}</p></div>;
  if (index.kind === 'error' || season.kind === 'error') {
    return (
      <div className="wrap page">{head}
        <p className="error" role="alert">{t('lib.failed')}</p>
        <button type="button" className="btn ghost" onClick={() => { cache.clear(); setRetry((n) => n + 1); }}>{t('lib.retry')}</button>
      </div>
    );
  }
  if (!seasons.length) {
    return (
      <div className="wrap page">{head}
        <div className="empty card">
          <h2 className="h2">{t('lib.empty')}</h2>
          <p className="muted">{t('lib.emptyHint')}</p>
        </div>
      </div>
    );
  }

  const chip = (k: string, value: string | undefined, label: string) => (
    <button key={label} type="button" className="chip lib-chip" aria-pressed={params.get(k) === (value ?? null) || (!value && !params.get(k))} onClick={() => set({ [k]: value, p: undefined })}>{label}</button>
  );

  return (
    <div className="wrap page">
      {head}
      <div className="stack lib-tools" style={{ gap: 12 }}>
        <label className="search">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <span className="sr-only">{t('lib.searchLabel')}</span>
          <input type="search" value={draft} placeholder={t('lib.search')} autoComplete="off"
            onChange={(e) => { setDraft(e.target.value); set({ q: e.target.value || undefined }); }} />
        </label>
        <div className="filters">
          <label className="lib-select">
            <span className="sr-only">{t('lib.season')}</span>
            <select value={seasonId} onChange={(e) => set({ season: e.target.value, event: undefined, p: undefined })}>
              {seasons.map((s) => <option key={s.season} value={s.season}>{s.season}</option>)}
            </select>
          </label>
          <label className="lib-select">
            <span className="sr-only">{t('lib.event')}</span>
            <select value={ev ?? ''} onChange={(e) => set({ event: e.target.value || undefined, p: undefined })}>
              <option value="">{t('lib.allEvents')}</option>
              {data?.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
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
        </div>
      </div>

      {!data ? <p className="muted" role="status">{t('lib.loading')}</p> : (
        <div className="lib-grid">
          <section className="stack" style={{ gap: 8 }} aria-label={t('lib.count', { n: results.length })}>
            <p className="small muted" role="status">{t('lib.count', { n: results.length })}</p>
            {results.length === 0 && <p className="muted">{t('lib.none')}</p>}
            <div className="lib-list">
              {results.slice(0, shown).map((p) => {
                const sh = sheetOf(p);
                const on = picked && keyOf(picked) === keyOf(p);
                return (
                  <button key={keyOf(p)} type="button" className="lib-row" aria-pressed={!!on} onClick={() => {
                    set({ p: keyOf(p) });
                    // On a phone the sheet is below the list: bring it into view.
                    if (window.matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                  }}>
                    <span className="rk">{p.rank}</span>
                    <span className="stack" style={{ gap: 4, minWidth: 0 }}>
                      <span className="nm">{properName(p.name)} <span className="muted">{p.nat}</span></span>
                      <span className="small muted ellipsis">{events.get(p.ev)?.name} · {sh?.category ? t(('pl.cat.' + sh.category) as 'pl.cat.men') + ' · ' : ''}{sh?.segment ? segName(t, sh.segment) : ''}</span>
                      <span className="lib-strip" aria-hidden="true">
                        {p.els.map((e, i) => <i key={i} className={hit(e[0]) ? 'hit' : ''} style={{ background: colourOf(e[0]) }} title={e[0]} />)}
                      </span>
                    </span>
                    <span className="pts">{p.tot.toFixed(2)}</span>
                  </button>
                );
              })}
            </div>
            {results.length > shown && <button type="button" className="btn ghost" onClick={() => setShown((n) => n + PAGE)}>{t('lib.more')}</button>}
          </section>

          <section ref={detail} className="card lib-detail" aria-live="polite">
            {!picked ? <p className="muted">{t('lib.pick')}</p> : (() => {
              const sh = sheetOf(picked);
              const e = events.get(picked.ev);
              return (
                <div className="stack" style={{ gap: 16 }}>
                  <div className="stack" style={{ gap: 4 }}>
                    <span className="prog-kind">{e?.name} · {sh?.category ? t(('pl.cat.' + sh.category) as 'pl.cat.men') + ' · ' : ''}{sh?.segment ? segName(t, sh.segment) : ''}</span>
                    <h2 className="lib-name">{properName(picked.name)} <span className="muted" style={{ fontSize: 18 }}>{picked.nat}</span></h2>
                    <span className="small muted">{t('lib.rank', { n: picked.rank })}</span>
                  </div>
                  <div className="lib-stats">
                    <span><b>{picked.tot.toFixed(2)}</b>{t('lib.tss')}</span>
                    <span><b>{picked.tes.toFixed(2)}</b>{t('lib.tes')}</span>
                    <span><b>{picked.pcs.toFixed(2)}</b>{t('lib.pcs')}</span>
                    {picked.ded !== 0 && <span><b style={{ color: 'var(--rose)' }}>{picked.ded.toFixed(2)}</b>{t('lib.ded')}</span>}
                  </div>
                  <div className="scroll-x">
                    <table className="tt lib-table">
                      <thead>
                        <tr>
                          <th scope="col" style={{ width: 28 }}>#</th>
                          <th scope="col">{t('lib.el')}</th>
                          <th scope="col" style={{ textAlign: 'right' }}>BV</th>
                          <th scope="col" style={{ textAlign: 'right' }}>{t('lib.goe')}</th>
                          <th scope="col">{t('lib.judges')}</th>
                          <th scope="col" style={{ textAlign: 'right' }}>{t('lib.score')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {picked.els.map((el, i) => <ElRow key={i} no={i + 1} el={el} hit={hit(el[0])} />)}
                      </tbody>
                    </table>
                  </div>
                  <p className="small muted">{t('lib.judgesHint')} {picked.els.some((x) => x[3]) && t('lib.secondHalf')}</p>
                  <div className="row" style={{ gap: 10 }}>
                    {sh && <a className="btn ghost" href={pdfLink(sh, picked)} target="_blank" rel="noopener noreferrer">{t('lib.pdf')} ↗</a>}
                    <button type="button" className="btn" onClick={() => plan(picked)} disabled={!sh}>{t('lib.plan')}</button>
                  </div>
                  {e && <p className="small muted">{t('lib.source', { date: dateFmt(e.updated) })}</p>}
                </div>
              );
            })()}
          </section>
        </div>
      )}
    </div>
  );
}

/** One element of the sheet, with the judges' grades as dots on a −5…+5 line. */
function ElRow({ no, el, hit }: { no: number; el: LibEl; hit: boolean }) {
  const [code, info, bv, x, goe, judges, panel] = el;
  const grades = judges ? judges.split(' ').map(Number) : [];
  const W = 120, H = 22, X = (g: number) => 6 + ((g + 5) / 10) * (W - 12);
  const seen = new Map<number, number>();
  const trimmed = grades.length > 2 ? [...grades].sort((a, b) => a - b).slice(1, -1) : grades;
  const mean = trimmed.length ? trimmed.reduce((a, b) => a + b, 0) / trimmed.length : 0;
  return (
    <tr className={hit ? 'lib-hit' : undefined}>
      <td className="muted">{no}</td>
      <th scope="row" className="mono" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
        <span className="kind-dot" style={{ background: colourOf(code) }} />{code}
        {info && info.split(' ').map((m) => <span key={m} className={'tag' + (m === 'F' ? ' bad' : '')}>{m}</span>)}
      </th>
      <td className="mono" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{bv.toFixed(2)}{x ? ' x' : ''}</td>
      <td className="mono" style={{ textAlign: 'right', color: goe < 0 ? 'var(--rose)' : undefined }}>{goe > 0 ? '+' : ''}{goe.toFixed(2)}</td>
      <td>
        {grades.length > 0 && (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={grades.join(', ')}>
            <line x1={6} x2={W - 6} y1={H / 2} y2={H / 2} stroke="var(--line2)" />
            <line x1={X(0)} x2={X(0)} y1={4} y2={H - 4} stroke="var(--line2)" />
            {grades.map((g, i) => {
              const n = seen.get(g) ?? 0;
              seen.set(g, n + 1);
              const y = H / 2 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 3.4;
              return <circle key={i} cx={X(g)} cy={y} r={2.6} fill={g < 0 ? 'var(--rose)' : 'var(--ice)'} opacity={0.85} />;
            })}
            <line x1={X(mean)} x2={X(mean)} y1={2} y2={H - 2} stroke="var(--ink)" strokeWidth={1.6} />
          </svg>
        )}
      </td>
      <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>{panel.toFixed(2)}</td>
    </tr>
  );
}
