import { ELEMENTS, byId, type Category, type Element } from '../data/elements';
import { dicts, type L } from '../i18n';
import { CATEGORIES, CAT_SLUG, catPath, elementPath, localize, splitLang } from './paths';
import type { Lang } from './settings';

/** Head tags for one page. Shared by the build-time pre-renderer and the running app. */
export interface PageMeta {
  title: string;
  description: string;
  /** English path without language prefix, e.g. /jumps/lutz/. */
  path: string;
  lang: Lang;
  /** Keep out of search results (personal or random pages). */
  noindex?: boolean;
  /** schema.org objects for a JSON-LD script. */
  jsonLd?: object[];
}

const BRAND = 'Edgework';

/** Element codes for the abbreviations page's structured data. */
const CODE_TERMS: { code: string; name: L }[] = ELEMENTS.filter((e) => ['jump', 'spin', 'sequence'].includes(e.category) && /^[A-Z]/.test(e.code)).map((e) => ({ code: e.code, name: e.name }));
const l = (en: string, nl: string): L => ({ en, nl });

const HOME = {
  title: l('Edgework: figure skating glossary with ISU values and GOE', 'Edgework: kunstschaatsen-woordenlijst met ISU-waarden en GOE'),
  description: l(
    'Every figure skating jump, spin, turn and step explained, with animations, ISU base values and the score at every grade of execution.',
    'Elke kunstschaatssprong, pirouette, draai en stap uitgelegd, met animaties, ISU-basiswaarden en de score bij elke uitvoeringsgraad (GOE).'
  )
};

const CAT_META: Record<Category, { title: L; description: L }> = {
  jump: {
    title: l('Figure skating jumps', 'Kunstschaatssprongen'),
    description: l(
      'All six figure skating jumps and the Euler: how to tell a Lutz from a flip, take-off and landing edges, and ISU base values from single to quad.',
      'Alle zes kunstschaatssprongen en de Euler: hoe je een Lutz van een flip onderscheidt, afzet- en landingskanten en ISU-basiswaarden van enkel tot viervoudig.'
    )
  },
  spin: {
    title: l('Figure skating spins', 'Pirouettes bij het kunstschaatsen'),
    description: l(
      'Upright, sit, camel and layback spins, flying spins and combinations, with positions, change of foot and ISU base values per level.',
      'Staande, zit-, camel- en laybackpirouettes, gesprongen pirouettes en combinaties, met posities, voetwissel en ISU-basiswaarden per niveau.'
    )
  },
  turn: {
    title: l('Figure skating turns', 'Draaien bij het kunstschaatsen'),
    description: l(
      'Three turns, brackets, rockers, counters, twizzles and loops on one foot, animated on every edge.',
      'Drieslagen, brackets, rockers, counters, twizzles en loops op één voet, geanimeerd op elke kant.'
    )
  },
  step: {
    title: l('Figure skating steps', 'Stappen bij het kunstschaatsen'),
    description: l(
      'Mohawks and choctaws: turns from one foot to the other, with entry and exit edges.',
      'Mohawks en choctaws: draaien van de ene voet op de andere, met in- en uitgangskanten.'
    )
  },
  sequence: {
    title: l('Step and choreographic sequences', 'Stappen- en choreografische series'),
    description: l(
      'Step sequences, choreographic sequences and spirals, with level features and ISU base values.',
      'Stappenseries, choreografische series en spiralen, met niveaukenmerken en ISU-basiswaarden.'
    )
  },
  move: {
    title: l('Figure skating moves: spirals, Ina Bauers and more', 'Kunstschaatsbewegingen: spiralen, Ina Bauers en meer'),
    description: l(
      'Spirals, Ina Bauers, spread eagles, hydroblades, split jumps, butterflies and backflips: moves with no ISU code of their own, animated from the side.',
      'Spiralen, Ina Bauers, spread eagles, hydroblades, spagaatsprongen, butterflies en salto\'s: bewegingen zonder eigen ISU-code, van opzij geanimeerd.'
    )
  }
};

