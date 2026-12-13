import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Logo } from './Logo';
import { useT } from '../i18n';
import { SOV_SOURCE } from '../lib/sov';
import { CATEGORIES, CAT_SLUG, catPath, localize, splitLang } from '../lib/paths';

const Icon = {
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5" />,
  calc: <path d="M6 3h12v18H6zM9 7h6M9 12h1M14 12h1M9 16h1M14 16h1" />,
  trophy: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />,
  game: <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />,
  gear: <path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
};

function Svg({ children, size = 22 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export function Layout() {
  const { t, to, lang } = useT();
  const { pathname } = useLocation();
  const { path } = splitLang(pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const glossaryActive = path === '/' || CATEGORIES.some((c) => path.startsWith('/' + CAT_SLUG[c] + '/'));
  const cls = (on: boolean) => (on ? 'active' : '');

  return (
    <div className="app">
      <header className="top">
        <div className="wrap">
          <Logo label={t('nav.home')} />
          <div className="row" style={{ gap: 4 }}>
            <nav className="nav" aria-label="Main">
              <NavLink to={to('/')} className={() => cls(glossaryActive)}>{t('nav.glossary')}</NavLink>
              <NavLink to={to('/programs/')}>{t('nav.calculator')}</NavLink>
              <NavLink to={to('/grand-prix/')}>{t('nav.grandPrix')}</NavLink>
              <NavLink to={to('/games/')}>{t('nav.games')}</NavLink>
            </nav>
            <NavLink to={to('/settings/')} className={({ isActive }) => 'gear ' + cls(isActive)} aria-label={t('nav.settings')} title={t('nav.settings')}>
              <Svg>{Icon.gear}</Svg>
            </NavLink>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="foot">
        <div className="wrap">
          <div className="foot-cols">
            <div className="foot-brand">
              <Logo label={t('nav.home')} />
              <p>{t('footer.tagline')}</p>
              <Link className="foot-lang" to={localize(path, lang === 'nl' ? 'en' : 'nl')} hrefLang={lang === 'nl' ? 'en' : 'nl'} lang={lang === 'nl' ? 'en' : 'nl'}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" /></svg>
                {lang === 'nl' ? 'English' : 'Nederlands'}
              </Link>
            </div>
            <nav aria-label={t('nav.glossary')}>
              <strong>{t('nav.glossary')}</strong>
              {CATEGORIES.map((c) => <Link key={c} to={to(catPath(c))}>{t(('cat.' + c) as 'cat.jump')}</Link>)}
            </nav>
            <nav aria-label={t('footer.tools')}>
              <strong>{t('footer.tools')}</strong>
              <Link to={to('/programs/')}>{t('nav.calculator')}</Link>
              <Link to={to('/grand-prix/')}>{t('lib.title')}</Link>
              <Link to={to('/games/')}>{t('nav.games')}</Link>
              <Link to={to('/scale-of-values/')}>{t('nav.sov')}</Link>
              <Link to={to('/codes/')}>{t('nav.codes')}</Link>
              <Link to={to('/settings/')}>{t('nav.settings')}</Link>
            </nav>
          </div>
          <div className="foot-fine">
            <span>{t('footer.sov', { source: SOV_SOURCE })}</span>
            <span>{t('footer.disclaimer')}</span>
          </div>
        </div>
      </footer>
      <nav className="tabbar" aria-label="Main">
        <NavLink to={to('/')} className={() => cls(glossaryActive)}><Svg>{Icon.book}</Svg>{t('nav.glossary')}</NavLink>
        <NavLink to={to('/programs/')}><Svg>{Icon.calc}</Svg>{t('nav.programsShort')}</NavLink>
        <NavLink to={to('/grand-prix/')}><Svg>{Icon.trophy}</Svg>{t('nav.grandPrix')}</NavLink>
        <NavLink to={to('/games/')}><Svg>{Icon.game}</Svg>{t('nav.games')}</NavLink>
      </nav>
    </div>
  );
}
