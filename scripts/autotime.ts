// Times the judge game's programs from local copies of the ISU segment replays.
//
//   npm run autotime -- <video files or folders> [--jobs 3] [--fps 2] [--box x,y,w,h] [--write]
//   npm run autotime -- --frame <video> <seconds>     save one frame as PNG, to check or pick the box
//
// Each file is matched to a replay in public/library/videos.json by the YouTube id in its name (as in
// "Title [id].mp4"), by the segment key ("gpjpn2026.0.mp4") or by the replay's title. Times are seconds into
// the file, so the file must be the whole replay as published, not cut.
//
// The live TES box is found by itself (OCR of a few frames across the video; --box overrides it, as
// fractions of the frame). ffmpeg then feeds the box a few times a second to Tesseract, and the readings
// go through the same matching as the in-browser tool (src/lib/autotime.ts). Readings are kept in
// autotime-out/, so a stopped run carries on where it was. --write adds what was found to videos.json,
// leaving entries that were timed by hand alone.

import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { assign, findRuns, otsu, parseTes, type Reading } from '../src/lib/autotime';
import type { LibProgram, LibSeason } from '../src/lib/library';
import type { JudgeVideo, VideoDb } from '../src/lib/judge';

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, '..');
const LIB = join(ROOT, 'public/library');
const OUT = join(ROOT, 'autotime-out');
const SCALE = 3, PAD = 12;
const VIDEO = /\.(mp4|mkv|webm|mov|m4v|ts)$/i;

interface Box { x: number; y: number; w: number; h: number }
interface Job { file: string; seg: string; id: string }
interface Saved { file: string; seg: string; id: string; box: Box; fps: number; upTo: number; done: boolean; readings: Reading[] }

// ---------- arguments

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const flag = (name: string) => {
  const i = args.indexOf(name);
  if (i >= 0) args.splice(i, 1);
  return i >= 0;
};

// ---------- video helpers

async function probe(file: string): Promise<{ w: number; h: number; dur: number }> {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', file]);
  const j = JSON.parse(stdout);
  return { w: j.streams[0].width, h: j.streams[0].height, dur: Number(j.format.duration) };
}

async function frameAt(file: string, t: number, png: string, vf?: string) {
  await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', file, ...(vf ? ['-vf', vf] : []), '-frames:v', '1', png]);
}

/**
 * Where the live TES number sits: OCR of frames spread over the video, keeping numbers like 45.67.
 * The spot where such numbers show most often, with the most different values, wins; a "TES" label beside
 * it counts double.
 */
async function findBox(file: string, w: number, h: number, dur: number, tmp: string): Promise<Box | null> {
  const spots = new Map<string, { n: number; vals: Set<number>; tes: number; boxes: Box[] }>();
  const N = 40;
  for (let i = 0; i < N; i++) {
    const t = dur * (0.05 + (0.9 * i) / (N - 1));
    const png = join(tmp, 'probe.png');
    await frameAt(file, t, png);
    const { stdout } = await run('tesseract', [png, '-', '--psm', '11', 'tsv'], { maxBuffer: 1 << 24 }).catch(() => ({ stdout: '' }));
    const words = stdout.split('\n').slice(1).map((l) => l.split('\t')).filter((c) => c.length >= 12 && c[11].trim())
      .map((c) => ({ x: +c[6], y: +c[7], w: +c[8], h: +c[9], text: c[11].trim() }));
    for (const word of words) {
      const v = /^\d{1,3}[.,]\d{2}$/.test(word.text) ? parseTes(word.text) : null;
      if (v === null) continue;
      const key = `${Math.round((word.x + word.w) / (w / 40))},${Math.round((word.y + word.h / 2) / (h / 40))}`;
      const s = spots.get(key) ?? { n: 0, vals: new Set(), tes: 0, boxes: [] };
      s.n++;
      s.vals.add(v);
      s.boxes.push(word);
      if (words.some((o) => /^TES$/i.test(o.text) && Math.abs(o.y - word.y) < word.h && o.x < word.x && word.x - o.x < 6 * word.h)) s.tes++;
      spots.set(key, s);
    }
  }
  const best = [...spots.values()].filter((s) => s.vals.size >= 3).sort((a, b) => b.vals.size + b.tes - (a.vals.size + a.tes))[0];
  if (!best) return null;
  // The spot from the words' edges (near-extremes, so a stray misread does not stretch it: a longer number
  // such as 100.00 seen anywhere still widens it), with a little air. Not wider, or a label beside it
  // would be read too.
  const pick = (xs: number[], q: number) => xs.sort((p, r) => p - r)[Math.min(xs.length - 1, Math.floor(xs.length * q))];
  const x1 = pick(best.boxes.map((b) => b.x), 0.1), x2 = pick(best.boxes.map((b) => b.x + b.w), 0.9);
  const y = pick(best.boxes.map((b) => b.y), 0.5), bh = pick(best.boxes.map((b) => b.h), 0.5);
  return clamp({ x: x1 - bh * 0.3, y: y - bh * 0.4, w: x2 - x1 + bh * 0.6, h: bh * 1.8 }, w, h);
}