const PAGES: Record<string, { title: L; description: L; noindex?: boolean; kind?: 'app' | 'codes' }> = {
  '/scale-of-values/': {
    title: l('ISU Scale of Values 2026-27: base values for every jump and spin', 'ISU Scale of Values 2026-27: basiswaarden van elke sprong en pirouette'),
    description: l(
      'Base values for every figure skating jump, spin and sequence in singles for 2026-27, single to quad, base level to level 4, with under-rotation, downgrade and edge calls.',
      'Basiswaarden van elke kunstschaatssprong, pirouette en serie in het enkelrijden voor 2026-27, van enkel tot viervoudig en van basis tot niveau 4, met onderrotatie, downgrade en kantcalls.'
    )
  },
  '/codes/': {
    title: l('Figure skating abbreviations: ISU element codes explained', 'Afkortingen bij het kunstschaatsen: ISU-elementcodes uitgelegd'),
    description: l(
      'What 3Lz+3T, FCCoSp4, StSq3 and calls like q, <, << and e mean on a figure skating protocol: every ISU element code explained.',
      'Wat 3Lz+3T, FCCoSp4, StSq3 en calls als q, <, << en e betekenen op een kunstschaatsprotocol: elke ISU-elementcode uitgelegd.'
    ),
    kind: 'codes'
  },
  '/programs/': {
    kind: 'app',
    title: l('My programs: figure skating program planner', 'Mijn programma\'s: kunstschaatsprogramma\'s plannen'),
    description: l(
      'Plan figure skating programs: add elements, set levels and GOE, place them on your music and on the rink, check the rules and watch a run-through.',
      'Plan kunstschaatsprogramma\'s: voeg elementen toe, kies niveaus en GOE, zet ze op je muziek en op de ijsbaan, controleer de regels en bekijk een doorloop.'
    )
  },
  '/grand-prix/': {
    kind: 'app',
    title: l('Grand Prix program library: judges’ scores by skater and element', 'Grand Prix-programmabibliotheek: juryscores per schaatser en element'),
    description: l(
      'Every Grand Prix short program and free skate as the judges scored it: search by skater, country or element like 4Lz, see each judge’s GOE and open the official ISU score sheet.',
      'Elke Grand Prix korte kür en vrije kür zoals de jury hem beoordeelde: zoek op schaatser, land of element zoals 4Lz, zie de GOE van elk jurylid en open het officiële ISU-protocol.'
    )
  },
  '/games/': {
    title: l('Figure skating quiz games', 'Kunstschaatsquizzen'),
    description: l(
      'Short games that teach you to spot jumps, read ISU abbreviations like 3Lz and CCoSp4 and know what each element is worth.',
      'Korte spellen die je leren sprongen te herkennen, ISU-afkortingen zoals 3Lz en CCoSp4 te lezen en te weten wat elk element waard is.'
    )
  },
  '/games/judge/': {
    title: l('You’re the judge: score a figure skating program against the real judges', 'Jij bent de jury: beoordeel een kunstschaatsprogramma naast de echte jury'),
    description: l(
      'Watch a real Grand Prix program, give every element a GOE and call falls, under-rotations and edges, then see how close you were to the nine judges.',
      'Kijk een echt Grand Prix-programma, geef elk element een GOE en zie vallen, onderrotaties en kanten, en ontdek hoe dicht je bij de negen juryleden zat.'
    )
  },
  '/settings/': { title: l('Settings', 'Instellingen'), description: HOME.description, noindex: true },
  '/results/': { title: l('Results', 'Resultaten'), description: HOME.description, noindex: true }
};

/** Every page worth pre-rendering, as English paths. */
export function allPaths(): string[] {
  return ['/', ...CATEGORIES.map(catPath), ...ELEMENTS.map(elementPath), ...Object.keys(PAGES)].filter((p) => p !== '/results/');
}

