import { useSettings, type Lang } from '../lib/settings';
import { en } from './en';
import { nl } from './nl';

export type Dict = typeof en;
export type L = { en: string; nl: string };

const dicts: Record<Lang, Dict> = { en, nl };

/** Translate a UI key, with {name} placeholders filled from vars. */
export function useT() {
  const { settings } = useSettings();
  const d = dicts[settings.lang];
  const t = (key: keyof Dict, vars?: Record<string, string | number>): string => {
    let s: string = d[key] ?? en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(v));
    return s;
  };
  /** Pick the right language from an inline {en, nl} pair. */
  const tl = (l: L | undefined): string => (l ? l[settings.lang] || l.en : '');
  return { t, tl, lang: settings.lang };
}
