import { useRef, useState } from 'react';
import { useT } from '../../i18n';
import { cleanCode, type JudgeVideo } from '../../lib/judge';
import { properName } from '../../lib/library';
import { YouTubePlayer, type PlayerHandle } from '../../components/YouTubePlayer';
import { clock, type Judgeable } from './data';
import { GameHead, VideoGate } from './JudgeGame';

type Step = { kind: 'start' } | { kind: 'el'; i: number; part: 0 | 1 | 2 } | { kind: 'stop' };

/**
 * Tap along with the video to time it: where the skate starts, each element's start and end and,
 * in score-box videos, when its score appears; then where to stop. Opened with ?time=1.
 * The result is a videos.json entry to paste in by hand.
 */
export function TimingTool({ j }: { j: Judgeable }) {
  const { t } = useT();
  const player = useRef<PlayerHandle>(null);
  const [box, setBox] = useState(j.video.box !== false);
  const [taps, setTaps] = useState<number[]>([]);
  const [now, setNow] = useState(0);
  const [copied, setCopied] = useState(false);
  const n = j.p.els.length;

  const steps: Step[] = [{ kind: 'start' }];
  for (let i = 0; i < n; i++) {
    steps.push({ kind: 'el', i, part: 0 }, { kind: 'el', i, part: 1 });
    if (box) steps.push({ kind: 'el', i, part: 2 });
  }
  steps.push({ kind: 'stop' });
  const next = steps[taps.length];
  const label = (s: Step) => {
    if (s.kind === 'start') return t('jg.tt.skate');
    if (s.kind === 'stop') return t('jg.tt.stop');
    const code = cleanCode(j.p.els[s.i][0]);
    return t(s.part === 0 ? 'jg.tt.elStart' : s.part === 1 ? 'jg.tt.elEnd' : 'jg.tt.elScore', { code });
  };

  const r1 = (x: number) => Math.round(x * 10) / 10;
  const entry: JudgeVideo = { ...j.video, box };
  if (taps.length === steps.length) {
    const per = box ? 3 : 2;
    entry.start = r1(taps[0]);
    entry.end = r1(taps[taps.length - 1]);
    entry.els = Array.from({ length: n }, (_, i) => {
      const at = 1 + i * per;
      return (box ? [r1(taps[at]), r1(taps[at + 1]), r1(taps[at + 2])] : [r1(taps[at]), r1(taps[at + 1])]) as [number, number, number?];
    });
  }
  const json = `${JSON.stringify(j.key)}: ${JSON.stringify(entry)}`;

  return (
    <div className="wrap page">
      <GameHead j={j} />
      <div className="jg-bench">
        <div className="stack jg-watch">
          <VideoGate j={j}>
            {(failed) => <YouTubePlayer ref={player} id={j.video.id} title={properName(j.p.name)} onTime={(x) => setNow(x)} onError={failed} />}
          </VideoGate>
          <span className="mono small muted">{clock(now)} · {now.toFixed(1)}s</span>
        </div>
        <section className="card stack jg-pad">
          <h2 className="h2">{t('jg.tt.title')}</h2>
          <p className="small muted">{t('jg.tt.hint')}</p>
          <label className="row small" style={{ gap: 8 }}>
            <input type="checkbox" checked={box} disabled={taps.length > 0} onChange={(e) => setBox(e.target.checked)} />
            {t('jg.tt.box')}
          </label>
          {next ? (
            <button type="button" className="btn jg-tap" onClick={() => setTaps((x) => [...x, player.current?.time() ?? now])}>
              {t('jg.tt.next', { what: label(next) })}
            </button>
          ) : <p role="status"><b>{t('jg.tt.done')}</b></p>}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn ghost" disabled={!taps.length} onClick={() => setTaps((x) => x.slice(0, -1))}>{t('jg.tt.undo')}</button>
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
          <button type="button" className="btn ghost" onClick={() => navigator.clipboard?.writeText(json).then(() => setCopied(true))}>
            {copied ? t('jg.tt.copied') : t('jg.tt.copy')}
          </button>
        </section>
      </div>
    </div>
  );
}