function clamp(b: Box, w: number, h: number): Box {
  const x = Math.max(0, Math.round(b.x)), y = Math.max(0, Math.round(b.y));
  const bw = Math.min(w - x, Math.round(b.w)), bh = Math.min(h - y, Math.round(b.h));
  // ffmpeg's crop wants even sizes for some formats.
  return { x, y, w: bw - (bw % 2), h: bh - (bh % 2) };
}

/** Black text on white, padded, as a PGM file Tesseract can read: the same clean-up as the browser tool. */
function toPgm(gray: Uint8Array, w: number, h: number): Buffer {
  const cut = otsu(gray as unknown as number[]);
  let light = 0;
  for (const g of gray) if (g > cut) light++;
  const invert = light < gray.length / 2;
  const W = w + 2 * PAD, H = h + 2 * PAD;
  const head = Buffer.from(`P5\n${W} ${H}\n255\n`);
  const px = Buffer.alloc(W * H, 255);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) px[(y + PAD) * W + x + PAD] = gray[y * w + x] > cut !== invert ? 255 : 0;
  return Buffer.concat([head, px]);
}

function changed(a: Uint8Array | null, b: Uint8Array): number {
  if (!a || a.length !== b.length) return 255;
  let d = 0;
  for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]);
  return d / (a.length / 4);
}

// ---------- reading one video

