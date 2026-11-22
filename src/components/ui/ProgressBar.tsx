import { cn } from '@/lib/cn'

export interface ProgressBarProps {
  /** 0–100 (values outside are clamped). */
  value: number
  /** Accessible name, e.g. "CS301 weekly study goal". */
  label: string
  /** Optional human-readable value for screen readers, e.g. "4.5 of 6 hours". */
  valueText?: string
  tone?: 'primary' | 'success'
  className?: string
}

/** Thin horizontal progress bar on a light-navy track. */
export function ProgressBar({ value, label, valueText, tone = 'primary', className }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value))

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-valuetext={valueText}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-primary-50', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-300',
          tone === 'success' ? 'bg-success' : 'bg-primary-600',
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
