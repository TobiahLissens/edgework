import type { GameId } from '../lib/games';

/** Each game takes one accent from the active theme, so its screens suit every theme. */
export const GAME_ACCENT: Record<GameId, string> = { jump: 'var(--ice)', code: 'var(--lilac)', value: 'var(--rose)' };

/**
 * Emblems for the game cards, drawn in a 160×96 box. `currentColor` is the game's accent;
 * var(--ink) and var(--surface) keep the details readable in every theme.
 */
export function GameArt({ game }: { game: GameId | 'goe' | 'edge' | 'builder' }) {
  return (
    <svg viewBox="0 0 160 96" className="game-emblem" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {ART[game]}
    </svg>
  );
}

const ART = {
  // A jump in profile: take-off curve, dotted flight with rotation loops, landing glide.
  jump: (
    <>
      <path d="M8 82 H152" stroke="currentColor" strokeOpacity=".25" strokeWidth="2" />
      <path d="M10 80 C 26 80, 34 78, 42 70" stroke="currentColor" strokeWidth="3.5" />
      <path d="M42 70 C 58 18, 102 18, 118 70" stroke="currentColor" strokeWidth="2.5" strokeDasharray="1 7" />
      <path d="M118 70 C 126 78, 136 80, 152 80" stroke="currentColor" strokeWidth="3.5" />
      {/* Rotations at the top of the arc. */}
      <ellipse cx="80" cy="34" rx="16" ry="6" stroke="var(--ink)" strokeWidth="2.2" />
      <ellipse cx="80" cy="28" rx="16" ry="6" stroke="var(--ink)" strokeWidth="2.2" strokeOpacity=".55" />
      <ellipse cx="80" cy="22" rx="16" ry="6" stroke="var(--ink)" strokeWidth="2.2" strokeOpacity=".25" />
      <path d="M94 38 l4 -3 l-5 -2" stroke="var(--ink)" strokeWidth="2.2" />
      <circle cx="42" cy="70" r="4" fill="currentColor" />
      <circle cx="118" cy="70" r="4" fill="var(--surface)" stroke="currentColor" strokeWidth="2.5" />
      <path fill="currentColor" d="M138 22 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" />
      <path fill="var(--ink)" fillOpacity=".5" d="M22 30 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" />
    </>
  ),
  // Score-sheet code split into tiles, with a magnifier over the call.
  code: (
    <>
      <rect x="10" y="26" width="30" height="40" rx="8" fill="currentColor" fillOpacity=".16" stroke="currentColor" strokeWidth="2" />
      <rect x="46" y="26" width="46" height="40" rx="8" fill="currentColor" fillOpacity=".16" stroke="currentColor" strokeWidth="2" />
      <rect x="98" y="26" width="30" height="40" rx="8" fill="currentColor" stroke="currentColor" strokeWidth="2" />
      <text x="25" y="55" textAnchor="middle" fontSize="24" fontWeight="800" fill="var(--ink)" fontFamily="Manrope, sans-serif">3</text>
      <text x="69" y="55" textAnchor="middle" fontSize="24" fontWeight="800" fill="var(--ink)" fontFamily="Manrope, sans-serif">Lz</text>
      <text x="113" y="55" textAnchor="middle" fontSize="24" fontWeight="800" fill="var(--surface)" fontFamily="Manrope, sans-serif">&lt;</text>
      <circle cx="122" cy="40" r="17" stroke="var(--ink)" strokeWidth="3.5" />
      <path d="M134 53 L148 68" stroke="var(--ink)" strokeWidth="5.5" />
      <path d="M14 78 H40 M50 78 H88 M100 78 H126" stroke="currentColor" strokeOpacity=".35" strokeWidth="2" strokeDasharray="3 4" />
    </>
  ),
  // Two values side by side, one rising, one falling.
  value: (
    <>
      <path d="M8 84 H152" stroke="currentColor" strokeOpacity=".25" strokeWidth="2" />
      <rect x="30" y="50" width="34" height="34" rx="7" fill="currentColor" fillOpacity=".22" stroke="currentColor" strokeWidth="2" />
      <rect x="96" y="22" width="34" height="62" rx="7" fill="currentColor" stroke="currentColor" strokeWidth="2" />
      <text x="47" y="72" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--ink)" fontFamily="Manrope, sans-serif">3S</text>
      <text x="113" y="58" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--surface)" fontFamily="Manrope, sans-serif">3Lz</text>
      <path d="M80 30 l-7 8 M80 30 l7 8 M80 30 V52" stroke="var(--ink)" strokeWidth="3" />
      <path d="M80 80 l-7 -8 M80 80 l7 -8 M80 80 V58" stroke="var(--ink)" strokeWidth="3" strokeOpacity=".4" />
      <path fill="currentColor" d="M142 10 l2 5.4 5.4 2 -5.4 2 -2 5.4 -2 -5.4 -5.4 -2 5.4 -2z" />
    </>
  ),
  goe: (
    <>
      {[-3, -2, -1, 0, 1, 2, 3].map((g, i) => (
        <rect key={g} x={14 + i * 19} y={60 - Math.max(g, 0) * 12} width="14" height={24 + Math.max(g, 0) * 12} rx="4" fill="currentColor" fillOpacity={g < 0 ? 0.2 : 0.35 + g * 0.2} />
      ))}
    </>
  ),
  edge: (
    <>
      <path d="M14 70 C 50 20, 110 20, 146 70" stroke="currentColor" strokeWidth="4" />
      <path d="M14 82 C 50 32, 110 32, 146 82" stroke="currentColor" strokeOpacity=".35" strokeWidth="4" strokeDasharray="2 8" />
    </>
  ),
  builder: (
    <>
      <rect x="12" y="40" width="40" height="18" rx="6" fill="currentColor" fillOpacity=".5" />
      <rect x="58" y="40" width="28" height="18" rx="6" fill="currentColor" fillOpacity=".3" />
      <rect x="92" y="40" width="56" height="18" rx="6" fill="currentColor" fillOpacity=".7" />
      <path d="M12 70 H148" stroke="currentColor" strokeOpacity=".3" strokeWidth="2" />
    </>
  )
} as const;
