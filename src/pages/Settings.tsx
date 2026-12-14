import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { localize } from '../lib/paths';
import { useT } from '../i18n';
import { useSettings, type Theme } from '../lib/settings';
import { resetStats } from '../lib/games';
import { clearJudgeBest } from './judge/data';
import { SOV_SOURCE } from '../lib/sov';
import { Segmented } from '../components/Segmented';

const THEMES: { id: Theme }[] = [{ id: 'ice' }, { id: 'arena' }, { id: 'gala' }, { id: 'show' }];

export function Settings() {
  const { t, lang } = useT();
  const { settings, update } = useSettings();
  const navigate = useNavigate();
  const [cleared, setCleared] = useState(false);
  return (
    <div className="wrap page">
      <div className="el-head">
        <h1 className="hero-title" style={{ fontSize: 44 }}>{t('set.title')}</h1>
        <p className="lede">{t('set.lede')}</p>
      </div>
      <div className="settings">
        <div className="card set-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <span className="t">{t('set.theme')}</span>
          <div className="swatches" role="group" aria-label={t('set.theme')}>
            {THEMES.map((th) => (
              <button key={th.id} type="button" className="theme-pick" aria-pressed={settings.theme === th.id} onClick={() => update({ theme: th.id })}>
                {/* A miniature page drawn in that theme's own colours. */}
                <span className={'theme-mini t-' + th.id} aria-hidden="true">
                  <span className="tm-bar"><i /><i /><i /></span>
                  <span className="tm-card">
                    <span className="tm-kicker">{t('cat1.jump')}</span>
                    <span className="tm-name">Lutz <em>3Lz</em></span>
                    <span className="tm-line" /><span className="tm-line short" />
                    <span className="tm-btn">5.90</span>
                  </span>
                </span>
                <span className="theme-name">{t(('theme.' + th.id) as 'theme.ice')}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="card set-row">
          <span className="t">{t('set.lang')}</span>
          <Segmented label={t('set.lang')} value={lang} onChange={(v) => { update({ lang: v }); navigate(localize('/settings/', v), { replace: true }); }} options={[{ value: 'en', label: 'English' }, { value: 'nl', label: 'Nederlands' }]} />
        </div>
        <div className="card set-row">
          <div className="stack" style={{ gap: 2 }}>
            <span className="t">{t('set.rotation')}</span>
            <span className="small muted">{t('set.rotationHint')}</span>
          </div>
          <Segmented label={t('set.rotation')} value={settings.rotation} onChange={(v) => update({ rotation: v })} options={[{ value: 'ccw', label: t('jump.ccw') }, { value: 'cw', label: t('jump.cw') }]} />
        </div>
        <div className="card set-row">
          <div className="stack" style={{ gap: 2 }}>
            <span className="t" id="codes-label">{t('set.codes')}</span>
            <span className="small muted">{t('set.codesHint')}</span>
          </div>
          <button type="button" role="switch" className="toggle" aria-checked={settings.codesFirst} aria-labelledby="codes-label" onClick={() => update({ codesFirst: !settings.codesFirst })} />
        </div>
        <div className="card set-row">
          <span className="t">{t('set.reset')}</span>
          <div className="row">
            {cleared && <span className="small muted" role="status">{t('set.resetDone')}</span>}
            <button type="button" className="btn ghost" onClick={() => { resetStats(); clearJudgeBest(); setCleared(true); }}>{t('set.reset')}</button>
          </div>
        </div>
        <div className="card set-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <span className="t">{t('set.about')}</span>
          <p className="small muted">{t('set.aboutBody', { source: SOV_SOURCE })}</p>
        </div>
      </div>
    </div>
  );
}
