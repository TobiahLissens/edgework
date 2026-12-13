import type { Category, Level, Segment } from './program';
import { isValid } from './program';

/**
 * Reading ISU "Judges details per skater" protocols (the PDFs from ISUCalcFS /
 * Swiss Timing): one block per skater with the executed elements and every
 * judge's grade. The PDF is turned into lines of text first (see readPdfLines);
 * everything here works on those lines, so it can be tested without a PDF.
 */

/** One line of a page: its text pieces from left to right. */
export type Line = string[];

export interface SheetElement {
  /** Order in the program, 1-based. */
  no: number;
  /** The code as printed, with the panel's calls: 4Lzq, 3F!+3T, CCoSp3V. */
  code: string;
  /** Marks from the Info column: F (fall), q, <, <<, e, !, *, ... */
  info: string[];
  bv: number;
  /** Base value raised by 10% for the second half (the x mark). */
  bonus: boolean;
  goe: number;
  judges: number[];
  panel: number;
}

export interface SheetSkater {
  rank: number;
  name: string;
  nation: string;
  total: number;
  tes: number;
  pcs: number;
  deductions: number;
  elements: SheetElement[];
  /** The PDF page the skater's block starts on, 1-based, when known. */
  page?: number;
}

export interface Sheet {
  /** The heading as printed, e.g. "MEN SHORT PROGRAM". */
  title: string;
  segment?: Segment;
  category?: Category;
  level: Level;
  skaters: SheetSkater[];
}

const NUM = /^-?\d+\.\d+$/;
const INT = /^-?\d+$/;
const NATION = /^[A-Z][A-Z0-9]{1,4}$/;
const INFO = /^(F|q|<|<<|e|!|\*|x|S|REP|SEQ|COMBO|<<\*|<\*|q\*)$/;

/** Turn a protocol's lines into skaters, or null when it is not a judges' details sheet. */
export function parseProtocol(lines: Line[], pages?: number[]): Sheet | null {
  let title = '';
  const skaters: SheetSkater[] = [];
  let cur: SheetSkater | null = null;
  let sawHeader = false;
  for (const [i, raw] of lines.entries()) {
    const l = raw.map((s) => s.trim()).filter(Boolean);
    if (!l.length) continue;
    const text = l.join(' ');
    if (/JUDGES DETAILS PER SKATER/i.test(text)) { sawHeader = true; continue; }
    if (!title && /(SHORT PROGRAM|FREE SKATING|FREE SKATE|FREE PROGRAM|RHYTHM DANCE|FREE DANCE)/i.test(text) && l.length <= 3) { title = text; continue; }
    const s = skaterRow(l);
    if (s) { if (pages?.[i]) s.page = pages[i]; cur = s; skaters.push(s); continue; }
    const e = cur ? elementRow(l) : null;
    if (cur && e && e.no === cur.elements.length + 1) cur.elements.push(e);
  }
  if (!skaters.length || !(sawHeader || skaters.some((s) => s.elements.length))) return null;
  return { title, ...describeTitle(title), skaters: skaters.filter((s) => s.elements.length) };
}

/** "1 | Ilia MALININ | USA | 12 | 114.81 | 68.40 | 46.41 | 0.00" */
function skaterRow(l: string[]): SheetSkater | null {
  if (l.length < 7 || !INT.test(l[0])) return null;
  const nums = l.slice(-4);
  if (!nums.every((n) => NUM.test(n))) return null;
  // Rank, name (one or more pieces), nation, starting number, then the four scores.
  const rest = l.slice(1, -4);
  if (rest.length < 3 || !INT.test(rest[rest.length - 1]) || !NATION.test(rest[rest.length - 2])) return null;
  const name = rest.slice(0, -2).join(' ');
  if (!/[a-z]/i.test(name)) return null;
  const [total, tes, pcs, ded] = nums.map(Number);
  return { rank: Number(l[0]), name, nation: rest[rest.length - 2], total, tes, pcs, deductions: ded, elements: [] };
}

/** "4 | 4Lz+3T | 17.27 | x | 3.61 | 3 | 4 | ... | 20.88", with Info marks after the code. */
function elementRow(l: string[]): SheetElement | null {
  if (l.length < 5 || !/^\d{1,2}$/.test(l[0]) || !/^[0-9A-Za-z][0-9A-Za-z+!<>*]*$/.test(l[1])) return null;
  let i = 2;
  const info: string[] = [];
  while (i < l.length && !NUM.test(l[i])) {
    // An Info cell can hold several marks in one piece ("F q", "!,q" or "<<").
    for (const m of l[i].split(/[\s,]+/).filter(Boolean)) if (INFO.test(m)) info.push(m); else return null;
    i++;
  }
  if (!NUM.test(l[i] ?? '')) return null;
  const bv = Number(l[i++]);
  let bonus = false;
  if (l[i] === 'x') { bonus = true; i++; }
  if (!NUM.test(l[i] ?? '')) return null;
  const goe = Number(l[i++]);
  const last = l[l.length - 1];
  if (!NUM.test(last)) return null;
  // Judges' grades; a judge whose grade was dropped (e.g. for a late entry) shows "-".
  const cells = l.slice(i, -1);
  const judges = cells.filter((g) => INT.test(g)).map(Number);
  // An invalid element (*) has no grades at all: every judge shows "-".
  if (!judges.length && !(cells.length && cells.every((g) => g === '-'))) return null;
  return { no: Number(l[0]), code: l[1], info: info.filter((m) => m !== 'x'), bv, bonus: bonus || info.includes('x'), goe, judges, panel: Number(last) };
}

