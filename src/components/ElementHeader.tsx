import { Link } from 'react-router-dom';
import { byId, type Element } from '../data/elements';
import { useT } from '../i18n';

export function ElementHeader({ el, code, kicker }: { el: Element; code?: string; kicker?: string }) {
  const { t, tl } = useT();
  return (
    <>
      <Link to={'/?cat=' + el.category} className="back">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        {t(('cat.' + el.category) as 'cat.jump')}
      </Link>
      <div className="el-head">
        <span className="kicker">{kicker ?? t(('cat1.' + el.category) as 'cat1.jump')}{el.aka ? ' · ' + tl(el.aka) : ''}</span>
        <div className="el-title">
          <h1>{tl(el.name)}</h1>
          <span className="code">{code ?? el.code}</span>
        </div>
        <p className="el-desc">{tl(el.description)}</p>
      </div>
    </>
  );
}

export function Related({ ids }: { ids?: string[] }) {
  const { t, tl } = useT();
  if (!ids?.length) return null;
  return (
    <section className="stack">
      <h2 className="h2">{t('el.related')}</h2>
      <div className="row" style={{ gap: 8 }}>
        {ids.map((id) => <RelatedChip key={id} id={id} tl={tl} />)}
      </div>
    </section>
  );
}

function RelatedChip({ id, tl }: { id: string; tl: ReturnType<typeof useT>['tl'] }) {
  const e = byId(id);
  if (!e) return null;
  return <Link to={'/element/' + id} className="chip" style={{ textDecoration: 'none' }}>{tl(e.name)}</Link>;
}
