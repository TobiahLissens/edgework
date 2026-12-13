import type { Category, Element } from '../data/elements';
import type { Lang } from './settings';

/** English path segments, used for both languages: Dutch pages only add a /nl prefix. */
export const CAT_SLUG: Record<Category, string> = {
  jump: 'jumps',
  spin: 'spins',
  turn: 'turns',
  step: 'steps',
  sequence: 'sequences',
  move: 'moves'
};
export const CATEGORIES = Object.keys(CAT_SLUG) as Category[];

export const elementPath = (el: Pick<Element, 'id' | 'category'>) => `/${CAT_SLUG[el.category]}/${el.id}/`;
export const catPath = (c: Category | 'all') => (c === 'all' ? '/' : `/${CAT_SLUG[c]}/`);

/** Add the language prefix to an English path such as /jumps/lutz/. */
export function localize(path: string, lang: Lang): string {
  if (lang === 'en') return path;
  return path === '/' ? '/nl/' : '/nl' + path;
}

/** Split a router pathname into its language and the English path. */
export function splitLang(pathname: string): { lang: Lang; path: string } {
  if (pathname === '/nl' || pathname.startsWith('/nl/')) return { lang: 'nl', path: pathname.slice(3) || '/' };
  return { lang: 'en', path: pathname || '/' };
}
