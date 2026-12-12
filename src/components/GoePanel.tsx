import { useT } from '../i18n';
import { fmt, goePoints, row, SOV_SEASON } from '../lib/sov';

/** Grid of points per GOE grade, from the official table row of `code`. */
export function GoeGrid({ code, grade, onGrade }: { code: string; grade: number; onGrade: (g: number) => void }) {
  const { t } = useT();
  const r = row(code);
  if (!r) return null;
  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="seg-label">{t('el.goe')}</span>
      </div>
      <input
        type="range" min={-5} max={5} step={1} value={grade}
        onChange={(e) => onGrade(Number(e.target.value))}
        aria-label={t('el.goe')}
        aria-valuetext={(grade > 0 ? '+' : '') + grade}
      />
      <div className="goe-grid">
        {Array.from({ length: 11 }, (_, i) => i - 5).map((g) => (
          <button key={g} type="button" className={g > 0 ? 'pos' : g < 0 ? 'neg' : ''} aria-pressed={g === grade} onClick={() => onGrade(g)}>
            <span className="g">{g > 0 ? '+' + g : g === 0 ? '0' : '−' + -g}</span>
            <span className="p">{fmt(goePoints(code, g) ?? 0, true)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function goeNote(code: string, choreo: boolean, t: ReturnType<typeof useT>['t']) {
  const step = goePoints(code, 1) ?? 0;
  return t(choreo ? 'el.goeNoteChoreo' : 'el.goeNote', { step: step.toFixed(2), season: SOV_SEASON });
}
