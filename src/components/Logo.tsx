import { Link } from 'react-router-dom';
import { useT } from '../i18n';

/** The three-turn swash logo chosen on the design canvas. */
export function Logo({ label }: { label: string }) {
  const { to } = useT();
  return (
    <Link to={to('/')} className="logo" aria-label={label}>
      <span>Edgework</span>
      <svg width="128" height="16" viewBox="0 0 220 30" aria-hidden="true">
        <path d="M4 18 C 44 20, 74 18, 96 6 C 98 14, 104 20, 120 23 C 150 28, 190 26, 216 20" fill="none" stroke="var(--ice)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="216" cy="20" r="5" fill="var(--rose)" />
      </svg>
    </Link>
  );
}
