import { cn } from '../../utils/cn.ts';

function parseRatio(value: string): [number, number] {
  const [rawW, rawH] = value.split(':');
  const w = Number(rawW);
  const h = Number(rawH);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return [1, 1];
  return [w, h];
}

export function AspectRatioPicker({
  options,
  value,
  onChange,
  ariaLabel = 'Proporção',
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option === value;
        const [w, h] = parseRatio(option);
        const box = 36;
        const ratio = w / h;
        const width = ratio >= 1 ? box : box * ratio;
        const height = ratio >= 1 ? box / ratio : box;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`Proporção ${option}`}
            onClick={() => onChange(option)}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-xl border px-3 pb-2 pt-2.5 transition-colors',
              selected
                ? 'border-primary bg-primary-soft text-primary'
                : 'border-line bg-surface-2 text-muted hover:border-line-strong hover:text-ink',
            )}
          >
            <span className="flex h-10 w-10 items-center justify-center" aria-hidden="true">
              <span
                className={cn('block rounded-[3px] border-2', selected ? 'border-primary bg-primary/25' : 'border-current')}
                style={{ width: `${width}px`, height: `${height}px` }}
              />
            </span>
            <span className="font-mono text-[11px] font-medium leading-none">{option}</span>
          </button>
        );
      })}
    </div>
  );
}
