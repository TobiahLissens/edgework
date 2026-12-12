import type { Lang } from './settings';

const W = {
  en: { L: 'left', R: 'right', F: 'forward', B: 'back', O: 'outside', I: 'inside' },
  nl: { L: 'linker', R: 'rechter', F: 'voorwaartse', B: 'achterwaartse', O: 'buitenkant', I: 'binnenkant' }
};

/** "LBO" -> "Left back outside" / "Linker achterwaartse buitenkant". */
export function edgeName(code: string, lang: Lang, withFoot = true): string {
  const w = W[lang];
  const [f, d, e] = code.split('') as ['L' | 'R', 'F' | 'B', 'O' | 'I'];
  const s = (withFoot ? w[f] + ' ' : '') + w[d] + ' ' + w[e];
  return s[0].toUpperCase() + s.slice(1);
}

/** "back outside" without the foot, lower case, for use inside a sentence. */
export function edgePhrase(code: string, lang: Lang): string {
  const w = W[lang];
  return w[code[1] as 'F' | 'B'] + ' ' + w[code[2] as 'O' | 'I'];
}
