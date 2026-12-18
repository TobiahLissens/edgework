import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useT } from '../../i18n';
import { describeCode } from '../../lib/describe';
import { pdfLink, properName } from '../../lib/library';
import {
  cleanCode, flagsFor, isTimed, pauseAt, PERSONA_ICON, scoreJudge, toggleFlag,
  type Flag, type JudgeResult, type JudgeVideo
} from '../../lib/judge';
import { clearLibCache } from '../../lib/libraryLoad';
import { YouTubePlayer, type PlayerHandle } from '../../components/YouTubePlayer';
import { segName } from '../programs/shared';
import { addReport, clock, loadReports, playable, reportText, saveJudgeResult, useJudgeables, type Judgeable, type Playable, type ReportKind } from './data';
import { colourOf } from './JudgeStart';
import { TimingTool } from './TimingTool';

const GOES = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
const sign = (n: number, d = 0) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(d);

export function JudgeGame() {
  const { key = '' } = useParams();
  const [params] = useSearchParams();
  const { t } = useT();
  const [retry, setRetry] = useState(0);
  const all = useJudgeables(retry);

  if (all.kind === 'loading') return <div className="wrap page"><p className="muted" role="status">{t('lib.loading')}</p></div>;
  if (all.kind === 'error') {
    return (
      <div className="wrap page stack">
        <p className="error" role="alert">{t('lib.failed')}</p>
        <button type="button" className="btn ghost" onClick={() => { clearLibCache(); setRetry((n) => n + 1); }}>{t('lib.retry')}</button>
      </div>
    );
  }
  const j = all.data.find((x) => x.key === key);
  if (j && params.get('time') === '1') return <TimingTool key={key} j={j} all={all.data} />;
  if (!j || !playable(j)) return <NotFound />;
  return <Game key={key} j={j} />;
}

function NotFound() {
  const { t, to } = useT();
  return (
    <div className="wrap page stack">
      <p className="lede">{t('jg.notFound')}</p>
      <Link className="btn ghost" to={to('/games/judge/')}>← {t('jg.back')}</Link>
    </div>
  );
}

export function GameHead({ j }: { j: Judgeable }) {
  const { t, to } = useT();
  return (
    <div className="el-head">
      <Link className="small muted jg-back" to={to('/games/judge/')}>← {t('jg.back')}</Link>
      <span className="kicker">{[j.event.name, j.sheet.category && t(('pl.cat.' + j.sheet.category) as 'pl.cat.men'), j.sheet.segment && segName(t, j.sheet.segment)].filter(Boolean).join(' · ')}</span>
      <h1 className="hero-title">{properName(j.p.name)} <span className="muted" style={{ fontSize: '0.5em' }}>{j.p.nat}</span></h1>
    </div>
  );
}

/** The video, with a plain link if YouTube won't play it here. */
export function VideoGate({ id, start, channel, children }: { id: string; start?: number; channel?: string; children: (failed: () => void) => React.ReactNode }) {
  const { t } = useT();
  const [failed, setFailed] = useState(false);
  const watch = `https://www.youtube.com/watch?v=${id}${start ? `&t=${Math.floor(start)}s` : ''}`;
  if (failed) {
    return (
      <div className="video">
        <div className="frame jg-frame jg-failed"><a className="btn" href={watch} target="_blank" rel="noreferrer">{t('jg.watchOn')} ↗</a></div>
      </div>
    );
  }
  return (
    <div className="video">
      {children(() => setFailed(true))}
      <span className="sub">{channel ? channel + ' · ' : ''}<a href={watch} target="_blank" rel="noreferrer">{t('jg.watchOn')}</a></span>
    </div>
  );
}

