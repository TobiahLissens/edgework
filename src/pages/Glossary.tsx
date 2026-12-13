import { useMemo, useState, type CSSProperties } from 'react';
import type { Element } from '../data/elements';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { catPath, CATEGORIES, elementPath } from '../lib/paths';
import { ELEMENTS, type Category } from '../data/elements';
import { useT } from '../i18n';
import { search, suggest } from '../lib/search';
import { lowestValue } from '../lib/value';
import { useSettings } from '../lib/settings';
import { Difficulty } from '../components/Trace';
import { ElementIcon } from '../components/ElementIcon';

const CATS: (Category | 'all')[] = ['all', 'jump', 'spin', 'turn', 'step', 'sequence', 'move'];

function FigureEight() {
  return (
    <svg viewBox="0 0 440 300" className="hero-fig" role="img" aria-label="Figure eight traced on the ice">
      <path stroke="var(--ice)" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" d="M220 150 C 160 60, 40 70, 40 150 C 40 230, 160 240, 220 150 C 280 60, 400 70, 400 150 C 400 230, 280 240, 220 150" />
      <path stroke="var(--ice)" strokeOpacity="0.35" fill="none" strokeWidth="1.5" strokeDasharray="2 7" strokeLinecap="round" d="M220 162 C 166 82, 58 90, 58 150 C 58 212, 166 220, 220 138 C 274 80, 382 90, 382 150 C 382 210, 274 218, 220 162" />
      <path fill="var(--rose)" d="M330 41 l3.0 8.0 8.0 3.0 -8.0 3.0 -3.0 8.0 -3.0 -8.0 -8.0 -3.0 8.0 -3.0z" />
      <path fill="var(--ink)" d="M96 233 l1.9 5.1 5.1 1.9 -5.1 1.9 -1.9 5.1 -1.9 -5.1 -5.1 -1.9 5.1 -1.9z" />
      <circle fill="var(--rose)" cx="400" cy="150" r="5" />
    </svg>
  );
}

