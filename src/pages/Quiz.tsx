import { Fragment, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { byId } from '../data/elements';
import { useT } from '../i18n';
import { makeRound, saveResult, type GameId, type Question } from '../lib/games';
import { describeCode } from '../lib/describe';
import { edgePhrase } from '../lib/edges';
import { baseValue } from '../lib/sov';
import { jumpTimeline, type FigureJump } from '../lib/figure';
import { useSettings } from '../lib/settings';
import { SideFigure } from '../components/SideFigure';
import { GameArt, GAME_ACCENT } from '../components/GameArt';

export interface AnswerLog { answer: string; given: string; studyId?: string }
export interface ResultState { game: GameId; log: AnswerLog[]; bestStreak: number; seconds: number; newBest: boolean }

export function Quiz() {
  const { game = 'jump' } = useParams() as { game: GameId };
  const { t, tl, lang, to } = useT();
  const navigate = useNavigate();
  const questions = useMemo<Question[]>(() => makeRound(game), [game]);
  const [i, setI] = useState(0);
  const [given, setGiven] = useState<string | null>(null);
  const [log, setLog] = useState<AnswerLog[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const started = useRef(Date.now());
  const [showFig, setShowFig] = useState(false);
  const { settings } = useSettings();
  const q = questions[i];
  const figTimeline = useMemo(() => {
    const j = game === 'jump' && q ? byId(q.answer)?.jump?.jump : undefined;
    return j ? jumpTimeline(j as FigureJump, j === 'A' ? 2.5 : 2) : null;
  }, [game, q]);
  if (!q) return null;
  const score = log.filter((a) => a.answer === a.given).length;

  const label = (opt: string): string => {
    if (game === 'jump') return tl(byId(opt)!.name);
    if (game === 'code') return describeCode(opt, lang);
    return opt === '=' ? t('quiz.equal') : opt;
  };

  const choose = (opt: string) => {
    if (given) return;
    setGiven(opt);
    const ok = opt === q.answer;
    const s = ok ? streak + 1 : 0;
    setStreak(s);
    setBestStreak(Math.max(bestStreak, s));
    setLog([...log, { answer: q.answer, given: opt, studyId: q.studyId }]);
  };

  const next = () => {
    if (i + 1 < questions.length) {
      setI(i + 1);
      setGiven(null);
      setShowFig(false);
      return;
    }
    const finalScore = log.filter((a) => a.answer === a.given).length;
    const { newBest } = saveResult(game, finalScore, bestStreak);
    const state: ResultState = { game, log, bestStreak, seconds: Math.round((Date.now() - started.current) / 1000), newBest };
    navigate(to('/results/'), { state, replace: true });
  };

  const right = given !== null && given === q.answer;
  const title = t(`games.${game}.title` as 'games.jump.title');

  return (
    <div className="wrap page">
      <div className="quiz" style={{ '--accent': GAME_ACCENT[game] } as CSSProperties}>
        <div className="quiz-top">
          <Link to={to('/games/')} className="back">← {t('quiz.quit')}</Link>
          <strong className="quiz-title"><GameArt game={game} />{title}</strong>
          <span className="quiz-score" aria-live="polite">{t('quiz.pts', { n: score })}</span>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="small muted">{t('quiz.question', { n: i + 1, total: questions.length })}</span>
            {streak > 1 && <span key={streak} className="streak">★ {t('quiz.streak', { n: streak })}</span>}
          </div>
          {/* One dot per question: right, wrong, current, to come. */}
          <ol className="qdots" aria-label={t('quiz.question', { n: i + 1, total: questions.length })}>
            {questions.map((_, k) => {
              const a = log[k];
              const state = a ? (a.answer === a.given ? 'ok' : 'bad') : k === i ? 'now' : '';
              return <li key={k} className={state} />;
            })}
          </ol>
        </div>

        {game === 'jump' && (
          <>
            <span className="kicker">{t('quiz.clues')}</span>
            <h1 className="h2" style={{ fontSize: 30 }}>{t('quiz.whichJump')}</h1>
            <div className="clues">
              {q.prompt.clues!.map((c, k) => {
                const vars: Record<string, string> = {};
                if (c.vars?.edge) vars.edge = edgePhrase(c.vars.edge, lang);
                if (c.vars?.entryId) vars.entry = tl(byId(c.vars.entryId)!.jump!.entry);
                return <div key={k} className="clue">{t(c.key as 'quiz.clue.toe', vars)}</div>;
              })}
            </div>
            {!figTimeline ? null : showFig || given ? (
              <div className="panel quiz-fig">
                <SideFigure
                  timeline={figTimeline}
                  cw={settings.rotation === 'cw'}
                  resetKey={q.answer + i}
                  label={t('quiz.watch')}
                />
              </div>
            ) : (
              <button type="button" className="btn ghost hint-btn" onClick={() => setShowFig(true)}>▶ {t('quiz.watch')}</button>
            )}
          </>
        )}
        {game === 'code' && (
          <>
            <h1 className="h2" style={{ fontSize: 30 }}>{t('quiz.whichCode')}</h1>
            <div className="big-code">{q.prompt.code}</div>
          </>
        )}
        {game === 'value' && <h1 className="h2" style={{ fontSize: 30 }}>{t('quiz.whichMore')}</h1>}

        <div className={game === 'value' ? 'stack' : 'answers'}>
          {game === 'value' ? (
            <>
              <div className="vs">
                {q.prompt.pair!.map((c, k) => (
                  <Fragment key={k}>
                    {k === 1 && <span className="or">vs</span>}
                    <button type="button" className={'answer ' + cls(c, given, q.answer)} disabled={!!given} onClick={() => choose(c)}>
                      <span style={{ fontFamily: 'var(--display)', fontStyle: 'italic', fontSize: 28, color: 'var(--rose)' }}>{c}</span>
                      <span className="small muted" style={{ display: 'block', fontWeight: 500 }}>{describeCode(c, lang)}</span>
                      {given && <span style={{ display: 'block' }}>{(baseValue(c) ?? 0).toFixed(2)}</span>}
                    </button>
                  </Fragment>
                ))}
              </div>
              <button type="button" className={'answer ' + cls('=', given, q.answer)} disabled={!!given} onClick={() => choose('=')} style={{ minHeight: 48, fontSize: 16 }}>
                {t('quiz.equal')}
              </button>
            </>
          ) : (
            q.options.map((opt) => (
              <button key={opt} type="button" className={'answer ' + cls(opt, given, q.answer)} disabled={!!given} onClick={() => choose(opt)} style={game === 'code' ? { fontSize: 15 } : undefined}>
                {label(opt)}
              </button>
            ))
          )}
        </div>

        {given && (
          <div key={i} className={'feedback ' + (right ? 'right' : 'wrong')} role="status">
            <strong>{right ? t('quiz.right') : t('quiz.wrong')}</strong>
            {!right && <span>{label(q.answer)}</span>}
            {game === 'jump' && <span className="small muted">{tl(byId(q.answer)!.summary)}</span>}
            {game === 'code' && <span className="small muted">{q.prompt.code} = {describeCode(q.prompt.code!, lang)}</span>}
            <button type="button" className="btn" style={{ alignSelf: 'flex-start', marginTop: 8 }} onClick={next} autoFocus>
              {i + 1 < questions.length ? t('quiz.next') : t('quiz.finish')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function cls(opt: string, given: string | null, answer: string): string {
  if (!given) return '';
  if (opt === answer) return 'right';
  if (opt === given) return 'wrong';
  return '';
}
