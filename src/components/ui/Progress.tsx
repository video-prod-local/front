import { cn } from '../../utils/cn.ts';

export function Progress({
  value,
  estimated = false,
  className,
  label,
  size = 'md',
}: {
  value: number;
  estimated?: boolean;
  className?: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const heights = { sm: 'h-1', md: 'h-2', lg: 'h-3' };
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-valuetext={label ? `${Math.round(clamped)}% — ${label}` : `${Math.round(clamped)}%`}
      className={cn('w-full overflow-hidden rounded-full bg-surface-3', heights[size], className)}
    >
      <div
        className={cn('h-full rounded-full bg-accent transition-[width] duration-300 ease-out', estimated && 'progress-estimated')}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
