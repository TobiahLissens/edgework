import { Link, useLocation } from 'react-router-dom';
import { useT } from '../i18n';

const SWASH = 'M4 18 C 44 20, 74 18, 96 6 C 98 14, 104 20, 120 23 C 150 28, 190 26, 216 20';

/** The three-turn swash logo chosen on the design canvas. */
export function Logo({ label }: { label: string }) {
  const { to } = useT();
  // Keyed by the page, so the swash is drawn again each time a page opens.
  const { pathname } = useLocation();
  return (
    <Link to={to('/')} className="logo" aria-label={label}>
      <span>Edgework</span>
      {/* The swash draws itself in once, with a faint spray of ice behind it; then the dot lands. */}
      <svg key={pathname} width="128" height="16" viewBox="0 0 220 30" aria-hidden="true" className="logo-swash">
        <path className="logo-spray" d={SWASH} pathLength={1} fill="none" stroke="var(--ice)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        <path className="logo-line" d={SWASH} pathLength={1} fill="none" stroke="var(--ice)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle className="logo-dot" cx="216" cy="20" r="5" fill="var(--rose)" />
      </svg>
    </Link>
  );
}
