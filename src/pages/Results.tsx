import { elementPath } from '../lib/paths';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { byId } from '../data/elements';
import { useT } from '../i18n';
import { describeCode } from '../lib/describe';
import { edgePhrase } from '../lib/edges';
import type { ResultState } from './Quiz';

function Medal({ color }: { color: string }) {
  return (
    <svg width="120" height="140" viewBox="0 0 120 140" aria-hidden="true">
      <path d="M34 0 L60 52 L86 0 Z" fill="var(--rose)" opacity="0.85" />
      <circle cx="60" cy="88" r="44" fill={color} stroke="var(--ink)" strokeWidth="2" />
      <circle cx="60" cy="88" r="32" fill="none" stroke="var(--ink)" strokeOpacity="0.4" strokeWidth="2" />
      <path d="M38 96 C 50 98, 58 94, 64 84 C 66 90, 70 94, 80 96" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Results() {
  const { t, tl, lang, to } = useT();
  const state = useLocation().state as ResultState | null;
  if (!state) return <Navigate to={to('/games/')} replace />;
  const { game, log, bestStreak, seconds, newBest } = state;
  const score = log.filter((a) => a.answer === a.given).length;
  const medal = score >= 8 ? 'gold' : score >= 6 ? 'silver' : score >= 4 ? 'bronze' : 'none';
  const medalColor = { gold: '#F2C14E', silver: '#C9D3DE', bronze: '#D08B52', none: 'var(--raised)' }[medal];
  const name = (v: string) => (game === 'jump' ? tl(byId(v)!.name) : game === 'code' ? describeCode(v, lang) : v === '=' ? t('quiz.equal') : v);

  // The pair mixed up most often (jump game), to suggest what to practise.
  const pairs = new Map<string, number>();
  for (const a of log) if (a.answer !== a.given && game === 'jump') {
    const key = [a.answer, a.given].sort().join('|');
    pairs.set(key, (pairs.get(key) ?? 0) + 1);
  }
  const worst = [...pairs.entries()].sort((a, b) => b[1] - a[1])[0];
  const worstEls = worst ? worst[0].split('|').map((id) => byId(id)!) : null;
  const why = worstEls
    ? worstEls.map((e) => `${tl(e.name)}: ${edgePhrase(e.jump!.takeoff, lang)}${e.jump!.toe ? (lang === 'nl' ? ', met teenijzer' : ', toe pick') : ''}.`).join(' ')
    : '';
  const study = worstEls?.[0] ?? (log.find((a) => a.answer !== a.given && a.studyId) ? byId(log.find((a) => a.answer !== a.given)!.studyId!) : undefined);
  const mm = Math.floor(seconds / 60), ss = String(seconds % 60).padStart(2, '0');

  return (
    <div className="wrap page">
      <div className="quiz">
        <div className="quiz-top">
          <Link to={to('/games/')} className="back">← {t('quiz.quit')}</Link>
          <strong>{t(`games.${game}.title` as 'games.jump.title')}</strong>
          <span className="chip">{t('quiz.pts', { n: score })}</span>
        </div>
        <span className="kicker">{t('res.title')}</span>
        <div className="row" style={{ gap: 28, alignItems: 'center' }}>
          <Medal color={medalColor} />
          <div className="stack">
            <h1 className="hero-title" style={{ fontSize: 40 }}>{t(`res.${medal}` as 'res.gold')}</h1>
            <div className="results-score"><b>{score}</b><span>/ {log.length}</span></div>
            {newBest && score > 0 && <span className="chip" style={{ alignSelf: 'flex-start', borderColor: 'var(--gold)', color: 'var(--gold)' }}>{t('res.best')}</span>}
          </div>
        </div>
        <div className="fact-grid">
          <div className="fact"><span className="k">{t('res.bestStreak')}</span><span className="v">{bestStreak}</span></div>
          <div className="fact"><span className="k">{t('res.time')}</span><span className="v">{mm}:{ss}</span></div>
          <div className="fact"><span className="k">{t('res.medals')}</span><span className="v" style={{ fontSize: 13 }}>{t('res.medalRule')}</span></div>
        </div>
        <section className="stack">
          <h2 className="h2">{t('res.answers')}</h2>
          <div className="ans-list">
            {log.map((a, i) => (
              <div key={i} className={'ans ' + (a.answer === a.given ? 'ok' : 'bad')}>
                <span className="n">{i + 1}</span>
                <span>{a.answer === a.given ? name(a.answer) : t('res.youSaid', { right: name(a.answer), wrong: name(a.given) })}</span>
              </div>
            ))}
          </div>
        </section>
        <div className="panel">
          {worstEls ? (
            <>
              <h2 className="h2">{t('res.workOn', { a: tl(worstEls[0].name), b: tl(worstEls[1].name) })}</h2>
              <p className="muted">{t('res.workOnBody', { n: worst![1], why })}</p>
            </>
          ) : (
            <p className="muted">{score === log.length ? t('res.perfect') : ''}</p>
          )}
        </div>
        <div className="row">
          <Link to={to('/play/' + game + '/')} className="btn">{t('res.again')}</Link>
          {study && <Link to={to(elementPath(study))} className="btn ghost">{t('res.study', { name: tl(study.name) })}</Link>}
          <Link to={to('/games/')} className="btn ghost">{t('res.all')}</Link>
        </div>
      </div>
    </div>
  );
}
