import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { elementPath } from '../lib/paths';
import { byId } from '../data/elements';
import { useT } from '../i18n';
import { JumpPage } from './JumpPage';
import { SpinPage } from './SpinPage';
import { SequencePage } from './SequencePage';
import { TurnPage } from './TurnPage';
import { StepPage } from './StepPage';
import { MovePage } from './MovePage';

export function ElementPage() {
  const { id = '' } = useParams();
  const { t, to } = useT();
  const { pathname } = useLocation();
  const el = byId(id);
  if (!el) return <div className="wrap page"><p>{t('notFound')}</p><Link to={to('/')}>{t('el.back')}</Link></div>;
  // An element under the wrong category, e.g. /spins/lutz/, moves to its own address.
  const own = to(elementPath(el));
  if (pathname.replace(/\/?$/, '/') !== own) return <Navigate to={own} replace />;
  // key resets each page's local state when moving between elements.
  if (el.jump) return <JumpPage key={el.id} el={el} />;
  if (el.spin) return <SpinPage key={el.id} el={el} />;
  if (el.sequence) return <SequencePage key={el.id} el={el} />;
  if (el.turn) return <TurnPage key={el.id} el={el} />;
  if (el.move) return <MovePage key={el.id} el={el} />;
  return <StepPage key={el.id} el={el} />;
}
