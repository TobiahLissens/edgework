import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { cleanCode, type JudgeVideo } from '../../lib/judge';
import { properName } from '../../lib/library';
import { YouTubePlayer, type PlayerHandle } from '../../components/YouTubePlayer';
import { clock, type Judgeable } from './data';
import { GameHead, VideoGate } from './JudgeGame';

type Step = { kind: 'start' } | { kind: 'el'; i: number; part: 0 | 1 | 2 } | { kind: 'stop' };
const RATES = [1, 1.5, 2];

/**
 * Tap along with an official replay to time one program: where the skater starts, each element's
 * start and end and when its score appears, then where to stop before the kiss and cry.
 * Opened with ?time=1. The result is a videos.json entry to paste in by hand.
 */
export function TimingTool({ j, all }: { j: Judgeable; all: Judgeable[] }) {
  const { t } = useT();
  const player = useRef<PlayerHandle>(null);
  const [videoId, setVideoId] = useState(j.video?.id ?? j.streams[0]?.id ?? '');
  const [box, setBox] = useState(j.video?.box !== false);
  const [perEl, setPerEl] = useState(true);
  const [taps, setTaps] = useState<number[]>([]);
  const [now, setNow] = useState(0);
  const [rate, setRate] = useState(1);
  const [copied, setCopied] = useState(false);
  const n = j.p.els.length;

  // Open the replay where the last timed skater on it stops, so the next skater is close by.
  const ends = all.filter((x) => x.video?.id === videoId && x.video.end !== undefined && x.key !== j.key).map((x) => x.video!.end!);
  const openAt = j.video?.id === videoId && j.video.start !== undefined ? j.video.start : ends.length ? Math.max(...ends) : 0;

  const steps: Step[] = [{ kind: 'start' }];
  if (perEl) {
    for (let i = 0; i < n; i++) {
      steps.push({ kind: 'el', i, part: 0 }, { kind: 'el', i, part: 1 });
      if (box) steps.push({ kind: 'el', i, part: 2 });
    }
  }
  steps.push({ kind: 'stop' });
  const next = steps[taps.length];
  const label = (s: Step) => {
    if (s.kind === 'start') return t('jg.tt.skate');
    if (s.kind === 'stop') return t('jg.tt.stop');
    const code = cleanCode(j.p.els[s.i][0]);
    return t(s.part === 0 ? 'jg.tt.elStart' : s.part === 1 ? 'jg.tt.elEnd' : 'jg.tt.elScore', { code });
  };
  const tap = () => next && setTaps((x) => [...x, player.current?.time() ?? now]);

  // Space taps, so eyes can stay on the video. Click beside the video first: inside it, YouTube has the keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== ' ' || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      e.preventDefault();
      tap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const r1 = (x: number) => Math.round(x * 10) / 10;
  const stream = j.streams.find((s) => s.id === videoId);
  const entry: JudgeVideo = { id: videoId, name: j.p.name, channel: 'Skating ISU', box, checked: new Date().toISOString().slice(0, 10) };
  if (taps.length === steps.length) {
    const per = box ? 3 : 2;
    entry.start = r1(taps[0]);
    entry.end = r1(taps[taps.length - 1]);
    if (perEl) {
      entry.els = Array.from({ length: n }, (_, i) => {
        const at = 1 + i * per;
        return (box ? [r1(taps[at]), r1(taps[at + 1]), r1(taps[at + 2])] : [r1(taps[at]), r1(taps[at + 1])]) as [number, number, number?];
      });
    }
  }
  const json = `${JSON.stringify(j.key)}:${JSON.stringify(entry)}`;
  const seek = (d: number) => player.current?.seek(Math.max(0, (player.current?.time() ?? now) + d));

  return (
    <div className="wrap page">
      <GameHead j={j} />
      <div className="jg-bench">
        <div className="stack jg-watch">
          <VideoGate key={videoId} id={videoId} start={openAt} channel={stream?.label ? 'Skating ISU · ' + stream.label : 'Skating ISU'}>
            {(failed) => <YouTubePlayer ref={player} id={videoId} title={properName(j.p.name)} start={openAt} onTime={(x) => setNow(x)} onError={failed} />}
          </VideoGate>
          <div className="row" style={{ gap: 8 }}>
            <span className="mono small muted">{clock(now)} · {now.toFixed(1)}s</span>
            <button type="button" className="chip" onClick={() => seek(-5)}>−5 s</button>
            <button type="button" className="chip" onClick={() => seek(5)}>+5 s</button>
            <button type="button" className="chip" onClick={() => seek(60)}>+1 min</button>
            {RATES.map((r) => (
              <button key={r} type="button" className="chip" aria-pressed={rate === r} onClick={() => { setRate(r); player.current?.rate(r); }}>{r}×</button>
            ))}
          </div>
        </div>
        <section className="card stack jg-pad">
          <h2 className="h2">{t('jg.tt.title')}</h2>
          <p className="small muted">{t('jg.tt.hint')}</p>
          {j.streams.length > 1 && (
            <label className="lib-select">
              <span className="sr-only">{t('jg.tt.which')}</span>
              <select value={videoId} disabled={taps.length > 0} onChange={(e) => setVideoId(e.target.value)}>
                {j.streams.map((s) => <option key={s.id} value={s.id}>{s.label || s.title}</option>)}
              </select>
            </label>
          )}
          <label className="row small" style={{ gap: 8 }}>
            <input type="checkbox" checked={perEl} disabled={taps.length > 0} onChange={(e) => setPerEl(e.target.checked)} />
            {t('jg.tt.perEl')}
          </label>
          <label className="row small" style={{ gap: 8 }}>
            <input type="checkbox" checked={box} disabled={taps.length > 0 || !perEl} onChange={(e) => setBox(e.target.checked)} />
            {t('jg.tt.box')}
          </label>
          {next ? (
            <button type="button" className="btn jg-tap" onClick={(e) => { tap(); e.currentTarget.blur(); }}>
              {t('jg.tt.next', { what: label(next) })}
            </button>
          ) : <p role="status"><b>{t('jg.tt.done')}</b></p>}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn ghost" disabled={!taps.length} onClick={() => { setTaps((x) => x.slice(0, -1)); seek(-3); }}>{t('jg.tt.undo')}</button>
            <button type="button" className="btn ghost" disabled={!taps.length} onClick={() => setTaps([])}>{t('jg.tt.reset')}</button>
          </div>
          <ol className="jg-taps small">
            {taps.map((x, i) => (
              <li key={i}>
                <button type="button" className="linklike mono" onClick={() => player.current?.seek(Math.max(0, x - 2))}>{clock(x)} ({x.toFixed(1)})</button> {label(steps[i])}
              </li>
            ))}
          </ol>
          <textarea className="jg-json mono" readOnly value={json} rows={5} aria-label="JSON" />
          <button type="button" className="btn ghost" disabled={taps.length < steps.length} onClick={() => navigator.clipboard?.writeText(json).then(() => setCopied(true))}>
            {copied ? t('jg.tt.copied') : t('jg.tt.copy')}
          </button>
        </section>
      </div>
    </div>
  );
}
