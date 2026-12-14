import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useT } from '../../i18n';
import { assign, findRuns, type Reading } from '../../lib/autotime';
import { sheetKey, type JudgeVideo } from '../../lib/judge';
import { properName } from '../../lib/library';
import { captureThisTab, changed, crop, numberReader, snapshot, type Box, type NumberReader } from '../../lib/screenRead';
import { YouTubePlayer, type PlayerHandle } from '../../components/YouTubePlayer';
import { segName } from '../programs/shared';
import { clock, useJudgeables } from './data';

const RATES = [1, 1.5, 2];
const readingsKey = (id: string) => `edgework.autotime.${id}`;
const RESULT = 'edgework.autotime.result.';
const BOX = 'edgework.autotime.box';
const RATE = 'edgework.autotime.rate';

/** What one replay gave, kept on this device so every window's results can be collected in one place. */
export interface SavedResult { seg: string; id: string; lines: string[]; found: number; total: number; upTo: number; done: boolean }

export function loadResults(): SavedResult[] {
  const out: SavedResult[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(RESULT)) try { out.push(JSON.parse(localStorage.getItem(k)!)); } catch { /* skip */ }
  }
  return out;
}

const read = <T,>(k: string, fallback: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? fallback; } catch { return fallback; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };

// The tab share and the OCR worker last as long as the tab, so a queue moves on without asking again.
let shared: { video: HTMLVideoElement; stop: () => void } | null = null;
let sharedReader: Promise<NumberReader> | null = null;
const ocr = () => (sharedReader ??= numberReader());

/** The box as a share of the player frame, so it fits any window size and every segment. */
function toBox(rel: Box, frame: HTMLElement, video: HTMLVideoElement): Box {
  const r = frame.getBoundingClientRect(), s = video.videoWidth / window.innerWidth;
  return { x: (r.left + rel.x * r.width) * s, y: (r.top + rel.y * r.height) * s, w: rel.w * r.width * s, h: rel.h * r.height * s };
}
function toRel(box: Box, frame: HTMLElement, video: HTMLVideoElement): Box {
  const r = frame.getBoundingClientRect(), s = video.videoWidth / window.innerWidth;
  return { x: (box.x / s - r.left) / r.width, y: (box.y / s - r.top) / r.height, w: box.w / s / r.width, h: box.h / s / r.height };
}

/**
 * Time whole segments from their ISU replays: the page shares its own tab, reads the live TES number while
 * the replay plays, and matches the totals to the score sheets. With ?queue=… it moves on to the next
 * segment by itself, so several windows can each work through part of the list.
 */
export function AutoTime() {
  const { seg = '' } = useParams();
  return <AutoTimeSegment key={seg} seg={seg} />;
}

