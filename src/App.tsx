import { Fragment, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { SettingsProvider, useSettings, type Lang } from './lib/settings';
import { LangContext } from './i18n';
import { byId } from './data/elements';
import { CATEGORIES, CAT_SLUG, elementPath, localize, splitLang } from './lib/paths';
import { applyHead, pageMeta } from './lib/seo';
import { Layout } from './components/Layout';
import { Glossary } from './pages/Glossary';
import { ElementPage } from './pages/ElementPage';
import { MyPrograms } from './pages/programs/MyPrograms';
import { NewProgram, OpenShared } from './pages/programs/NewProgram';
import { ImportSheet } from './pages/programs/ImportSheet';
import { Library } from './pages/programs/Library';
import { ProgramEditor } from './pages/programs/Editor';
import { ProgramSheet } from './pages/programs/Sheet';
import { Games } from './pages/Games';
import { JudgeStart } from './pages/judge/JudgeStart';
import { JudgeGame } from './pages/judge/JudgeGame';
import { AutoTime } from './pages/judge/AutoTime';
import { Quiz } from './pages/Quiz';
import { Results } from './pages/Results';
import { Settings } from './pages/Settings';
import { Codes, ScaleOfValues } from './pages/Reference';

/** Router basename: '/edgework' on the GitHub Pages project site, '' on a custom domain. */
export const BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Pages for one language. English paths in both: Dutch only adds the /nl prefix. */
function pages(lang: Lang) {
  return (
    <Route path={lang === 'nl' ? 'nl' : undefined} element={<LangShell lang={lang} />}>
      <Route index element={<Glossary />} />
      {CATEGORIES.map((c) => (
        <Fragment key={c}>
          <Route path={CAT_SLUG[c]} element={<Glossary cat={c} />} />
          <Route path={CAT_SLUG[c] + '/:id'} element={<ElementPage />} />
        </Fragment>
      ))}
      {/* Addresses from before the category paths. */}
      <Route path="element/:id" element={<OldElement lang={lang} />} />
      <Route path="calculator" element={<Navigate to={lang === 'nl' ? '/nl/programs/' : '/programs/'} replace />} />
      <Route path="programs" element={<MyPrograms />} />
      <Route path="programs/new" element={<NewProgram />} />
      <Route path="programs/import" element={<ImportSheet />} />
      <Route path="grand-prix" element={<Library />} />
      <Route path="programs/library" element={<LibraryMoved lang={lang} />} />
      <Route path="programs/open" element={<OpenShared />} />
      <Route path="programs/:id/sheet" element={<ProgramSheet />} />
      <Route path="programs/:id/:view?" element={<ProgramEditor />} />
      <Route path="games" element={<Games />} />
      <Route path="games/judge" element={<JudgeStart />} />
      <Route path="games/judge/auto/:seg" element={<AutoTime />} />
      <Route path="games/judge/:key" element={<JudgeGame />} />
      <Route path="scale-of-values" element={<ScaleOfValues />} />
      <Route path="codes" element={<Codes />} />
      <Route path="play/:game" element={<Quiz />} />
      <Route path="results" element={<Results />} />
      <Route path="settings" element={<Settings />} />
      <Route path="*" element={<Glossary />} />
    </Route>
  );
}

/** The library's first address: keep links with a search working. */
function LibraryMoved({ lang }: { lang: Lang }) {
  const { search } = useLocation();
  return <Navigate to={localize('/grand-prix/', lang) + search} replace />;
}

function OldElement({ lang }: { lang: Lang }) {
  const el = byId(useParams().id ?? '');
  return <Navigate to={el ? localize(elementPath(el), lang) : localize('/', lang)} replace />;
}

/** Sets the page language from the address and keeps the saved setting and the head in step. */
function LangShell({ lang }: { lang: Lang }) {
  const { settings, update } = useSettings();
  const { pathname } = useLocation();
  useEffect(() => {
    if (settings.lang !== lang) update({ lang });
  }, [lang, settings.lang, update]);
  useEffect(() => {
    applyHead(pageMeta(pathname), window.location.origin + BASENAME);
  }, [pathname]);
  return (
    <LangContext.Provider value={lang}>
      <Layout />
    </LangContext.Provider>
  );
}

/** The routes, inside whichever router the caller provides (browser, or static for pre-rendering). */
export function AppRoutes() {
  return (
    <SettingsProvider>
      <Routes>
        {pages('nl')}
        {pages('en')}
      </Routes>
    </SettingsProvider>
  );
}

export function App(): ReactNode {
  return (
    <BrowserRouter basename={BASENAME || '/'}>
      <AppRoutes />
    </BrowserRouter>
  );
}

/**
 * Before the first render: move old #/ addresses to real paths, and open the
 * saved language's version of the page.
 */
export function fixInitialAddress() {
  const base = BASENAME;
  if (location.hash.startsWith('#/')) history.replaceState(null, '', base + '/' + location.hash.slice(2));
  const inApp = location.pathname.startsWith(base) ? location.pathname.slice(base.length) || '/' : '/';
  const { lang, path } = splitLang(inApp);
  const saved = savedLang();
  if (saved && saved !== lang) history.replaceState(null, '', base + localize(path, saved) + location.search);
}

/** Only a language the visitor chose before; a first visit keeps the address it came in on. */
function savedLang(): Lang | null {
  try {
    const s = JSON.parse(localStorage.getItem('edgework.settings.v1') ?? 'null') as { lang?: string } | null;
    return s?.lang === 'nl' || s?.lang === 'en' ? s.lang : null;
  } catch {
    return null;
  }
}
