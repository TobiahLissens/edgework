import { Link, useParams } from 'react-router-dom';
import { byId } from '../data/elements';
import { useT } from '../i18n';
import { JumpPage } from './JumpPage';
import { SpinPage } from './SpinPage';
import { SequencePage } from './SequencePage';
import { TurnPage } from './TurnPage';
import { StepPage } from './StepPage';

export function ElementPage() {
  const { id = '' } = useParams();
  const { t } = useT();
  const el = byId(id);
  if (!el) return <div className="wrap page"><p>{t('notFound')}</p><Link to="/">{t('el.back')}</Link></div>;
  // key resets each page's local state when moving between elements.
  if (el.jump) return <JumpPage key={el.id} el={el} />;
  if (el.spin) return <SpinPage key={el.id} el={el} />;
  if (el.sequence) return <SequencePage key={el.id} el={el} />;
  if (el.turn) return <TurnPage key={el.id} el={el} />;
  return <StepPage key={el.id} el={el} />;
}