const ensureSlash = (p: string) => (p.endsWith('/') ? p : p + '/');

/** Find the element or page behind an English path. */
function resolve(path: string): { el?: Element; cat?: Category } {
  const parts = path.split('/').filter(Boolean);
  const cat = CATEGORIES.find((c) => CAT_SLUG[c] === parts[0]);
  if (!cat) return {};
  if (parts.length === 1) return { cat };
  const el = byId(parts[1]);
  return el && el.category === cat && parts.length === 2 ? { el, cat } : {};
}

/**
 * Head data for a router pathname such as /nl/jumps/lutz/.
 * `site` is the absolute address of the app root without a trailing slash; it is used for JSON-LD links.
 */
export function pageMeta(pathname: string, site = ''): PageMeta {
  const { lang, path: raw } = splitLang(pathname);
  const path = ensureSlash(raw);
  const tl = (x: L) => x[lang] || x.en;
  const url = (p: string) => site + localize(p, lang);
  const home = { name: BRAND, item: url('/') };

  if (path === '/') {
    return {
      title: tl(HOME.title),
      description: tl(HOME.description),
      path,
      lang,
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, url: url('/'), inLanguage: lang, description: tl(HOME.description), publisher: { '@id': site + '/#org' } },
        { '@context': 'https://schema.org', '@type': 'Organization', '@id': site + '/#org', name: BRAND, url: site + '/', logo: site + '/icon-512.png' },
        {
          '@context': 'https://schema.org',
          '@type': 'DefinedTermSet',
          '@id': url('/') + '#glossary',
          name: tl(l('Figure skating glossary', 'Kunstschaatswoordenlijst')),
          url: url('/'),
          inLanguage: lang,
          hasDefinedTerm: ELEMENTS.map((e) => ({ '@type': 'DefinedTerm', name: tl(e.name), ...(e.code ? { termCode: e.code } : {}), url: url(elementPath(e)) }))
        }
      ]
    };
  }

  const { el, cat } = resolve(path);
  if (el) {
    const kind = dicts[lang][('cat1.' + el.category) as 'cat1.jump'].toLowerCase();
    const name = tl(el.name);
    const desc = tl(el.summary) + ' ' + tl(el.description);
    return {
      title: `${name}${el.code ? ` (${el.code})` : ''}: ${lang === 'nl' ? 'kunstschaats' + kind : 'figure skating ' + kind} · ${BRAND}`,
      description: clip(desc, 158),
      path,
      lang,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'DefinedTerm',
          name,
          ...(el.code ? { termCode: el.code } : {}),
          ...(el.aka ? { alternateName: tl(el.aka) } : {}),
          description: desc,
          url: url(path),
          inLanguage: lang,
          inDefinedTermSet: url('/') + '#glossary'
        },
        breadcrumbs([home, { name: tl(CAT_META[el.category].title), item: url(catPath(el.category)) }, { name, item: url(path) }])
      ]
    };
  }
  if (cat) {
    const m = CAT_META[cat];
    return {
      title: `${tl(m.title)} · ${BRAND}`,
      description: tl(m.description),
      path,
      lang,
      jsonLd: [breadcrumbs([home, { name: tl(m.title), item: url(path) }])]
    };
  }
  const page = PAGES[path];
  if (page) {
    const name = tl(page.title).split(':')[0];
    const ld: object[] = page.noindex ? [] : [breadcrumbs([home, { name, item: url(path) }])];
    if (page.kind === 'app') {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `${BRAND}: ${name}`,
        url: url(path),
        inLanguage: lang,
        description: tl(page.description),
        applicationCategory: 'SportsApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }
      });
    }
    if (page.kind === 'codes') {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'DefinedTermSet',
        name,
        url: url(path),
        inLanguage: lang,
        hasDefinedTerm: CODE_TERMS.map((c) => ({ '@type': 'DefinedTerm', termCode: c.code, name: tl(c.name) }))
      });
    }
    return { title: `${tl(page.title)} · ${BRAND}`, description: tl(page.description), path, lang, noindex: page.noindex, jsonLd: ld };
  }
  // Quiz rounds and unknown addresses.
  return { title: BRAND, description: tl(HOME.description), path, lang, noindex: true };
}

