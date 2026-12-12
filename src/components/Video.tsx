import { useState } from 'react';
import type { Video as V } from '../data/elements';
import { useT } from '../i18n';

/**
 * A YouTube video that loads only when tapped, from the privacy-enhanced domain.
 * Nothing is requested from YouTube until then. A plain link is always there as a fallback.
 */
export function Video({ video }: { video: V }) {
  const { t, tl } = useT();
  const [on, setOn] = useState(false);
  const watch = `https://www.youtube.com/watch?v=${video.id}`;
  return (
    <div className="video">
      <div className="frame">
        {on ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" className="poster" onClick={() => setOn(true)} aria-label={video.title}>
            <span className="play">
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="var(--bg)" d="M8 5v14l11-7z" /></svg>
            </span>
            <span>{t('el.videoConsent')}</span>
          </button>
        )}
      </div>
      <span className="title">{video.title}</span>
      <span className="sub">
        YouTube{video.note ? ' · ' + tl(video.note) : ''} · <a href={watch} target="_blank" rel="noreferrer">{t('el.videoFallback')}</a>
      </span>
    </div>
  );
}

export function Videos({ videos }: { videos: V[] }) {
  const { t } = useT();
  return (
    <section className="stack">
      <h2 className="h2">{t('el.watch')}</h2>
      {videos.length ? videos.map((v) => <Video key={v.id} video={v} />) : <p className="novideo">{t('el.noVideo')}</p>}
    </section>
  );
}
