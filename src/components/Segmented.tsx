export interface SegOption<T extends string> { value: T; label: string; disabled?: boolean }

export function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg-wrap" role="group" aria-label={label}>
      <span className="seg-label" aria-hidden="true">{label}</span>
      <div className="seg">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} disabled={o.disabled} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
