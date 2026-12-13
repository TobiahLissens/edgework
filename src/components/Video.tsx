import type { Video as V } from '../data/elements';
import { useT } from '../i18n';

/**
 * A YouTube player embedded straight away, so its thumbnail shows as soon as the page loads.
 * The iframe is lazy, so players further down the page load as they scroll into view.
 */
export function Video({ video }: { video: V }) {
  const { tl, t } = useT();
  const watch = `https://www.youtube.com/watch?v=${video.id}`;
  return (
    <div className="video">
      <div className="frame">
        <iframe
          src={`https://www.youtube.com/embed/${video.id}?rel=0`}
          title={video.title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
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