export function Glossary({ cat = 'all' }: { cat?: Category | 'all' }) {
  const { t, tl, to } = useT();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [draft, setDraft] = useState(q);

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    setParams(next, { replace: true });
  };

  const results = useMemo(() => {
    const inCat = cat === 'all' ? ELEMENTS : ELEMENTS.filter((e) => e.category === cat);
    return search(q, inCat);
  }, [q, cat]);
  const suggestions = results.length === 0 ? suggest(q) : [];
  // Old ?cat= links move to the category's own address.
  const oldCat = params.get('cat') as Category | null;
  if (oldCat && CATEGORIES.includes(oldCat)) return <Navigate to={to(catPath(oldCat)) + (q ? '?q=' + encodeURIComponent(q) : '')} replace />;
  const keepQuery = q ? '?q=' + encodeURIComponent(q) : '';
  // The full list reads better in sections; a search or a category shows one grid.
  const grouped = cat === 'all' && !q;

  return (
    <div className="wrap">
      <section className="hero">
        <div className="hero-text">
          <span className="kicker">{t('home.kicker')}</span>
          <h1 className="hero-title">
            {t('home.title1')}<em>{t('home.title2')}</em>{t('home.title3')}
          </h1>
          <p className="lede">{t('home.lede')}</p>
          <label className="search">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <span className="sr-only">{t('home.searchLabel')}</span>
            <input
              type="search"
              value={draft}
              placeholder={t('home.search')}
              onChange={(e) => { setDraft(e.target.value); set({ q: e.target.value }); }}
              autoComplete="off"
            />
          </label>
          <p className="small muted">
            {t('home.refLinks').split(/(\{sov\}|\{codes\})/).map((part, i) =>
              part === '{sov}' ? <Link key={i} to={to('/scale-of-values/')}>{t('nav.sov')}</Link>
                : part === '{codes}' ? <Link key={i} to={to('/codes/')}>{t('nav.codes').toLowerCase()}</Link>
                : part
            )}
          </p>
        </div>
        <FigureEight />
      </section>

      <section className="page">
        <div className="filters" role="group" aria-label={t('nav.glossary')}>
          {CATS.map((c) => (
            <Link key={c} to={to(catPath(c)) + keepQuery} replace className="chip" aria-current={c === cat ? 'page' : undefined} style={{ textDecoration: 'none' }}>
              {t(('cat.' + c) as 'cat.all')}
            </Link>
          ))}
          <span className="small muted" style={{ marginLeft: 'auto' }} aria-live="polite">{t('home.count', { n: results.length })}</span>
        </div>

        {results.length === 0 ? (
          <div className="card empty">
            <h2 className="h2">{t('home.noResults', { q })}</h2>
            <p className="muted">{t('home.noResultsHint')}</p>
            {suggestions.length > 0 && (
              <p>
                {t('home.didYouMean')}{' '}
                {suggestions.map((s, i) => (
                  <span key={s.id}>{i > 0 && ', '}<Link to={to(elementPath(s))}>{tl(s.name)}</Link></span>
                ))}
                ?
              </p>
            )}
            <button type="button" className="btn ghost" onClick={() => { setDraft(''); set({ q: '' }); }}>{t('home.clear')}</button>
          </div>
        ) : grouped ? (
            CATEGORIES.map((c) => {
              const list = results.filter((e) => e.category === c);
              return (
                <section key={c} className="cat-group" style={{ '--cat': CAT_COLOR[c] } as CSSProperties}>
                  <div className="cat-head">
                    <h2 className="h2"><Link to={to(catPath(c))}>{t(('cat.' + c) as 'cat.jump')}</Link></h2>
                    <span className="cat-count">{list.length}</span>
                  </div>
                  <div className="grid">{list.map((e) => <ElementCard key={e.id} e={e} />)}</div>
                </section>
              );
            })
          ) : (
            <div className="grid">{results.map((e) => <ElementCard key={e.id} e={e} />)}</div>
        )}
      </section>
    </div>
  );
}

/** One accent per category, taken from the theme so it works in all four themes. */
export const CAT_COLOR: Record<Category, string> = {
  jump: 'var(--ice)',
  spin: 'var(--lilac)',
  turn: 'var(--rose)',
  step: 'var(--gold)',
  sequence: 'var(--teal)',
  move: 'color-mix(in srgb, var(--rose) 60%, var(--gold))'
};

function ElementCard({ e }: { e: Element }) {
  const { t, tl, to } = useT();
  const { settings } = useSettings();
  const v = lowestValue(e);
  return (
    <Link to={to(elementPath(e))} className="card el-card" style={{ '--cat': CAT_COLOR[e.category] } as CSSProperties}>
      <div className="top-row">
        <div className="stack" style={{ gap: 4 }}>
          <span className="cat">{t(('cat1.' + e.category) as 'cat1.jump')}</span>
          {settings.codesFirst ? (
            <><span className="name">{e.code || tl(e.name)}</span>{e.code && <span className="code" style={{ fontSize: 15 }}>{tl(e.name)}</span>}</>
          ) : (
            <><span className="name">{tl(e.name)}</span>{e.code && <span className="code">{e.code}</span>}</>
          )}
        </div>
        <ElementIcon el={e} />
      </div>
      <p className="sum">{tl(e.summary)}</p>
      <div className="meta">
        <Difficulty level={e.difficulty} label={t(('diff.' + e.difficulty) as 'diff.1')} />
        {v === undefined ? (
          <span className="val">{t('card.noScore')}</span>
        ) : v === 0 ? (
          <span className="val">{t('card.comboOnly')}</span>
        ) : (
          <span className="val">{t('card.from', { bv: v.toFixed(2) })}</span>
        )}
      </div>
    </Link>
  );
}
