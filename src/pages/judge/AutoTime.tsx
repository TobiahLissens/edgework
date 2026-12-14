import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useT } from '../../i18n';
import { assign, findRuns, type Reading } from '../../lib/autotime';
import { sheetKey, type JudgeVideo } from '../../lib/judge';
import { properName } from '../../lib/library';
import { captureThisTab, changed, crop, numberReader, snapshot, type Box, type NumberReader } from '../../lib/screenRead';
import { YouTubePlayer, type PlayerHandle } from '../../components/YouTubePlayer';
import { segName } from '../programs/shared';
import { clock, useJudgeables } from './data';

const store = (id: string) => `edgework.autotime.${id}`;
const RATES = [1, 1.5, 2];

/**
 * Time a whole segment from its ISU replay: the page shares its own tab, reads the live TES number while
 * the replay plays, and matches the totals to the score sheets. For whoever keeps videos.json up to date.
 */
export function AutoTime() {
  const { seg = '' } = useParams();
  const { t, to } = useT();
  const all = useJudgeables();
  const programs = all.kind === 'ok' ? all.data.filter((j) => sheetKey(j.p) === seg) : [];
  const first = programs[0];
  const streams = first?.streams ?? [];
  const [videoId, setVideoId] = useState('');
  const id = videoId || streams[0]?.id || '';

  const player = useRef<PlayerHandle>(null);
  const shot = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const cap = useRef<{ video: HTMLVideoElement; stop: () => void } | null>(null);
  const reader = useRef<NumberReader | null>(null);
  const [sharing, setSharing] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [rate, setRate] = useState(1.5);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Readings are kept on this device, so a closed tab can carry on where it stopped.
  useEffect(() => {
    if (!id) return;
    try { setReadings(JSON.parse(localStorage.getItem(store(id)) ?? '[]')); } catch { setReadings([]); }
  }, [id]);
  useEffect(() => {
    if (id && readings.length) try { localStorage.setItem(store(id), JSON.stringify(readings)); } catch { /* full */ }
  }, [id, readings.length - (readings.length % 40)]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = async () => {
    setError('');
    try {
      cap.current = await captureThisTab();
      cap.current.video.srcObject && (cap.current.video.srcObject as MediaStream).getVideoTracks()[0]
        .addEventListener('ended', () => { setSharing(false); setRunning(false); });
      setSharing(true);
    } catch {
      setError(t('jg.at.noShare'));
    }
  };
  // The box is marked in captured pixels, so the page must sit still: always at the top.
  const takeShot = () => {
    window.scrollTo(0, 0);
    if (cap.current && shot.current) snapshot(cap.current.video, shot.current);
  };

  // Drag a box on the snapshot, in captured pixels.
  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };
  useEffect(() => {
    const c = shot.current;
    if (!c || !box || !cap.current) return;
    takeShot();
    const ctx = c.getContext('2d')!;
    ctx.strokeStyle = '#ff2d6f';
    ctx.lineWidth = Math.max(2, c.width / 400);
    ctx.strokeRect(box.x, box.y, box.w, box.h);
  }, [box]); // eslint-disable-line react-hooks/exhaustive-deps

  const test = async () => {
    if (!cap.current || !box || !preview.current) return;
    crop(cap.current.video, box, preview.current);
    reader.current ??= await numberReader();
    setNow(await reader.current.read(preview.current));
  };

  // The reading loop: four times a second, by the replay's own clock.
  useEffect(() => {
    if (!running || !box) return;
    let live = true, busy = false, last: Uint8ClampedArray | null = null, value: number | null = null;
    window.scrollTo(0, 0);
    document.documentElement.style.overflow = 'hidden';
    player.current?.rate(rate);
    player.current?.play();
    const timer = window.setInterval(async () => {
      const p = player.current, c = cap.current;
      if (!live || busy || !p || !c || !preview.current || !p.playing()) return;
      busy = true;
      const time = p.time();
      const gray = crop(c.video, box, preview.current);
      if (changed(last, gray) > 4) {
        last = gray;
        reader.current ??= await numberReader();
        value = await reader.current.read(preview.current);
        setNow(value);
      }
      if (live) setReadings((r) => [...r, [Math.round(time * 100) / 100, value]]);
      busy = false;
    }, 250);
    return () => { live = false; clearInterval(timer); document.documentElement.style.overflow = ''; };
  }, [running, box, rate]);

  useEffect(() => () => { cap.current?.stop(); void reader.current?.done(); }, []);

  const result = useMemo(() => assign(findRuns(readings), programs.map((j) => j.p)), [Math.floor(readings.length / 40), running, programs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = new Date().toISOString().slice(0, 10);
  const json = result.found
    .map(({ key, p, times }) => JSON.stringify(key) + ':' + JSON.stringify({ id, name: p.name, channel: 'Skating ISU', box: true, ...times, auto: true, checked: today } satisfies JudgeVideo))
    .join(',\n');
  const lastT = readings.length ? readings[readings.length - 1][0] : 0;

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
        <textarea className="jg-json mono" readOnly value={json} rows={8} aria-label="JSON" />
        <button type="button" className="btn ghost" disabled={!json} onClick={() => navigator.clipboard?.writeText(json).then(() => setCopied(true))}>
          {copied ? t('jg.tt.copied') : t('jg.tt.copy')}
        </button>
        <p className="small muted">{t('jg.at.note')}</p>
      </section>
  );

  if (all.kind === 'loading') return <div className="wrap page"><p className="muted" role="status">{t('lib.loading')}</p></div>;
  if (!first || !streams.length) return <div className="wrap page"><p className="lede">{t('jg.notFound')}</p></div>;

  return (
    <div className="wrap page jg-auto">
      <div className="el-head">
        <Link className="small muted jg-back" to={to('/games/judge/') + '?timing=1'}>← {t('jg.tt.list')}</Link>
        <span className="kicker">{[first.event.name, first.sheet.category && t(('pl.cat.' + first.sheet.category) as 'pl.cat.men'), first.sheet.segment && segName(t, first.sheet.segment)].filter(Boolean).join(' · ')}</span>
        <h1 className="hero-title">{t('jg.at.title')}</h1>
      </div>

      <div className="jg-auto-grid">
        <div className="stack" style={{ gap: 20 }}>
          <div className="video"><YouTubePlayer key={id} ref={player} id={id} title={first.event.name} start={lastT} /></div>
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
              <select value={id} disabled={running} onChange={(e) => setVideoId(e.target.value)}>
                {streams.map((s) => <option key={s.id} value={s.id}>{s.label || s.title}</option>)}
              </select>
            </label>
          )}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn ghost" disabled={sharing} onClick={share}>{sharing ? t('jg.at.sharing') : t('jg.at.share')}</button>
            <button type="button" className="btn ghost" disabled={!sharing || running} onClick={() => { takeShot(); setBox(null); }}>{t('jg.at.snap')}</button>
          </div>
          {error && <p className="error small" role="alert">{error}</p>}
          <canvas ref={shot} className="jg-shot"
            onPointerDown={(e) => { if (!running) setDrag(at(e)); }}
            onPointerUp={(e) => {
              if (!drag) return;
              const b = at(e);
              const x = Math.min(drag.x, b.x), y = Math.min(drag.y, b.y), w = Math.abs(b.x - drag.x), h = Math.abs(b.y - drag.y);
              setDrag(null);
              if (w > 4 && h > 4) setBox({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
            }} />
          <div className="row" style={{ gap: 10 }}>
            <canvas ref={preview} className="jg-preview" />
            <button type="button" className="btn ghost" disabled={!box || running} onClick={test}>{t('jg.at.test')}</button>
            <span className="mono">{now === null ? '–' : now.toFixed(2)}</span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {RATES.map((r) => <button key={r} type="button" className="chip" aria-pressed={rate === r} onClick={() => setRate(r)}>{r}×</button>)}
            <button type="button" className="btn" disabled={!box || !sharing} onClick={() => setRunning((x) => !x)}>
              {running ? t('jg.at.pause') : readings.length ? t('jg.at.resume') : t('jg.at.start')}
            </button>
          </div>
          <p className="small muted">{t('jg.at.status', { n: readings.length, t: clock(lastT) })}</p>
          <button type="button" className="btn ghost" disabled={running || !readings.length}
            onClick={() => { if (confirm(t('jg.at.clearAsk'))) { setReadings([]); localStorage.removeItem(store(id)); } }}>{t('jg.at.clear')}</button>
        </section>

      </div>
    </div>
  );
}