function Game({ j }: { j: Playable }) {
  const { t, lang } = useT();
  const els = j.p.els;
  const v: JudgeVideo = j.video;
  const timed = isTimed(v, els.length);
  const [goe, setGoe] = useState<(number | null)[]>(() => els.map(() => null));
  const [flags, setFlags] = useState<Flag[][]>(() => els.map(() => []));
  const [sel, setSel] = useState(0);
  const [maxSeen, setMaxSeen] = useState(0);
  const [waiting, setWaiting] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState<JudgeResult | null>(null);
  const player = useRef<PlayerHandle>(null);
  const top = useRef<HTMLDivElement>(null);

  const marked = goe.filter((g) => g !== null).length;
  const firstOpen = goe.findIndex((g) => g === null);
  // Score-box videos: an element locks once its score has been on screen.
  const locked = (i: number) => timed && v.box !== false && v.els![i][2] !== undefined && maxSeen >= v.els![i][2]!;
  const state = useRef({ goe, firstOpen, done, sel });
  state.current = { goe, firstOpen, done, sel };
  // When the player last chose, marked or flagged an element: the selection waits a moment before moving on.
  const touched = useRef(0);
  const touch = () => { touched.current = Date.now(); };
  // Where ▶ jumps: just after the previous element's score appeared (read from the broadcast, so it always
  // lands before the element), or the start of the skate for the first one.
  const jumpTo = (i: number) => (i === 0 ? v.start ?? 0 : (v.els![i - 1][2] ?? v.els![i][0]) + 0.5);
  const [reportFor, setReportFor] = useState<number | null>(null);
  const [reported, setReported] = useState<Set<number>>(() => new Set(loadReports().filter((r) => r.key === j.key).map((r) => r.el)));
  const report = (i: number, kind: ReportKind) => {
    // Where the video is; before the skate has started, the element's pause point says more.
    const now = player.current?.time() ?? 0;
    const at = now >= (v.start ?? 0) && now > 0 ? now : pauseAt(v, i) ?? 0;
    addReport({ key: j.key, id: v.id, el: i, code: els[i][0], kind, at: Math.round(at * 10) / 10, pause: pauseAt(v, i), on: new Date().toISOString() });
    setReported((old) => new Set(old).add(i));
    setReportFor(null);
  };

  const onTime = (time: number, playing: boolean) => {
    const p = player.current;
    if (!timed) {
      if (v.end !== undefined && playing && time >= v.end) { p?.pause(); setDone(true); }
      return;
    }
    const { firstOpen: u } = state.current;
    const limit = u >= 0 ? pauseAt(v, u) : undefined;
    if (limit !== undefined && time > limit + 0.75) {
      // Skipped ahead past an element that isn't marked yet: back to just before its score.
      p?.seek(Math.max(0, limit - 0.5));
      p?.pause();
      setWaiting(u);
      setSel(u);
      return;
    }
    if (limit !== undefined && playing && time >= limit - 0.15) {
      p?.pause();
      setWaiting(u);
      setSel(u);
    }
    if (v.end !== undefined && playing && time >= v.end) {
      p?.pause();
      setDone(true);
    }
    setMaxSeen((m) => Math.max(m, time));
    // The element to mark is the next one without a mark, in sheet order: once the selected one is marked,
    // move on, after a moment so a call can still be added.
    const { goe: g, sel: s } = state.current;
    if (playing && u >= 0 && g[s] !== null && Date.now() - touched.current > 2500) setSel(u);
  };

  // Marking the element the video paused for starts it again, after a moment to add a call.
  const resumeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(resumeTimer.current), []);
  const resumeSoon = () => {
    window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => {
      if (state.current.done) return;
      setWaiting(null);
      player.current?.play();
    }, 1200);
  };
  const mark = (i: number, g: number) => {
    if (locked(i)) return;
    touch();
    setGoe((old) => old.map((x, k) => (k === i ? g : x)));
    if (waiting === i && !player.current?.playing()) resumeSoon();
  };
  const flag = (i: number, f: Flag) => {
    if (locked(i)) return;
    touch();
    if (waiting === i && goe[i] !== null && !player.current?.playing()) resumeSoon();
    setFlags((old) => old.map((x, k) => (k === i ? toggleFlag(x, f) : x)));
    if (f === 'F') setGoe((old) => old.map((x, k) => (k === i && x === null && !flags[i].includes('F') ? -5 : x)));
  };

  const reveal = () => {
    const r = scoreJudge(els, goe.map((g) => g ?? 0), flags);
    setResult(r);
    saveJudgeResult(j.key, r);
    player.current?.pause();
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const again = () => {
    setGoe(els.map(() => null));
    setFlags(els.map(() => []));
    setResult(null);
    setMaxSeen(0);
    setWaiting(null);
    setDone(false);
    setSel(0);
    player.current?.seek(v.start ?? 0);
  };

  const keepWatching = () => {
    window.clearTimeout(resumeTimer.current);
    setWaiting(null);
    player.current?.play();
  };

  // Keyboard: digits and minus mark the selected element when the focus isn't in a field.
  useEffect(() => {
    let neg = false;
    const onKey = (e: KeyboardEvent) => {
      if (result || e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '-') { neg = true; return; }
      if (/^[0-5]$/.test(e.key)) {
        const g = Number(e.key) * (neg ? -1 : 1);
        neg = false;
        if (goe[sel] === null || !locked(sel)) mark(sel, g);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (result) return <Results j={j} r={result} again={again} topRef={top} />;

  const note = !timed ? (v.end !== undefined ? t('jg.partNote') : t('jg.untimedNote')) : v.box === false ? t('jg.cleanNote') : t('jg.timedNote');
  const status = done ? t('jg.finished') : waiting !== null && goe[waiting] === null
    ? t('jg.paused', { code: cleanCode(els[waiting][0]) })
    : waiting !== null ? t('jg.marked', { code: cleanCode(els[waiting][0]) }) : '';

  return (
    <div className="wrap page" ref={top}>
      <GameHead j={j} />
      <div className="jg-bench">
        <div className="stack jg-watch">
          <VideoGate id={v.id} start={v.start} channel={v.channel}>
            {(failed) => <YouTubePlayer ref={player} id={v.id} title={properName(j.p.name)} start={v.start} onTime={onTime} onError={failed} />}
          </VideoGate>
          <p className={'small jg-note' + (timed ? '' : ' warn')}>{note}</p>
          <div className="jg-status" role="status" aria-live="polite">
            {status && <span>{status}</span>}
            {waiting !== null && goe[waiting] !== null && !done && (
              <button type="button" className="btn" onClick={keepWatching}>{t('jg.keepWatching')} ▶</button>
            )}
          </div>
        </div>

        <section className="card stack jg-pad" aria-label={t('jg.goe')}>
          <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
            <span className="kicker">{t('jg.marks', { n: marked, total: els.length })}</span>
            <span className="small muted">{t('jg.calledBy')}</span>
          </div>
          <ol className="jg-els">
            {els.map((e, i) => {
              const code = cleanCode(e[0]);
              const lock = locked(i);
              const on = i === sel;
              const later = timed && v.box !== false && firstOpen >= 0 && i > firstOpen && goe[i] === null;
              return (
                <li key={i} className={'jg-el' + (on ? ' on' : '') + (lock ? ' locked' : '') + (goe[i] !== null ? ' done' : '')}>
                  <button type="button" className="jg-el-head" aria-expanded={on} onClick={() => { touch(); setSel(i); }}>
                    <span className="jg-no">{i + 1}</span>
                    <span className="kind-dot" style={{ background: colourOf(e[0]) }} />
                    <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                      <span className="mono jg-code">{code}{e[3] ? <span className="small muted"> · {t('jg.secondHalf')}</span> : null}</span>
                      <span className="small muted ellipsis">{describeCode(code, lang)}</span>
                    </span>
                    <span className="jg-mark">
                      {goe[i] !== null ? <b className="mono">{sign(goe[i]!)}{flags[i].length ? ' ' + flags[i].join(' ') : ''}</b>
                        : lock ? <span className="small muted">{t('jg.locked')}</span>
                        : later ? <span className="small muted">{t('jg.later')}</span>
                        : <span className="small muted">{t('jg.markNow')}</span>}
                    </span>
                  </button>
                  {timed && (
                    <span className="row jg-tools">
                      <button type="button" className="jg-time mono" aria-label={t('jg.play', { name: code, t: clock(jumpTo(i)) })}
                        onClick={() => { touch(); player.current?.seek(jumpTo(i)); player.current?.play(); setSel(i); }}>
                        ▶ {clock(jumpTo(i))}
                      </button>
                      <button type="button" className="jg-time jg-rep-btn" aria-pressed={reported.has(i)} aria-expanded={reportFor === i}
                        aria-label={t('jg.rep.btn', { code })} title={t('jg.rep.btn', { code })}
                        onClick={() => setReportFor((r) => (r === i ? null : i))}>
                        {reported.has(i) ? '⚑' : '⚐'}
                      </button>
                    </span>
                  )}
                  {reportFor === i && (
                    <div className="jg-rep" role="group" aria-label={t('jg.rep.btn', { code })}>
                      <span className="small muted">{t('jg.rep.ask')}</span>
                      {(['early', 'late', 'other'] as const).map((k) => (
                        <button key={k} type="button" className="chip" onClick={() => report(i, k)}>{t(`jg.rep.${k}`)}</button>
                      ))}
                    </div>
                  )}
                  {on && !lock && (
                    <div className="jg-input">
                      <div className="jg-goes" role="group" aria-label={t('jg.goe')}>
                        {GOES.map((g) => (
                          <button key={g} type="button" className={'jg-goe' + (g < 0 ? ' neg' : g > 0 ? ' pos' : '')} aria-pressed={goe[i] === g} onClick={() => mark(i, g)}>{sign(g)}</button>
                        ))}
                      </div>
                      <div className="filters" role="group" aria-label={t('jg.whatWrong')}>
                        {flagsFor(e[0]).map((f) => (
                          <button key={f} type="button" className={'chip jg-flag' + (f === 'F' ? ' bad' : '')} aria-pressed={flags[i].includes(f)} title={t(`jg.f.${f}` as 'jg.f.F')} onClick={() => flag(i, f)}>
                            <b className="mono">{f}</b> <span className="sr-only">{t(`jg.f.${f}` as 'jg.f.F')}</span>
                          </button>
                        ))}
                      </div>
                      {flags[i].includes('F') && <p className="small muted">{t('jg.fallNote')}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="small muted">{t('jg.legend')}</p>
          <button type="button" className="btn" disabled={marked < els.length} onClick={reveal}>
            {marked < els.length ? t('jg.toGo', { n: els.length - marked }) : t('jg.reveal') + ' →'}
          </button>
        </section>
      </div>
    </div>
  );
}

function Results({ j, r, again, topRef }: { j: Playable; r: JudgeResult; again: () => void; topRef: React.RefObject<HTMLDivElement | null> }) {
  const { t, to } = useT();
  const els = j.p.els;
  const callsTotal = r.calls.hit + r.calls.miss;
  const worst = Math.max(...r.ranking.map((x) => x.d), 0.01);
  const W = 220, X = (g: number) => 8 + ((g + 5) / 10) * (W - 16);
  const panelSize = r.ranking.length;
  const dots = useMemo(() => r.els.map((e) => {
    const seen = new Map<number, number>();
    return e.judges.map((g) => { const n = seen.get(g) ?? 0; seen.set(g, n + 1); return { g, y: 14 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 3.2 }; });
  }), [r]);

  return (
    <div className="wrap page" ref={topRef}>
      <GameHead j={j} />
      <section className="card jg-card" aria-labelledby="jg-card">
        <div className="jg-persona">
          <span className="jg-icon" aria-hidden="true">{PERSONA_ICON[r.persona]}</span>
          <div className="stack" style={{ gap: 4 }}>
            <span className="kicker" id="jg-card">{t('jg.yourCard')}</span>
            <h2 className="lib-name">{t(`jg.p.${r.persona}` as 'jg.p.tenth')}</h2>
            <p className="muted" style={{ margin: 0 }}>{t(`jg.p.${r.persona}.d` as 'jg.p.tenth.d')}</p>
          </div>
        </div>
        <div className="lib-stats">
          <span><b>{r.closeness}</b>{t('jg.closeness')}</span>
          <span><b>{t('jg.place', { n: r.place, total: panelSize })}</b>{t('jg.panelOf', { n: panelSize })}</span>
        </div>
        <p>{t('jg.summary', { within: r.within, n: els.length, dir: r.bias >= 0 ? t('jg.above') : t('jg.below'), by: Math.abs(r.bias).toFixed(2) })}</p>
        <p className="small"><b>{t('jg.calls')}</b> · {(callsTotal ? t('jg.callsText', { hit: r.calls.hit, total: callsTotal }) : t('jg.callsNone')) + (r.calls.extra ? t('jg.callsExtra', { n: r.calls.extra }) : '')}</p>
      </section>

      <section className="stack" aria-labelledby="jg-seat">
        <h2 className="h2" id="jg-seat">{t('jg.seat')}</h2>
        <p className="small muted">{t('jg.seatHint')}</p>
        <ol className="jg-rank">
          {r.ranking.map((x, i) => (
            <li key={x.judge ?? 'you'} className={x.judge === null ? 'you' : ''}>
              <span className="jg-rank-no">{i + 1}</span>
              <span className="jg-rank-name">{x.judge === null ? t('jg.you') : t('jg.judge', { n: x.judge })}</span>
              <span className="jg-rank-bar"><i style={{ width: `${Math.max(3, (x.d / worst) * 100)}%` }} /></span>
              <span className="mono small">{x.d.toFixed(2)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="stack" aria-labelledby="jg-els">
        <h2 className="h2" id="jg-els">{t('jg.byElement')}</h2>
        <ol className="jg-res">
          {r.els.map((e, i) => {
            const code = els[i][0];
            const missed = e.calls.filter((c) => !e.flagged.includes(c));
            const extra = e.flagged.filter((c) => !e.calls.includes(c));
            return (
              <li key={i} className="card jg-res-el">
                <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                  <span className="mono jg-code"><span className="kind-dot" style={{ background: colourOf(code) }} />{cleanCode(code)}</span>
                  <span className="small muted">{t('jg.youPanel', { you: sign(e.you), panel: sign(e.panel, 2) })}</span>
                  <span className="small">
                    {e.calls.length ? t('jg.called', { code }) : t('jg.cleanTag')}
                    {missed.length > 0 && <span className="jg-miss"> · {t('jg.missed', { f: missed.join(' ') })}</span>}
                    {extra.length > 0 && <span className="muted"> · {t('jg.notCalled', { f: extra.join(' ') })}</span>}
                  </span>
                </div>
                <svg width={W} height={28} viewBox={`0 0 ${W} 28`} role="img" aria-label={`${t('jg.lYou')} ${sign(e.you)}; ${t('jg.lJudges')} ${e.judges.join(', ')}`}>
                  <line x1={8} x2={W - 8} y1={14} y2={14} stroke="var(--line2)" />
                  <line x1={X(0)} x2={X(0)} y1={4} y2={24} stroke="var(--line2)" />
                  {dots[i].map((d, k) => <circle key={k} cx={X(d.g)} cy={d.y} r={2.6} fill="var(--muted)" opacity={0.7} />)}
                  <line x1={X(e.panel)} x2={X(e.panel)} y1={2} y2={26} stroke="var(--ink)" strokeWidth={1.6} />
                  <circle cx={X(e.you)} cy={14} r={6} fill="none" stroke="var(--ice)" strokeWidth={2.4} />
                </svg>
                <span className={'jg-diff mono' + (Math.abs(e.diff) <= 0.5 ? ' good' : Math.abs(e.diff) > 1 ? ' far' : '')}>
                  {Math.abs(e.diff) < 0.005 ? t('jg.exact') : sign(e.diff, 2)}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="small muted jg-legend-res">
          <span><i className="jg-k you" />{t('jg.lYou')}</span>
          <span><i className="jg-k judges" />{t('jg.lJudges')}</span>
          <span><i className="jg-k pn" />{t('jg.lPanel')}</span>
        </p>
      </section>

      <ReportBox keyName={j.key} />
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={again}>{t('jg.again')}</button>
        <Link className="btn ghost" to={to('/games/judge/')}>{t('jg.another')}</Link>
        <a className="btn ghost" href={pdfLink(j.sheet, j.p)} target="_blank" rel="noopener noreferrer">{t('jg.sheet')} ↗</a>
      </div>
    </div>
  );
}

/** The timing reports made on this program, ready to copy into a message. */
function ReportBox({ keyName }: { keyName: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const mine = loadReports().filter((r) => r.key === keyName);
  if (!mine.length) return null;
  return (
    <section className="card stack" style={{ gap: 8 }}>
      <h2 className="h2" style={{ margin: 0 }}>{t('jg.rep.title', { n: mine.length })}</h2>
      <p className="small muted" style={{ margin: 0 }}>{t('jg.rep.hint')}</p>
      <div className="row">
        <button type="button" className="btn ghost" onClick={() => navigator.clipboard?.writeText(reportText(mine)).then(() => setCopied(true))}>
          {copied ? t('jg.tt.copied') : t('jg.rep.copy')}
        </button>
      </div>
    </section>
  );
}
