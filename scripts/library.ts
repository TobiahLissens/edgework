/**
 * Keeps the Grand Prix library up to date. Run with `npm run library -- <command>`.
 *
 *   add <event-url> [--name "NHK Trophy 2025"]
 *       Read every singles "Judges details per skater" PDF linked from an event's
 *       results page, e.g. https://results.isu.org/results/season2526/gpusa2025/
 *   discover <season>
 *       Look for the season's Grand Prix events (2025-26 or 2526) and add the new ones.
 *   refresh [<season>]
 *       Read every event already in the library again (all seasons, or one).
 *   file <pdf> --url <pdf-url> [--event-url <event-url>] [--name "..."]
 *       Add a PDF you downloaded yourself; --url is where it was published, for the link back.
 *
 * Files: public/library/<season>.json and public/library/index.json. Nothing is
 * changed for an event unless all its sheets were read and every program checks out
 * (element scores add up to the printed element score); problems are listed instead.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parseProtocol, pdfText } from '../src/lib/protocol';
import { buildIndex, checkProgram, fallbackName, mergeEvent, seasonJson, seasonOf, toLibPrograms, type LibEvent, type LibProgram, type LibSeason, type LibSheet } from '../src/lib/library';

const DIR = join(import.meta.dirname, '..', 'public', 'library');
const HOST = 'https://results.isu.org/results/';
const UA = 'Edgework library updater (figure skating learning app)';
/** Grand Prix folder prefixes tried by `discover`, with the calendar year (gpusa2025); the Final is gpf2025. */
const GP = ['gpusa', 'gpcan', 'gpchn', 'gpfra', 'gpfin', 'gpjpn', 'gpita', 'gpgbr', 'gprus', 'gpesp'];
const STANDARD = ['FSKMSINGLES', 'FSKWSINGLES'].flatMap((d) => ['QUAL000100', 'FNL-000100'].map((s) => `${d}-----------${s}--_JudgesDetailsperSkater.pdf`));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let last = 0;
/** One request a second at most, to be gentle with the results site. */
async function get(url: string): Promise<Response | null> {
  const wait = last + 1000 - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
    return res.ok ? res : null;
  } catch (e) {
    console.warn(`  could not fetch ${url}: ${(e as Error).message}`);
    return null;
  }
}

