import { useT } from '../i18n';
import { ERRORS, PLUS_GOE, type GoeGroup } from '../data/goe';

export function PlusGoe({ group }: { group: GoeGroup }) {
  const { t, tl } = useT();
  return (
    <section className="stack">
      <h2 className="h2">{t('el.plusGoe')}</h2>
      <ol className="list">
        {PLUS_GOE[group].map((b, i) => (
          <li key={i} className={i < 2 ? 'key' : ''}><span className="dot">{i + 1}</span><span>{tl(b)}</span></li>
        ))}
      </ol>
      <p className="small muted">{t('el.plusGoeNote')}</p>
    </section>
  );
}

export function Errors({ group }: { group: keyof typeof ERRORS }) {
  const { t, tl, lang } = useT();
  const range = (r: string) => (lang === 'nl' ? r.replace(' to ', ' tot ') : r);
  return (
    <section className="stack">
      <h2 className="h2">{t('el.errors')}</h2>
      <ul className="list">
        {ERRORS[group].map((e, i) => (
          <li key={i}><span className="range">{range(e.range)}</span><span>{tl(e.what)}</span></li>
        ))}
      </ul>
      <p className="small muted">{t('el.errorsNote')}</p>
    </section>
  );
}
