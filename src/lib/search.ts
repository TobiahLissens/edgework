import { ELEMENTS, type Element } from '../data/elements';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/** Map an ISU code someone typed (3Lz, 2A<, FCCoSp4, StSq3) to the element it belongs to. */
export function elementForCode(raw: string): Element | undefined {
  const s = raw.trim();
  const jump = s.match(/^[1-5]?(T|S|Lo|F|Lz|A|Eu)(e|!)?(q|<<|<)?$/i);
  if (jump) {
    const j = jump[1].toLowerCase();
    return ELEMENTS.find((e) => e.category === 'jump' && e.code.toLowerCase() === j);
  }
  const spin = s.match(/^F?C?(U|S|C|L|Co)Sp[B1-4]?V?$/i);
  if (spin) {
    const pos = spin[1].toLowerCase();
    return ELEMENTS.find((e) => e.spin && e.spin.position.toLowerCase() === pos);
  }
  if (/^StSq[B1-4]?$/i.test(s)) return ELEMENTS.find((e) => e.id === 'step-sequence');
  if (/^ChSq1?$/i.test(s)) return ELEMENTS.find((e) => e.id === 'choreo-sequence');
  if (/^ChSp1?$/i.test(s)) return ELEMENTS.find((e) => e.id === 'choreo-spin');
  return undefined;
}

function haystack(e: Element): string[] {
  return [e.name.en, e.name.nl, e.aka?.en ?? '', e.aka?.nl ?? '', e.code, ...(e.keywords ?? [])].map(norm).filter(Boolean);
}

export function search(q: string, list: Element[] = ELEMENTS): Element[] {
  const query = norm(q);
  if (!query) return list;
  const byCode = elementForCode(q);
  const hits = list.filter((e) => {
    if (byCode && e.id === byCode.id) return true;
    return haystack(e).some((h) => h.includes(query)) || norm(e.summary.en).includes(query) || norm(e.summary.nl).includes(query);
  });
  return hits;
}

function lev(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Closest names to a query with no results, for "did you mean". */
export function suggest(q: string, max = 3): Element[] {
  const query = norm(q);
  if (query.length < 3) return [];
  return ELEMENTS.map((e) => ({ e, d: Math.min(...haystack(e).map((h) => lev(query, h.slice(0, Math.max(query.length, 3))))) }))
    .filter((x) => x.d <= Math.max(2, Math.floor(query.length / 3)))
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((x) => x.e);
}
