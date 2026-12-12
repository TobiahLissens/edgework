// Build-time renderer: the pre-render script loads this bundle to turn each address into HTML.
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { AppRoutes, BASENAME } from './App';

export { allPaths, headHtml, pageMeta, alternates } from './lib/seo';
export { localize } from './lib/paths';
export { ELEMENTS } from './data/elements';
export { elementPath, catPath, CATEGORIES } from './lib/paths';

/** `path` is the router pathname, e.g. /nl/jumps/lutz/. */
export function render(path: string): string {
  return renderToString(
    <StrictMode>
      <StaticRouter location={BASENAME + path} basename={BASENAME || '/'}>
        <AppRoutes />
      </StaticRouter>
    </StrictMode>
  );
}
