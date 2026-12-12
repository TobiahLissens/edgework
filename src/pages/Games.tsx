import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import { GAMES, loadStats } from '../lib/games';

const MARK = { jump: 'Lz', code: '3A<', value: '>' } as const;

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
      <div className="grid">
        {GAMES.map((g) => {
          const s = stats[g];
          return (
            <div key={g} className="card game-card">
              <span className="mark" aria-hidden="true">{MARK[g]}</span>
              <h3>{t(`games.${g}.title` as 'games.jump.title')}</h3>
              <p className="muted">{t(`games.${g}.desc` as 'games.jump.desc')}</p>
              <span className="small muted">{s ? t('games.best', { n: s.best }) : t('games.noBest')}</span>
              <Link to={to('/play/' + g + '/')} className="btn" style={{ alignSelf: 'flex-start' }}>{t('games.play')}</Link>
            </div>
          );
        })}
      </div>
      <section className="stack">
        <h2 className="h2">{t('games.later')}</h2>
        <div className="row" style={{ gap: 8 }}>
          {(['games.goe.title', 'games.edge.title', 'games.builder.title'] as const).map((k) => (
            <span key={k} className="chip" style={{ opacity: 0.6 }}>{t(k)}</span>
          ))}
        </div>
      </section>
    </div>
  );
}
