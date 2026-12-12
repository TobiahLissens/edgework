import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { audioDuration, deleteMusic, putMusic } from '../../lib/music';
import { clock, isValid, lengthRule, normalise } from '../../lib/program';
import { durationOf, fixTimes, newItem, snap, sortByTime, startTimes, type PlanItem, type Program } from '../../lib/planner';
import { ICON, Ico, colourOf, pickFile, type Change } from './shared';
import { RulesPanel, ScorePanel, type Say } from './ListView';
import { usePlayer, type Player } from './usePlayer';

/** "1:05" or "65" -> 65 seconds. */
export function parseClock(s: string): number | null {
  const m = /^\s*(?:(\d+):)?(\d{1,2}(?:\.\d+)?)\s*$/.exec(s);
  if (!m) return null;
  return Number(m[1] ?? 0) * 60 + Number(m[2]);
}

export function Transport({ player, children }: { player: Player; children?: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className="transport">
      <button type="button" className="play-btn" onClick={player.toggle} aria-label={player.playing ? t('anim.pause') : t('anim.play')}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="var(--bg)" d={player.playing ? ICON.pause : ICON.play} /></svg>
      </button>
      <button type="button" className="icon-btn" onClick={() => player.seek(player.time - 5)} aria-label={t('pl.back5')}><Ico d={ICON.back5} /></button>
      <button type="button" className="icon-btn" onClick={() => player.seek(player.time + 5)} aria-label={t('pl.fwd5')}><Ico d={ICON.fwd5} /></button>
      <span className="tc" aria-live="off"><b>{clock(player.time)}</b> / {clock(player.length)}</span>
      {children}
    </div>
  );
}

/** Puts overlapping chips on separate lanes. */
function lanes(items: { start: number; end: number }[]): number[] {
  const ends: number[] = [];
  return items.map((c) => {
    let l = ends.findIndex((e) => e <= c.start);
    if (l < 0) { l = ends.length; ends.push(0); }
    ends[l] = c.end;
    return l;
  });
}