function AutoTimeSegment({ seg }: { seg: string }) {
  const { t, to } = useT();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queue = (params.get('queue') ?? '').split(',').filter(Boolean);
  const go = params.get('go') === '1';
  const all = useJudgeables();
  const programs = all.kind === 'ok' ? all.data.filter((j) => sheetKey(j.p) === seg) : [];
  const first = programs[0];
  const streams = first?.streams ?? [];
  const [streamAt, setStreamAt] = useState(0);
  const id = streams[streamAt]?.id ?? '';

  const player = useRef<PlayerHandle>(null);
  const frame = useRef<HTMLDivElement>(null);
  const shot = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const [sharing, setSharing] = useState(!!shared);
  const [rel, setRel] = useState<Box | null>(() => read<Box | null>(BOX, null));
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [rate, setRate] = useState(() => read(RATE, 1.5));
  const [readings, setReadings] = useState<Reading[]>([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const loaded = useRef('');

  // Readings are kept on this device, so a closed tab can carry on where it stopped.
  useEffect(() => {
    if (!id) return;
    setReadings(read<Reading[]>(readingsKey(id), []));
    loaded.current = id;
  }, [id]);
  useEffect(() => {
    if (id && loaded.current === id && readings.length) save(readingsKey(id), readings);
  }, [id, Math.floor(readings.length / 40)]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = async () => {
    setError('');
    try {
      shared = await captureThisTab();
      (shared.video.srcObject as MediaStream).getVideoTracks()[0].addEventListener('ended', () => {
        shared = null;
        setSharing(false);
        setRunning(false);
      });
      setSharing(true);
    } catch {
      setError(t('jg.at.noShare'));
    }
  };

  // Boxes are measured in captured pixels, so the page must sit still: always at the top.
  const takeShot = () => {
    window.scrollTo(0, 0);
    if (shared && shot.current) snapshot(shared.video, shot.current);
  };
  const boxNow = () => (rel && shared && frame.current ? toBox(rel, frame.current, shared.video) : null);
  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };
  useEffect(() => {
    const c = shot.current, b = boxNow();
    if (!c || !b || !shared || !c.width) return;
    takeShot();
    const ctx = c.getContext('2d')!;
    ctx.strokeStyle = '#ff2d6f';
    ctx.lineWidth = Math.max(2, c.width / 400);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
  }, [rel]); // eslint-disable-line react-hooks/exhaustive-deps

  const test = async () => {
    const b = boxNow();
    if (!shared || !b || !preview.current) return;
    crop(shared.video, b, preview.current);
    setNow(await (await ocr()).read(preview.current));
  };

  const result = useMemo(() => assign(findRuns(readings), programs.map((j) => j.p)), [Math.floor(readings.length / 40), running, programs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = new Date().toISOString().slice(0, 10);
  const lines = result.found.map(({ key, p, times }) =>
    JSON.stringify(key) + ':' + JSON.stringify({ id, name: p.name, channel: 'Skating ISU', box: true, ...times, auto: true, checked: today } satisfies JudgeVideo));
  const lastT = readings.length ? readings[readings.length - 1][0] : 0;
  const savedHere = id ? read<SavedResult | null>(RESULT + id, null) : null;

  const record = (done: boolean) => {
    if (!id) return;
    save(RESULT + id, { seg, id, lines, found: result.found.length, total: programs.length, upTo: lastT, done: done || !!savedHere?.done } satisfies SavedResult);
  };
  useEffect(() => { if (readings.length && loaded.current === id) record(false); }, [lines.length, Math.floor(lastT / 60)]); // eslint-disable-line react-hooks/exhaustive-deps

  // When a replay ends: the next replay of this segment, else the next segment in the queue.
  const advance = () => {
    if (streamAt + 1 < streams.length) { setStreamAt(streamAt + 1); return; }
    const [next, ...rest] = queue;
    if (next) navigate(to(`/games/judge/auto/${next}/`) + `?go=1${rest.length ? '&queue=' + rest.join(',') : ''}`);
  };

  // The reading loop: four times a second, by the replay's own clock.
  useEffect(() => {
    if (!running) return;
    let live = true, busy = false, last: Uint8ClampedArray | null = null, value: number | null = null;
    window.scrollTo(0, 0);
    document.documentElement.style.overflow = 'hidden';
    player.current?.mute(true);
    player.current?.rate(rate);
    player.current?.play();
    const timer = window.setInterval(async () => {
      const p = player.current, c = shared, b = boxNow();
      if (!live || busy || !p || !c || !b || !preview.current) return;
      const dur = p.duration();
      if (p.ended() || (dur > 0 && p.time() >= dur - 1)) {
        live = false;
        setRunning(false);
        record(true);
        advance();
        return;
      }
      if (!p.playing()) { p.play(); return; }
      busy = true;
      const time = p.time();
      const gray = crop(c.video, b, preview.current);
      if (changed(last, gray) > 4) {
        last = gray;
        value = await (await ocr()).read(preview.current);
        setNow(value);
      }
      if (live) setReadings((r) => [...r, [Math.round(time * 100) / 100, value]]);
      busy = false;
    }, 250);
    return () => { live = false; clearInterval(timer); document.documentElement.style.overflow = ''; };
  }, [running, rate, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // In a queue: start by itself once shared and the box is known; skip replays already finished.
  useEffect(() => {
    if (!go || !id || running || !sharing || !rel) return;
    if (savedHere?.done) { advance(); return; }
    const timer = window.setTimeout(() => setRunning(true), 3000);
    return () => clearTimeout(timer);
  }, [go, id, sharing, rel, running]); // eslint-disable-line react-hooks/exhaustive-deps

  if (all.kind === 'loading') return <div className="wrap page"><p className="muted" role="status">{t('lib.loading')}</p></div>;
  if (!first || !streams.length) return <div className="wrap page"><p className="lede">{t('jg.notFound')}</p></div>;

  const results = (
    <section className="card stack jg-pad">
      <h2 className="h2">{t('jg.at.found', { n: result.found.length, total: programs.length })}</h2>
      <ul className="jg-tlist small">
        {result.found.map(({ key, p, times }) => (
          <li key={key}><b>{properName(p.name)}</b> <span className="muted">{clock(times.start!)}–{clock(times.end!)}</span>
            {' '}<button type="button" className="linklike" onClick={() => player.current?.seek(times.start!)}>▶</button></li>
        ))}
        {result.unclear.map((p) => <li key={p.rank} className="jg-miss">{properName(p.name)} · {t('jg.at.unclear')}</li>)}
      </ul>
      {!running && result.missing.length > 0 && readings.length > 0 && (
        <p className="small muted">{t('jg.at.missing')}: {result.missing.map((p) => properName(p.name)).join(', ')}</p>
      )}
      <textarea className="jg-json mono" readOnly value={lines.join(',\n')} rows={6} aria-label="JSON" />
      <button type="button" className="btn ghost" disabled={!lines.length} onClick={() => navigator.clipboard?.writeText(lines.join(',\n')).then(() => setCopied(true))}>
        {copied ? t('jg.tt.copied') : t('jg.tt.copy')}
      </button>
      <p className="small muted">{t('jg.at.note')}</p>
    </section>
  );

  return (
    <div className="wrap page jg-auto">
      <div className="el-head">
        <Link className="small muted jg-back" to={to('/games/judge/') + '?timing=1'}>← {t('jg.tt.list')}</Link>
        <span className="kicker">{[first.event.name, first.sheet.category && t(('pl.cat.' + first.sheet.category) as 'pl.cat.men'), first.sheet.segment && segName(t, first.sheet.segment), streams[streamAt]?.label].filter(Boolean).join(' · ')}</span>
        <h1 className="hero-title">{t('jg.at.title')}</h1>
        {queue.length > 0 && <p className="small muted">{t('jg.at.queue', { n: queue.length })}</p>}
      </div>

      <div className="jg-auto-grid">
        <div className="stack" style={{ gap: 20 }}>
          <div className="video" ref={frame}><YouTubePlayer key={id} ref={player} id={id} title={first.event.name} start={lastT} /></div>
          {results}
        </div>
        <section className="card stack jg-pad">
          <ol className="jg-steps small">
            <li>{t('jg.at.s1')}</li>
            <li>{t('jg.at.s2')}</li>
            <li>{t('jg.at.s3')}</li>
            <li>{t('jg.at.s4')}</li>
          </ol>
          {streams.length > 1 && (
            <label className="lib-select">
              <span className="sr-only">{t('jg.tt.which')}</span>
              <select value={streamAt} disabled={running} onChange={(e) => setStreamAt(Number(e.target.value))}>
                {streams.map((s, i) => <option key={s.id} value={i}>{s.label || s.title}</option>)}
              </select>
            </label>
          )}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn ghost" disabled={sharing} onClick={share}>{sharing ? t('jg.at.sharing') : t('jg.at.share')}</button>
            <button type="button" className="btn ghost" disabled={!sharing || running} onClick={takeShot}>{t('jg.at.snap')}</button>
          </div>
          {rel && <p className="small muted">{t('jg.at.boxKept')}</p>}
          {error && <p className="error small" role="alert">{error}</p>}
          <canvas ref={shot} className="jg-shot"
            onPointerDown={(e) => { if (!running) setDrag(at(e)); }}
            onPointerUp={(e) => {
              if (!drag || !shared || !frame.current) return;
              const b = at(e);
              const box = { x: Math.min(drag.x, b.x), y: Math.min(drag.y, b.y), w: Math.abs(b.x - drag.x), h: Math.abs(b.y - drag.y) };
              setDrag(null);
              if (box.w > 4 && box.h > 4) {
                const r = toRel(box, frame.current, shared.video);
                save(BOX, r);
                setRel(r);
              }
            }} />
          <div className="row" style={{ gap: 10 }}>
            <canvas ref={preview} className="jg-preview" />
            <button type="button" className="btn ghost" disabled={!rel || !sharing || running} onClick={test}>{t('jg.at.test')}</button>
            <span className="mono">{now === null ? '–' : now.toFixed(2)}</span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {RATES.map((r) => <button key={r} type="button" className="chip" aria-pressed={rate === r} onClick={() => { setRate(r); save(RATE, r); }}>{r}×</button>)}
            <button type="button" className="btn" disabled={!rel || !sharing} onClick={() => setRunning((x) => !x)}>
              {running ? t('jg.at.pause') : readings.length ? t('jg.at.resume') : t('jg.at.start')}
            </button>
          </div>
          <p className="small muted">{t('jg.at.status', { n: readings.length, t: clock(lastT) })}{savedHere?.done ? ' · ' + t('jg.at.done') : ''}</p>
          <button type="button" className="btn ghost" disabled={running || !readings.length}
            onClick={() => {
              if (!confirm(t('jg.at.clearAsk'))) return;
              setReadings([]);
              localStorage.removeItem(readingsKey(id));
              localStorage.removeItem(RESULT + id);
            }}>{t('jg.at.clear')}</button>
        </section>
      </div>
    </div>
  );
}
