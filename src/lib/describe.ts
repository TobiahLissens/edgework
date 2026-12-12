import type { Lang } from './settings';

const ROT = {
  en: ['', 'Single', 'Double', 'Triple', 'Quad', 'Quint'],
  nl: ['', 'Enkele', 'Dubbele', 'Driedubbele', 'Viervoudige', 'Vijfvoudige']
};
const JUMP = {
  en: { T: 'toe loop', S: 'Salchow', Lo: 'loop', F: 'flip', Lz: 'Lutz', A: 'Axel' },
  nl: { T: 'toeloop', S: 'salchow', Lo: 'loop', F: 'flip', Lz: 'Lutz', A: 'Axel' }
} as const;
const CALL = {
  en: { e: 'wrong edge', '!': 'unclear edge', q: 'landed on the quarter', '<': 'under-rotated', '<<': 'downgraded' },
  nl: { e: 'verkeerde kant', '!': 'onduidelijke kant', q: 'geland op het kwart', '<': 'onderroteerd', '<<': 'gedowngraded' }
} as const;
const POS = {
  en: { U: 'upright spin', S: 'sit spin', C: 'camel spin', L: 'layback spin', Co: 'combination spin' },
  nl: { U: 'staande pirouette', S: 'zitpirouette', C: 'camelpirouette', L: 'laybackpirouette', Co: 'combinatiepirouette' }
} as const;

/** Plain-language meaning of an ISU code, e.g. "3Lz<" -> "Triple Lutz, under-rotated". */
export function describeCode(code: string, lang: Lang): string {
  if (code.includes('+')) return code.split('+').map((c) => describeCode(c, lang)).join(' + ');
  const j = code.match(/^([1-5])(T|S|Lo|F|Lz|A)(e|!)?(q|<<|<)?$/);
  if (j) {
    const calls = [j[3], j[4]].filter(Boolean).map((c) => CALL[lang][c as keyof (typeof CALL)['en']]);
    const name = ROT[lang][Number(j[1])] + ' ' + JUMP[lang][j[2] as keyof (typeof JUMP)['en']];
    return name + (calls.length ? ', ' + calls.join(', ') : '');
  }
  const s = code.match(/^(F)?(C)?(U|S|C|L|Co)Sp([B1-4])$/);
  if (s) {
    const bits: string[] = [];
    if (s[1]) bits.push(lang === 'nl' ? 'vliegende' : 'flying');
    if (s[2]) bits.push(lang === 'nl' ? 'voetwissel-' : 'change-foot');
    const pos = POS[lang][s[3] as keyof (typeof POS)['en']];
    let name = lang === 'nl' && s[2] ? bits.slice(0, -1).concat('voetwissel' + pos).join(' ') : [...bits, pos].join(' ');
    name = name[0].toUpperCase() + name.slice(1);
    return name + ', ' + (lang === 'nl' ? 'niveau ' : 'level ') + (s[4] === 'B' ? (lang === 'nl' ? 'basis' : 'basic') : s[4]);
  }
  const q = code.match(/^StSq([B1-4])$/);
  if (q) return (lang === 'nl' ? 'Stappenserie, niveau ' : 'Step sequence, level ') + (q[1] === 'B' ? (lang === 'nl' ? 'basis' : 'basic') : q[1]);
  if (code === 'ChSq1') return lang === 'nl' ? 'Choreografische serie' : 'Choreographic sequence';
  if (code === 'ChSp1') return lang === 'nl' ? 'Choreografische pirouette' : 'Choreographic spin';
  return code;
}