function load(season: string): LibSeason {
  const f = join(DIR, `${season}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as LibSeason) : { season, events: [], programs: [] };
}

function save(s: LibSeason) {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(join(DIR, `${s.season}.json`), seasonJson(s));
  const all = readdirSync(DIR).filter((f) => /^\d{4}-\d\d\.json$/.test(f)).map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as LibSeason);
  writeFileSync(join(DIR, 'index.json'), JSON.stringify(buildIndex(all, new Date().toISOString().slice(0, 10)), null, 1) + '\n');
}

async function readSheet(data: Uint8Array, url: string): Promise<{ sheet: LibSheet; programs: (sh: number, ev: string) => LibProgram[] } | string> {
  let text;
  try {
    text = await pdfText(pdfjs, data);
  } catch (e) {
    return `${url}: not a readable PDF (${(e as Error).message})`;
  }
  const parsed = parseProtocol(text.lines, text.pages);
  if (!parsed?.skaters.length) return `${url}: no skaters found; is it a judges' details sheet?`;
  return {
    sheet: { url, title: parsed.title, category: parsed.category, segment: parsed.segment, level: parsed.level },
    programs: (sh, ev) => toLibPrograms(parsed, ev, sh)
  };
}

/** Store an event if every sheet and program checks out; otherwise list the problems. */
function store(ev: LibEvent, read: Awaited<ReturnType<typeof readSheet>>[]): boolean {
  const problems = read.filter((r): r is string => typeof r === 'string');
  const ok = read.filter((r) => typeof r !== 'string');
  const programs = ok.flatMap((r, i) => r.programs(i, ev.id));
  for (const p of programs) for (const m of checkProgram(p)) problems.push(`${p.name} (${ok[p.sh].sheet.title}): ${m}`);
  if (!ok.length) problems.push('no singles judges’ details found');
  if (problems.length) {
    console.error(`✗ ${ev.name}: not changed`);
    for (const m of problems) console.error('  - ' + m);
    return false;
  }
  const stored = { ...ev, sheets: ok.map((r) => r.sheet) };
  save(mergeEvent(load(ev.season), stored, programs));
  console.log(`✓ ${ev.name}: ${stored.sheets.length} sheets, ${programs.length} programs`);
  return true;
}

async function addEvent(eventUrl: string, name?: string): Promise<boolean> {
  const url = eventUrl.replace(/(index\.html?)?$/, '').replace(/\/?$/, '/');
  const season = seasonOf(url);
  const id = /\/([a-z0-9]+)\/$/.exec(url)?.[1];
  if (!season || !id) {
    console.error(`✗ ${eventUrl}: expected an event address like ${HOST}season2526/gpusa2025/`);
    return false;
  }
  const page = (await get(url)) ?? (await get(url + 'index.htm'));
  const html = page ? await page.text() : '';
  // Singles judges' details linked from the event page; else the standard file names.
  const linked = [...html.matchAll(/href="([^"]*SINGLES[^"]*_JudgesDetailsperSkater\.pdf)"/gi)].map((m) => new URL(m[1], url).href);
  const pdfs = [...new Set(linked.length ? linked : STANDARD.map((f) => url + f))];
  const title = /<title>([^<]+)<\/title>/i.exec(html)?.[1].trim();
  // Grand Prix events get their usual name; others take the page title.
  const fb = fallbackName(id);
  const known = !/^[A-Z]+ \d{4}$/.test(fb);
  const ev: LibEvent = { id, season, name: name ?? (known || !title ? fb : title), url, updated: new Date().toISOString().slice(0, 10), sheets: [] };
  const read = [];
  for (const pdf of pdfs) {
    const res = await get(pdf);
    if (!res) { if (linked.length) read.push(`${pdf}: could not download`); continue; }
    read.push(await readSheet(new Uint8Array(await res.arrayBuffer()), pdf));
  }
  return store(ev, read);
}

/** "2025-26" or "2526" -> ["2025-26", "season2526", 2025]. */
function seasonArg(a = ''): [string, string, number] {
  const m = /^(?:20)?(\d\d)-?(\d\d)$/.exec(a.trim());
  if (!m) throw new Error(`expected a season like 2025-26, got "${a}"`);
  return [`20${m[1]}-${m[2]}`, `season${m[1]}${m[2]}`, 2000 + Number(m[1])];
}

async function discover(arg: string) {
  const [season, folder, year] = seasonArg(arg);
  const known = new Set(load(season).events.map((e) => e.id));
  const ids = [...GP.map((p) => p + year), `gpf${year}`].filter((id) => !known.has(id));
  console.log(`${season}: ${known.size} events in the library, looking for ${ids.length} more`);
  let added = 0;
  for (const id of ids) {
    const url = `${HOST}${folder}/${id}/`;
    if (!(await get(url)) && !(await get(url + 'index.htm'))) continue;
    if (await addEvent(url)) added++;
  }
  console.log(`${added} events added`);
}

async function refresh(arg?: string) {
  const seasons = arg ? [seasonArg(arg)[0]] : readdirSync(DIR).filter((f) => /^\d{4}-\d\d\.json$/.test(f)).map((f) => f.slice(0, 7));
  for (const s of seasons) for (const ev of load(s).events) await addEvent(ev.url, ev.name);
}

async function addFile(file: string, pdfUrl: string, eventUrl?: string, name?: string) {
  const evUrl = eventUrl ?? pdfUrl.replace(/[^/]*$/, '');
  const season = seasonOf(evUrl);
  const id = /\/([a-z0-9]+)\/$/.exec(evUrl)?.[1];
  if (!season || !id) throw new Error('--url (or --event-url) must be an ISU results address with a season folder');
  const existing = load(season).events.find((e) => e.id === id);
  // Keep the event's other sheets: read them again from the site, then add this one.
  const read = [];
  for (const sh of existing?.sheets ?? []) {
    if (sh.url === pdfUrl) continue;
    const res = await get(sh.url);
    read.push(res ? await readSheet(new Uint8Array(await res.arrayBuffer()), sh.url) : `${sh.url}: could not download`);
  }
  read.push(await readSheet(new Uint8Array(readFileSync(file)), pdfUrl));
  const ev: LibEvent = { id, season, name: name ?? existing?.name ?? fallbackName(id), url: evUrl, updated: new Date().toISOString().slice(0, 10), sheets: [] };
  if (!store(ev, read)) process.exitCode = 1;
}

function flag(args: string[], f: string): string | undefined {
  const i = args.indexOf(f);
  return i >= 0 ? args[i + 1] : undefined;
}

const [cmd, ...args] = process.argv.slice(2);
const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
try {
  if (cmd === 'add' && positional[0]) { if (!(await addEvent(positional[0], flag(args, '--name')))) process.exitCode = 1; }
  else if (cmd === 'discover' && positional[0]) await discover(positional[0]);
  else if (cmd === 'refresh') await refresh(positional[0]);
  else if (cmd === 'file' && positional[0] && flag(args, '--url')) await addFile(positional[0], flag(args, '--url')!, flag(args, '--event-url'), flag(args, '--name'));
  else {
    console.log(readFileSync(new URL(import.meta.url), 'utf8').split('*/')[0].replace(/^\/\*\*?|^ \* ?/gm, ''));
    process.exitCode = cmd ? 1 : 0;
  }
} catch (e) {
  console.error('✗ ' + (e as Error).message);
  process.exitCode = 1;
}