export function MusicView({ p, change, say }: { p: Program; change: Change; say: Say }) {
  const { t } = useT();
  const player = usePlayer(p);
  const [pps, setPps] = useState(6);
  const [sel, setSel] = useState<string | null>(null);
  const [snapOn, setSnapOn] = useState(true);
  const [draft, setDraft] = useState('');
  const taps = useRef<number[]>([]);
  const times = startTimes(p);
  const len = player.length;
  // Wide enough for the music and for an element that runs past its end.
  const lastEnd = Math.max(len, ...p.items.map((it, i) => times[i] + durationOf(it)));
  const width = Math.ceil(lastEnd * pps) + 60;
  const show = p.segment === 'show';
  const rule = lengthRule(p.segment, p);

  const snapT = (v: number) => (snapOn ? snap(p, v) : Math.round(v * 10) / 10);
  const setTime = (id: string, v: number, tag: string) =>
    change((q) => {
      const f = fixTimes(q);
      return { ...f, items: f.items.map((x) => (x.id === id ? { ...x, t: Math.max(0, Math.min(len - 1, v)) } : x)) };
    }, tag);
  const settle = (tag: string) => change((q) => sortByTime(q), tag);

  const chips = useMemo(() => {
    // A chip is at least as wide as its label, so lanes use the wider of the two.
    const all = p.items.map((it, i) => ({ it, i, start: times[i], end: times[i] + durationOf(it), vis: times[i] + Math.max(durationOf(it), (it.code.length * 8 + 22) / pps) }));
    const els = all.filter((c) => !c.it.free);
    const moves = all.filter((c) => c.it.free);
    const le = lanes(els.map((c) => ({ start: c.start, end: c.vis }))), lm = lanes(moves.map((c) => ({ start: c.start, end: c.vis })));
    return { els: els.map((c, k) => ({ ...c, lane: le[k] })), moves: moves.map((c, k) => ({ ...c, lane: lm[k] })), nE: Math.max(1, ...le.map((l) => l + 1)), nM: Math.max(1, ...lm.map((l) => l + 1)) };
  }, [p.items, times, pps]);

  // Space plays and pauses; arrows nudge the selected element.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); player.toggle(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const addMusic = async () => {
    const f = await pickFile('audio/*');
    if (!f) return;
    try {
      const duration = await audioDuration(f);
      await putMusic(p.id, f);
      change((q) => ({ ...q, music: { name: f.name, duration } }));
      player.reload();
    } catch {
      say(t('pl.music.bad'));
    }
  };
  const removeMusic = async () => {
    await deleteMusic(p.id);
    change((q) => { const { music: _m, ...rest } = q; return rest as Program; });
    player.reload();
  };
  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((x) => now - x < 3000), now].slice(-8);
    const tp = taps.current;
    if (tp.length >= 4) {
      const bpm = Math.round((60000 * (tp.length - 1)) / (tp[tp.length - 1] - tp[0]));
      if (bpm >= 30 && bpm <= 300) change((q) => ({ ...q, bpm }), 'bpm');
    }
  };
  const addAtPlayhead = () => {
    const raw = draft.trim();
    if (!raw) return;
    const code = normalise(raw);
    const valid = isValid(code);
    if (!valid && !show) { say(t('calc.unknown')); return; }
    const it = valid ? newItem(code) : newItem(raw, 0, true);
    const at = snapT(player.time);
    change((q) => sortByTime({ ...fixTimes(q), items: [...fixTimes(q).items, { ...it, t: at }] }));
    say(t('pl.addedAt', { code: it.code, at: clock(at) }), true);
    setDraft('');
    setSel(it.id);
  };

  const selected = p.items.find((x) => x.id === sel);
  const selIndex = p.items.findIndex((x) => x.id === sel);
  const beat = p.bpm ? 60 / p.bpm : 0;

  const chip = (c: { it: PlanItem; i: number; start: number; end: number; lane: number }, laneH: number) => {
    const w = Math.max(12, (c.end - c.start) * pps);
    const isSel = sel === c.it.id;
    /** Drag an edge of the selected chip: the right edge sets the length, the left edge the start with the end kept. */
    const resize = (side: 'start' | 'end') => (e: React.PointerEvent<HTMLSpanElement>) => {
      e.stopPropagation();
      e.preventDefault();
      const el = e.currentTarget;
      el.setPointerCapture(e.pointerId);
      const x0 = e.clientX, t0 = c.start, end0 = c.end, tag = 'resize-' + c.it.id + '-' + e.timeStamp;
      const onMove = (ev: PointerEvent) => {
        const dx = (ev.clientX - x0) / pps;
        change((q) => {
          const f = fixTimes(q);
          return {
            ...f,
            items: f.items.map((x) => {
              if (x.id !== c.it.id) return x;
              if (side === 'end') return { ...x, dur: Math.min(120, Math.max(1, snapT(end0 + dx) - t0)) };
              const start = Math.max(0, Math.min(end0 - 1, snapT(t0 + dx)));
              return { ...x, t: start, dur: Math.min(120, end0 - start) };
            })
          };
        }, tag);
      };
      const onUp = () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
        settle(tag);
      };
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
    };
    return (
      <button
        key={c.it.id}
        type="button"
        className={'tl-chip' + (c.it.free ? ' move' : '') + (sel === c.it.id ? ' sel' : '')}
        style={{ left: c.start * pps, width: w, top: 4 + c.lane * laneH, ['--k' as string]: colourOf(c.it) }}
        aria-label={t('pl.chipLabel', { code: c.it.code, at: clock(c.start), len: Math.round(c.end - c.start) })}
        aria-pressed={sel === c.it.id}
        onClick={() => setSel(c.it.id)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          const step = e.shiftKey ? 5 : beat && snapOn ? beat : 1;
          if (e.altKey) {
            // Alt + arrows change the length.
            const d = Math.min(120, Math.max(1, Math.round((c.end - c.start + (e.key === 'ArrowLeft' ? -step : step)) * 10) / 10));
            change((q) => ({ ...q, items: q.items.map((x) => (x.id === c.it.id ? { ...x, dur: d } : x)) }), 'len-' + c.it.id);
            return;
          }
          setTime(c.it.id, snapT(c.start + (e.key === 'ArrowLeft' ? -step : step)), 'nudge-' + c.it.id);
          settle('nudge-' + c.it.id);
        }}
        onPointerDown={(e) => {
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          setSel(c.it.id);
          const x0 = e.clientX, t0 = c.start, tag = 'drag-' + c.it.id + '-' + e.timeStamp;
          let moved = false;
          const onMove = (ev: PointerEvent) => {
            if (Math.abs(ev.clientX - x0) < 3 && !moved) return;
            moved = true;
            setTime(c.it.id, snapT(t0 + (ev.clientX - x0) / pps), tag);
          };
          const onUp = () => {
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerup', onUp);
            el.removeEventListener('pointercancel', onUp);
            if (moved) settle(tag);
          };
          el.addEventListener('pointermove', onMove);
          el.addEventListener('pointerup', onUp);
          el.addEventListener('pointercancel', onUp);
        }}
      >
        <b>{c.it.code}</b>
        {isSel && <span className="tl-dur">{Math.round((c.end - c.start) * 10) / 10} s</span>}
        {isSel && (
          <>
            <span className="rh start" onPointerDown={resize('start')} title={t('pl.resizeStart')} aria-hidden="true" />
            <span className="rh end" onPointerDown={resize('end')} title={t('pl.resizeEnd')} aria-hidden="true" />
          </>
        )}
      </button>
    );
  };

  const ticks = [];
  for (let s = 0; s <= len; s += 10) ticks.push(s);
  const laneH = 40;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="panel music-panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          {p.music ? (
            <span className="row" style={{ gap: 8 }}>
              <Ico d={ICON.music} />
              <b>{p.music.name}</b>
              <span className="muted">{clock(p.music.duration)}</span>
              {!player.hasAudio && <span className="tag bad">{t('pl.music.missing')}</span>}
            </span>
          ) : (
            <span className="muted">{t('pl.music.none', { len: clock(len) })}</span>
          )}
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="btn ghost small-btn" onClick={addMusic}>{p.music ? t('pl.music.replace') : t('pl.music.add')}</button>
            {p.music && <button type="button" className="btn ghost small-btn" onClick={removeMusic}>{t('pl.music.remove')}</button>}
          </span>
        </div>
        <p className="small muted">{t('pl.music.local')}</p>
        <Transport player={player}>
          <span className="row tempo" style={{ gap: 8 }}>
            <label className="small" htmlFor="bpm">{t('pl.bpm')}</label>
            <input id="bpm" className="mini-input" type="number" min={30} max={300} value={p.bpm ?? ''} placeholder="–" onChange={(e) => { const v = Number(e.target.value); change((q) => ({ ...q, bpm: v >= 30 && v <= 300 ? v : undefined }), 'bpm'); }} />
            <button type="button" className="btn ghost small-btn" onClick={tap} title={t('pl.tapHint')}>{t('pl.tap')}</button>
            <button type="button" className="btn ghost small-btn" onClick={() => change((q) => ({ ...q, beat0: Math.round(player.time * 100) / 100 }))} disabled={!p.bpm}>{t('pl.firstBeat')}</button>
            <label className="row small" style={{ gap: 6 }}>
              <input type="checkbox" checked={snapOn} onChange={(e) => setSnapOn(e.target.checked)} />
              {p.bpm ? t('pl.snapBeat') : t('pl.snapSecond')}
            </label>
          </span>
        </Transport>
      </div>

      <div className="tl-scroll" role="region" aria-label={t('pl.timeline')} tabIndex={0}>
        <div className="tl" style={{ width }}>
          <div className="tl-ruler" onPointerDown={(e) => player.seek((e.clientX - e.currentTarget.getBoundingClientRect().left) / pps)}>
            {ticks.map((s) => (
              <span key={s} className={'tick' + (s % 30 === 0 ? ' major' : '')} style={{ left: s * pps }}>{s % 30 === 0 ? clock(s) : ''}</span>
            ))}
            {rule && (
              <span className="allowed" style={{ left: (rule.nominal - rule.tol) * pps, width: rule.tol * 2 * pps }} title={t('pl.allowedEnd', { len: clock(rule.nominal) })} />
            )}
          </div>
          <div className="tl-track wave" aria-hidden="true">
            <span className="tl-label">{t('pl.track.music')}</span>
            {player.peaks.length > 0 ? (
              <svg width={len * pps} height={48} preserveAspectRatio="none" viewBox={`0 0 ${player.peaks.length} 48`}>
                {player.peaks.map((v, k) => <rect key={k} x={k} y={24 - v * 22} width={0.7} height={Math.max(1, v * 44)} fill="var(--line2)" />)}
              </svg>
            ) : (
              beat > 0 && <div className="beats" style={{ backgroundSize: `${beat * pps * 4}px 100%`, backgroundPositionX: (p.beat0 ?? 0) * pps }} />
            )}
          </div>
          <div className="tl-track" style={{ height: chips.nE * laneH + 8 }}>
            <span className="tl-label">{t('pl.track.elements')}</span>
            {chips.els.map((c) => chip(c, laneH))}
          </div>
          {(show || chips.moves.length > 0) && (
            <div className="tl-track moves" style={{ height: chips.nM * laneH + 8 }}>
              <span className="tl-label">{t('pl.track.moves')}</span>
              {chips.moves.map((c) => chip(c, laneH))}
            </div>
          )}
          <div className="playhead" style={{ left: player.time * pps }} aria-hidden="true" />
        </div>
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="small muted" style={{ maxWidth: 640 }}>{t('pl.musicHint')}</p>
        <label className="row small" style={{ gap: 8 }}>
          {t('pl.zoom')}
          <input type="range" min={2} max={16} value={pps} onChange={(e) => setPps(Number(e.target.value))} style={{ width: 120 }} />
        </label>
      </div>

      <div className="cols">
        <div className="col-main stack" style={{ gap: 16 }}>
          <form className="calc-add" onSubmit={(e) => { e.preventDefault(); addAtPlayhead(); }}>
            <label className="sr-only" htmlFor="add-at">{t('pl.addAtPlayhead')}</label>
            <input id="add-at" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t(show ? 'pl.addShowPlaceholder' : 'calc.addPlaceholder')} autoComplete="off" autoCapitalize="off" spellCheck={false} />
            <button type="submit" className="btn">+ {t('pl.addAt', { at: clock(snapT(player.time)) })}</button>
          </form>
          {selected ? (
            <div className="panel">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h2 className="h2"><span className="kind-dot" style={{ background: colourOf(selected) }} aria-hidden="true" />{selected.code}</h2>
                <button type="button" className="btn ghost small-btn" onClick={() => { change((q) => ({ ...q, items: q.items.filter((x) => x.id !== selected.id) })); setSel(null); say(t('pl.removed', { code: selected.code }), true); }}>{t('pl.remove')}</button>
              </div>
              <div className="row" style={{ gap: 16 }}>
                {selected.free && (
                  <label className="field">{t('pl.moveName')}
                    <input value={selected.code} maxLength={40} onChange={(e) => { const v = e.target.value; change((q) => ({ ...q, items: q.items.map((x) => (x.id === selected.id ? { ...x, code: v } : x)) }), 'name-' + selected.id); }} />
                  </label>
                )}
                <label className="field">{t('pl.starts')}
                  <input key={selected.id + times[selIndex]} defaultValue={clock(times[selIndex])} onBlur={(e) => { const v = parseClock(e.target.value); if (v !== null) { setTime(selected.id, v, 'edit'); settle('edit'); } }} />
                </label>
                <label className="field">{t('pl.lasts')}
                  <input type="number" min={1} max={120} value={Math.round(durationOf(selected))} onChange={(e) => { const v = Number(e.target.value); if (v >= 1 && v <= 120) change((q) => ({ ...q, items: q.items.map((x) => (x.id === selected.id ? { ...x, dur: v } : x)) }), 'dur-' + selected.id); }} />
                </label>
                {!selected.free && (
                  <label className="field">{t('calc.goe')}
                    <select className="goe-select" value={selected.grade} onChange={(e) => { const g = Number(e.target.value); change((q) => ({ ...q, items: q.items.map((x) => (x.id === selected.id ? { ...x, grade: g } : x)) })); }}>
                      {Array.from({ length: 11 }, (_, k) => 5 - k).map((g) => <option key={g} value={g}>{g > 0 ? '+' + g : g}</option>)}
                    </select>
                  </label>
                )}
              </div>
              <button type="button" className="btn ghost small-btn" style={{ alignSelf: 'flex-start' }} onClick={() => player.seek(times[selIndex])}>{t('pl.jumpTo')}</button>
            </div>
          ) : (
            <p className="small muted">{t('pl.selectHint')}</p>
          )}
        </div>
        <aside className="col-side">
          <ScorePanel p={p} />
          <RulesPanel p={p} change={change} />
        </aside>
      </div>
    </div>
  );
}