function breadcrumbs(items: { name: string; item: string }[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.item }))
  };
}

function clip(s: string, n: number): string {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.]$/, '') + '…';
}

/** Absolute addresses of a page in both languages. */
export function alternates(path: string, site: string): Record<Lang | 'x-default', string> {
  return { en: site + path, nl: site + localize(path, 'nl'), 'x-default': site + path };
}

/** Share image for a page: one per section, made from the app's own animations (public/og/). */
export function shareImage(path: string): string {
  const first = path.split('/').filter(Boolean)[0] ?? '';
  const by: Record<string, string> = { jumps: 'jumps', spins: 'spins', turns: 'turns', steps: 'turns', sequences: 'moves', moves: 'moves', 'grand-prix': 'grand-prix', programs: 'programs' };
  return `/og/${by[first] ?? 'home'}.jpg`;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** JSON for a script tag: no "</script>" can close it early. */
const json = (o: object) => JSON.stringify(o).replace(/</g, '\\u003c');

/** The tags that go in <head>, as HTML, for the pre-renderer. `site` has no trailing slash. */
export function headHtml(m: PageMeta, site: string): string {
  const alt = alternates(m.path, site);
  const self = site + localize(m.path, m.lang);
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    m.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${self}" />`,
    ...(m.noindex ? [] : (Object.keys(alt) as (keyof typeof alt)[]).map((k) => `<link rel="alternate" hreflang="${k}" href="${alt[k]}" />`)),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${BRAND}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:url" content="${self}" />`,
    `<meta property="og:image" content="${site}${shareImage(m.path)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(m.title)}" />`,
    `<meta property="og:locale" content="${m.lang === 'nl' ? 'nl_NL' : 'en_GB'}" />`,
    `<meta property="og:locale:alternate" content="${m.lang === 'nl' ? 'en_GB' : 'nl_NL'}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...(m.jsonLd ?? []).map((o) => `<script type="application/ld+json">${json(o)}</script>`)
  ];
  return tags.join('\n    ');
}

/** Keep the head in step after moving between pages in the app. */
export function applyHead(m: PageMeta, site: string) {
  document.title = m.title;
  document.documentElement.lang = m.lang;
  const set = (sel: string, make: () => HTMLElement, attr: string, value: string | null) => {
    let node = document.head.querySelector(sel);
    if (value === null) return node?.remove();
    if (!node) document.head.appendChild((node = make()));
    node.setAttribute(attr, value);
  };
  const meta = (key: string, prop = false) => () => {
    const n = document.createElement('meta');
    n.setAttribute(prop ? 'property' : 'name', key);
    return n;
  };
  const link = (rel: string, hreflang?: string) => () => {
    const n = document.createElement('link');
    n.rel = rel;
    if (hreflang) n.hreflang = hreflang;
    return n;
  };
  const self = site + localize(m.path, m.lang);
  set('meta[name="description"]', meta('description'), 'content', m.description);
  set('meta[name="robots"]', meta('robots'), 'content', m.noindex ? 'noindex' : null);
  set('link[rel="canonical"]', link('canonical'), 'href', m.noindex ? null : self);
  const alt = alternates(m.path, site);
  for (const k of Object.keys(alt) as (keyof typeof alt)[]) set(`link[rel="alternate"][hreflang="${k}"]`, link('alternate', k), 'href', m.noindex ? null : alt[k]);
  set('meta[property="og:title"]', meta('og:title', true), 'content', m.title);
  set('meta[property="og:description"]', meta('og:description', true), 'content', m.description);
  set('meta[property="og:url"]', meta('og:url', true), 'content', self);
  set('meta[property="og:image"]', meta('og:image', true), 'content', site + shareImage(m.path));
}
