import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import type { CSSProperties } from 'react';
import { GAMES, loadStats, type GameId } from '../lib/games';

// Not on the Games page for now; their pages still work by address.
const HIDDEN: GameId[] = ['jump', 'code'];
import { GameArt, GAME_ACCENT as ACCENT } from '../components/GameArt';

/** Big faint code behind each emblem. */
const MARK: Record<GameId, string> = { jump: '3A', code: 'CCoSp4', value: '+/−' };

function BestDots({ best, label }: { best?: number; label: string }) {
  return (
    <span className="best" role="img" aria-label={label}>
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={best !== undefined && i < best ? 'on' : ''} />)}
      <span className="small muted" aria-hidden="true">{label}</span>
    </span>
  );
}

export function Games() {
  const { t, to } = useT();
  const stats = loadStats();
  return (
    <div className="wrap page">
      <div className="el-head">
        <span className="kicker">{t('games.kicker')}</span>
        <h1 className="hero-title">{t('games.title1')}<em style={{ color: 'var(--ice)' }}>{t('games.title2')}</em></h1>
        <p className="lede">{t('games.lede')}</p>
      </div>
      <div className="game-grid">
        {GAMES.filter((g) => !HIDDEN.includes(g)).map((g) => {
          const s = stats[g];
          return (
            <Link key={g} to={to('/play/' + g + '/')} className="card game-card" style={{ '--accent': ACCENT[g] } as CSSProperties}>
              <div className="game-art">
                <span className="game-mark" aria-hidden="true">{MARK[g]}</span>
                <GameArt game={g} />
              </div>
              <div className="game-body">
                <h3>{t(`games.${g}.title` as 'games.jump.title')}</h3>
                <p className="muted">{t(`games.${g}.desc` as 'games.jump.desc')}</p>
                <div className="game-foot">
                  <BestDots best={s?.best} label={s ? t('games.best', { n: s.best }) : t('games.noBest')} />
                  <span className="game-play">{t('games.play')}<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg></span>
                </div>
              </div>
            </Link>
          );
        })}
        <Link to={to('/games/judge/')} className="card game-card" style={{ '--accent': 'var(--gold)' } as CSSProperties}>
          <div className="game-art">
            <span className="game-mark" aria-hidden="true">+3</span>
            <GameArt game="goe" />
          </div>
          <div className="game-body">
            <h3>{t('jg.title')}</h3>
            <p className="muted">{t('jg.card')}</p>
            <div className="game-foot">
              <span />
              <span className="game-play">{t('games.play')}<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg></span>
            </div>
          </div>
        </Link>
      </div>
      <section className="stack">
        <h2 className="h2">{t('games.later')}</h2>
        <div className="later-grid">
          {(['edge', 'builder'] as const).map((k) => (
            <div key={k} className="later-card">
              <GameArt game={k} />
              <span>{t(`games.${k}.title` as 'games.edge.title')}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
