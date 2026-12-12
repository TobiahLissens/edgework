export function Trace({ d, width = 64 }: { d: string; width?: number }) {
  return (
    <svg width={width} height={width / 2} viewBox="0 0 64 32" aria-hidden="true">
      <path d={d} fill="none" stroke="var(--cat, var(--ice))" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Difficulty({ level, label }: { level: 1 | 2 | 3; label: string }) {
  return (
    <span className="diff" title={label}>
      {[1, 2, 3].map((n) => <i key={n} className={n <= level ? 'on' : ''} />)}
      <span>{label}</span>
    </span>
  );
}
