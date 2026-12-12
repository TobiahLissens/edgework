import { createContext, useContext } from 'react';
import { useSettings, type Lang } from '../lib/settings';
import { localize } from '../lib/paths';
import { en } from './en';
import { nl } from './nl';

export type Dict = typeof en;
export type L = { en: string; nl: string };

export const dicts: Record<Lang, Dict> = { en, nl };

/** The language of the page being shown, taken from its address (/nl/… is Dutch). */
export const LangContext = createContext<Lang | null>(null);

/** Translate a UI key, with {name} placeholders filled from vars. */
export function useT() {
  const { settings } = useSettings();
  const lang = useContext(LangContext) ?? settings.lang;
  const d = dicts[lang];
  const t = (key: keyof Dict, vars?: Record<string, string | number>): string => {
    let s: string = d[key] ?? en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(v));
    return s;
  };
  /** Pick the right language from an inline {en, nl} pair. */
  const tl = (l: L | undefined): string => (l ? l[lang] || l.en : '');
  /** Turn an English path into a link for the current language. */
  const to = (path: string) => localize(path, lang);
  return { t, tl, lang, to };
}