function describeTitle(title: string): { segment?: Segment; category?: Category; level: Level } {
  const t = title.toUpperCase();
  const segment: Segment | undefined = /SHORT/.test(t) ? 'sp' : /FREE SKAT|FREE PROGRAM/.test(t) ? 'fs' : undefined;
  const category: Category | undefined = /\b(WOMEN|LADIES|GIRLS)\b/.test(t) ? 'women' : /\b(MEN|BOYS)\b/.test(t) ? 'men' : undefined;
  return { segment, category, level: /JUNIOR/.test(t) ? 'junior' : 'senior' };
}

/**
 * The panel's grade for an element: the judges' grades without the highest and the
 * lowest, averaged, as the ISU does for GOE, then rounded to a whole grade.
 */
export function panelGrade(judges: number[]): number {
  if (!judges.length) return 0;
  const g = [...judges].sort((a, b) => a - b);
  const kept = g.length > 2 ? g.slice(1, -1) : g;
  const mean = kept.reduce((a, b) => a + b, 0) / kept.length;
  return Math.max(-5, Math.min(5, Math.sign(mean) * Math.round(Math.abs(mean))));
}

export interface SimplifyOpts {
  /** Drop the calls (<, <<, q, e, !) so the plan holds what was meant. */
  clean: boolean;
  /** Every jump one revolution less (not below a single). */
  fewerRevs: boolean;
  /** Spins and step sequences at level 2 at most. */
  levelCap: boolean;
  /** Keep the panel's grade; otherwise every element starts at 0. */
  keepGoe: boolean;
}

export const DEFAULT_SIMPLIFY: SimplifyOpts = { clean: true, fewerRevs: false, levelCap: false, keepGoe: true };

const JUMP_PART = /^([1-5])(T|S|Lo|F|Lz|A)(e|!)?(q|<<|<)?$/;

/** A jump the panel did not count: no revolutions in its code ("Lz", "A"), worth nothing. */
const NOT_COUNTED = /^(T|S|Lo|F|Lz|A)(e|!)?(q|<<|<)?$/;

/**
 * The code to plan for an element. Protocol-only marks always go: the invalid star,
 * +REP, +SEQ and +COMBO; the Euler's "1Eu" (with any calls) becomes Eu; jumps the
 * panel did not count are left out; a spin or step sequence without a level gets
 * level B. An empty code means nothing is left to plan.
 */
export function planCode(code: string, o: SimplifyOpts): string {
  const parts = code
    .replace(/\*/g, '')
    .split('+')
    .filter((p) => !/^(REP|SEQ|COMBO)$/i.test(p) && !NOT_COUNTED.test(p))
    .map((p) => (/^1?Eu(q|<<|<)?$/.test(p) ? 'Eu' : p));
  // An Euler only links two jumps: one left at either end has nothing to link.
  while (parts[0] === 'Eu') parts.shift();
  while (parts[parts.length - 1] === 'Eu') parts.pop();
  return parts
    .map((p) => {
      const j = JUMP_PART.exec(p);
      if (j) {
        let revs = Number(j[1]);
        if (o.fewerRevs) revs = Math.max(1, revs - 1);
        return `${revs}${j[2]}${o.clean ? '' : (j[3] ?? '') + (j[4] ?? '')}`;
      }
      if (/(Sp|StSq)$/.test(p)) return p + 'B';
      if (o.levelCap) {
        const lv = /^(.*(?:Sp|StSq))([1-4])(V?)$/.exec(p);
        if (lv && Number(lv[2]) > 2) return `${lv[1]}2${lv[3]}`;
      }
      return p;
    })
    .join('+');
}

/** One element of the sheet and what goes in the plan; code is empty when nothing does. */
export interface PlannedRow { el: SheetElement; code: string; grade: number; known: boolean }

export function planRows(s: SheetSkater, o: SimplifyOpts): PlannedRow[] {
  return s.elements.map((el) => {
    const code = planCode(el.code, o);
    return { el, code, grade: code && o.keepGoe ? panelGrade(el.judges) : 0, known: !!code && isValid(code) };
  });
}

/** A PDF's text as lines, top to bottom on each page, with the page each line is on. */
export interface PdfText { lines: Line[]; pages: number[] }

/** The part of pdf.js this needs; the browser build and the Node build both have it. */
type PdfJs = Pick<typeof import('pdfjs-dist'), 'getDocument'>;

/** Read a PDF's text with a given pdf.js build: shared by the app and the library script. */
export async function pdfText(pdfjs: PdfJs, data: Uint8Array): Promise<PdfText> {
  const task = pdfjs.getDocument({ data });
  const out: PdfText = { lines: [], pages: [] };
  try {
    const doc = await task.promise;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const rows: { y: number; items: { x: number; s: string }[] }[] = [];
      for (const it of content.items) {
        if (!('str' in it) || !it.str.trim()) continue;
        const x = it.transform[4], y = it.transform[5];
        let row = rows.find((r) => Math.abs(r.y - y) <= 2);
        if (!row) rows.push((row = { y, items: [] }));
        row.items.push({ x, s: it.str });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) {
        out.lines.push(r.items.sort((a, b) => a.x - b.x).map((i) => i.s));
        out.pages.push(n);
      }
    }
  } finally {
    void task.destroy();
  }
  return out;
}

/** Read a PDF in the browser. Loads the PDF reader on first use. */
export async function readPdfText(data: ArrayBuffer): Promise<PdfText> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfText(pdfjs, new Uint8Array(data));
}
