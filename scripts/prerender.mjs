// Writes a ready-made HTML file for every page in English and Dutch, so search engines
// and AI crawlers see the content, title and description without running JavaScript.
// Also writes 404.html (the app shell for any other address), sitemap.xml, robots.txt and llms.txt.
//
// Run after `vite build` and `vite build --ssr src/entry-server.tsx --outDir dist-ssr`.
// SITE_URL is the public address of the app root, e.g. https://edgework.eu
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dist = 'dist';
// Pages reports http:// until "Enforce HTTPS" is ticked; search engines should only see https.
const site = (process.env.SITE_URL || 'https://tobiahlissens.github.io/edgework').replace(/\/$/, '').replace(/^http:\/\//, 'https://');
const ssr = await import(pathToFileURL(join('dist-ssr', 'entry-server.js')).href);
const { render, pageMeta, headHtml, allPaths, alternates, localize, ELEMENTS, elementPath, catPath, CATEGORIES } = ssr;

const template = readFileSync(join(dist, 'index.html'), 'utf8');
for (const needle of ['<title>Edgework</title>', '<div id="root"></div>', '<html lang="en"']) {
  if (!template.includes(needle)) throw new Error('index.html is missing ' + needle);
}
// The template's own title and description are replaced by the page's.
const strip = (html) => html.replace('<title>Edgework</title>', '').replace(/\s*<meta name="description"[^>]*>/, '');

function page(path, body, head, lang) {
  return strip(template)
    .replace('<html lang="en"', `<html lang="${lang}"`)
    .replace('</head>', `  ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

const write = (file, text) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const paths = allPaths();
let count = 0;
for (const lang of ['en', 'nl']) {
  for (const path of paths) {
    const routerPath = localize(path, lang);
    const meta = pageMeta(routerPath, site);
    const html = page(routerPath, render(routerPath), headHtml(meta, site), lang);
    // /jumps/lutz/ → dist/jumps/lutz/index.html, which GitHub Pages serves at that address.
    write(join(dist, routerPath, 'index.html'), html);
    count++;
  }
}

// Any other address (a quiz round, an old link) gets the app shell; the app then routes it.
const notFound = pageMeta('/404/', site);
write(join(dist, '404.html'), page('/404/', '', headHtml(notFound, site), 'en'));

// Sitemap with both languages of each page linked to each other.
const indexed = paths.filter((p) => !pageMeta(p, site).noindex);
const today = new Date().toISOString().slice(0, 10);
const urlEntry = (loc, alt) =>
  `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n` +
  Object.entries(alt).map(([k, v]) => `    <xhtml:link rel="alternate" hreflang="${k}" href="${v}"/>`).join('\n') +
  '\n  </url>';
const entries = indexed.flatMap((p) => {
  const alt = alternates(p, site);
  return [urlEntry(alt.en, alt), urlEntry(alt.nl, alt)];
});
write(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`
);

// robots.txt only counts at the root of a host. On the project site (…github.io/edgework)
// it is ignored, but it is right once the app has its own domain.
write(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);

// llms.txt: a plain summary with links, for AI assistants (https://llmstxt.org).
const catTitle = (c) => pageMeta(catPath(c), site).title.replace(/ · Edgework$/, '');
const llms = [
  '# Edgework',
  '',
  '> ' + pageMeta('/', site).description,
  '',
  'A free figure skating glossary. Each element page explains how the element is done (edges, take-off and landing, positions), shows an animation, and lists the ISU base values and the score at every grade of execution (GOE). Values come from the ISU Scale of Values. Every page is also available in Dutch under /nl/ with the same path.',
  '',
  ...CATEGORIES.flatMap((c) => [
    `## ${catTitle(c)}`,
    '',
    ...ELEMENTS.filter((e) => e.category === c).map((e) => `- [${e.name.en}${e.code ? ` (${e.code})` : ''}](${site}${elementPath(e)}): ${e.summary.en}`),
    ''
  ]),
  '## Tools',
  '',
  `- [My programs](${site}/programs/): plan a program on the music and the rink, with the technical score and a rules check.`,
  `- [Games](${site}/games/): quizzes on jumps, ISU codes and element values.`,
  `- [Scale of Values](${site}/scale-of-values/): base values for every jump, spin and sequence this season, with calls.`,
  `- [Abbreviations](${site}/codes/): what ISU element codes and calls on a protocol mean.`,
  '',
  '## Optional',
  '',
  `- [Dutch version](${site}/nl/)`,
  `- [Sitemap](${site}/sitemap.xml)`,
  ''
].join('\n');
write(join(dist, 'llms.txt'), llms);

rmSync('dist-ssr', { recursive: true, force: true });
console.log(`pre-rendered ${count} pages for ${site}, plus 404.html, sitemap.xml (${entries.length} addresses), robots.txt, llms.txt`);