async function readVideo(job: Job, fps: number, boxArg: Box | null, log: (s: string) => void): Promise<Saved> {
  const store = join(OUT, `${job.id}.json`);
  const { w, h, dur } = await probe(job.file);
  let saved: Saved | null = existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : null;
  if (saved && (saved.fps !== fps || (boxArg && JSON.stringify(saved.box) !== JSON.stringify(boxArg)))) saved = null;
  if (saved?.done) return saved;

  let box = saved?.box ?? boxArg;
  if (!box) {
    log('looking for the score box');
    box = await findBox(job.file, w, h, dur, mkTmp(job.id));
    if (!box) throw new Error('no score box found: check a frame with --frame and pass --box');
  }
  const pngBox = join(mkTmp(job.id), 'box.png');
  log(`box ${box.w}x${box.h} at ${box.x},${box.y} (frame ${w}x${h}); see ${pngBox}`);
  const readings: Reading[] = saved?.readings ?? [];
  const from = saved?.upTo ?? 0;
  const s: Saved = { file: job.file, seg: job.seg, id: job.id, box, fps, upTo: from, done: false, readings };
  await frameAt(job.file, Math.min(dur - 1, Math.max(from, dur / 3)), pngBox, `crop=${box.w}:${box.h}:${box.x}:${box.y}`);

  const { createWorker } = await import('tesseract.js');
  // The language data from node_modules, so nothing is fetched.
  const worker = await createWorker('eng', 1, { langPath: join(ROOT, 'node_modules/@tesseract.js-data/eng/4.0.0_best_int'), cacheMethod: 'none' });
  const mode = (psm: string) => worker.setParameters({ tessedit_char_whitelist: '0123456789.,', tessedit_pageseg_mode: psm as never });
  await mode('7');
  const ocr = async (img: Buffer) => {
    const first = parseTes((await worker.recognize(img)).data.text);
    if (first !== null) return first;
    await mode('13');
    const text = (await worker.recognize(img)).data.text.replace(/\s+/g, '');
    await mode('7');
    return parseTes(text) ?? (/^\d{3,5}$/.test(text) ? Number(text) / 100 : null);
  };

  const W = box.w * SCALE, H = box.h * SCALE, size = W * H;
  const ff = spawn('ffmpeg', ['-v', 'error', ...(from ? ['-ss', String(from)] : []), '-i', job.file, '-an',
    '-vf', `fps=${fps},crop=${box.w}:${box.h}:${box.x}:${box.y},scale=${W}:${H}:flags=bicubic,format=gray`,
    '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = Buffer.alloc(0), n = 0, last: Uint8Array | null = null, lastVal: number | null = null, lastLog = Date.now();
  const save = () => writeFileSync(store, JSON.stringify(s));
  for await (const chunk of ff.stdout) {
    buf = Buffer.concat([buf, chunk as Buffer]);
    while (buf.length >= size) {
      const gray = new Uint8Array(buf.subarray(0, size));
      buf = buf.subarray(size);
      const t = Math.round((from + n++ / fps) * 100) / 100;
      // Only a box that changed is read again.
      if (changed(last, gray) > 4) {
        lastVal = await ocr(toPgm(gray, W, H));
        last = gray;
      }
      readings.push([t, lastVal]);
      s.upTo = t;
      if (n % 600 === 0) save();
      if (Date.now() - lastLog > 30000) {
        lastLog = Date.now();
        log(`${clock(t)} of ${clock(dur)}`);
      }
    }
  }
  await new Promise((r) => ff.on('close', r));
  await worker.terminate();
  s.done = ff.exitCode === 0;
  save();
  if (!s.done) throw new Error(`ffmpeg stopped (${ff.exitCode}); run again to carry on`);
  return s;
}

const clock = (t: number) => `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const mkTmp = (id: string) => {
  const d = join(OUT, 'frames', id);
  mkdirSync(d, { recursive: true });
  return d;
};

// ---------- matching files to replays

function jobsFor(paths: string[], db: VideoDb): Job[] {
  const files = paths.flatMap((p) => (statSync(p).isDirectory() ? readdirSync(p).map((f) => join(p, f)) : [p])).filter((f) => VIDEO.test(f));
  const streams = Object.entries(db.streams ?? {}).flatMap(([seg, list]) => list.map((v) => ({ seg, ...v })));
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const jobs: Job[] = [];
  for (const file of files) {
    const name = basename(file);
    const hit = streams.find((v) => name.includes(v.id)) ??
      streams.find((v) => norm(name).includes(norm(v.title)) && (db.streams![v.seg].length === 1 || norm(name).includes(norm(v.label ?? v.title)))) ??
      (db.streams?.[name.replace(VIDEO, '')]?.length === 1 ? { seg: name.replace(VIDEO, ''), ...db.streams[name.replace(VIDEO, '')][0] } : undefined);
    if (hit) jobs.push({ file: resolve(file), seg: hit.seg, id: hit.id });
    else console.warn(`skipped ${name}: no replay in videos.json matches its name (put the YouTube id in it)`);
  }
  return jobs;
}

/** As src/lib/libraryLoad.ts, which needs the browser: gpcan2026 is in 2026-27. */
const seasonOfEvent = (ev: string) => {
  const y = Number(ev.match(/(\d{4})$/)?.[1]);
  return y ? `${y}-${String(y + 1).slice(2)}` : undefined;
};

const seasons = new Map<string, LibSeason>();
function programsOf(seg: string): LibProgram[] {
  const [ev, sh] = seg.split('.');
  const season = seasonOfEvent(ev)!;
  if (!seasons.has(season)) seasons.set(season, JSON.parse(readFileSync(join(LIB, `${season}.json`), 'utf8')));
  return seasons.get(season)!.programs.filter((p) => p.ev === ev && p.sh === Number(sh));
}

// ---------- main

async function main() {
  if (flag('--frame')) {
    const [file, t] = args;
    const png = resolve(`${basename(file).replace(VIDEO, '')}-${t}s.png`);
    await frameAt(file, Number(t), png);
    const { w, h } = await probe(file);
    console.log(`${png} (${w}x${h}); a box is --box x,y,w,h as fractions of that, e.g. --box 0.80,0.05,0.12,0.05`);
    return;
  }
  const jobsN = Number(opt('--jobs') ?? 3), fps = Number(opt('--fps') ?? 2), boxFrac = opt('--box'), write = flag('--write');
  if (!args.length) {
    console.log('npm run autotime -- <video files or folders> [--jobs 3] [--fps 2] [--box x,y,w,h] [--write]');
    return;
  }
  const dbFile = join(LIB, 'videos.json');
  const db: VideoDb = JSON.parse(readFileSync(dbFile, 'utf8'));
  const jobs = jobsFor(args, db);
  mkdirSync(OUT, { recursive: true });
  console.log(`${jobs.length} replays, ${jobsN} at a time`);

  const results: Record<string, JudgeVideo> = {};
  const report: string[] = [];
  const queue = [...jobs];
  await Promise.all(Array.from({ length: Math.min(jobsN, jobs.length) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const log = (m: string) => console.log(`[${job!.seg} ${job!.id}] ${m}`);
      try {
        const { w, h } = await probe(job.file);
        const f = boxFrac?.split(',').map(Number);
        const box = f?.length === 4 ? clamp({ x: f[0] * w, y: f[1] * h, w: f[2] * w, h: f[3] * h }, w, h) : null;
        const s = await readVideo(job, fps, box, log);
        const programs = programsOf(job.seg);
        const r = assign(findRuns(s.readings), programs);
        const today = new Date().toISOString().slice(0, 10);
        for (const { key, p, times } of r.found)
          results[key] = { id: job.id, name: p.name, channel: 'Skating ISU', box: true, ...times, auto: true, checked: today };
        const line = `${job.seg} ${job.id}: ${r.found.length} of ${programs.length} timed` +
          (r.unclear.length ? `; unclear: ${r.unclear.map((p) => p.name).join(', ')}` : '') +
          (r.missing.length && r.missing.length < programs.length ? `; not in this video: ${r.missing.map((p) => p.name).join(', ')}` : '');
        log(line.slice(line.indexOf(':') + 2));
        report.push(line);
      } catch (e) {
        log(`failed: ${(e as Error).message}`);
        report.push(`${job.seg} ${job.id}: failed: ${(e as Error).message}`);
      }
    }
  }));

  const lines = Object.entries(results).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
    .map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`);
  writeFileSync(join(OUT, 'results.txt'), lines.join(',\n') + '\n');
  writeFileSync(join(OUT, 'report.txt'), report.sort().join('\n') + '\n');
  console.log(`\n${report.sort().join('\n')}\n\n${lines.length} programs timed: autotime-out/results.txt`);

  if (write && lines.length) {
    // Hand-timed entries stay; automatic ones are replaced by the newer reading.
    let added = 0;
    for (const [k, v] of Object.entries(results)) {
      const old = db.videos[k];
      if (old && !old.auto) continue;
      db.videos[k] = v;
      added++;
    }
    writeFileSync(dbFile, formatDb(db));
    console.log(`videos.json: ${added} entries written`);
  }
}

/** videos.json as the repository keeps it: one stream or video per line. */
function formatDb(db: VideoDb): string {
  const rows = (o: Record<string, unknown>) => Object.keys(o).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((k) => `${JSON.stringify(k)}:${JSON.stringify(o[k])}`).join(',\n');
  return `{"updated":${JSON.stringify(new Date().toISOString().slice(0, 10))},\n"streams":{\n${rows(db.streams ?? {})}\n},\n"videos":{\n${rows(db.videos)}\n}}\n`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
