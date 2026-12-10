import { clampPercent } from '@/lib/academics'
import { cn } from '@/lib/cn'

export type ProgressBarTone = 'primary' | 'success' | 'warning' | 'danger'

const fillClasses: Record<ProgressBarTone, string> = {
  primary: 'bg-primary-600',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
}

export interface ProgressBarProps {
  /** 0–100 (values outside are clamped). */
  value: number
  /** Accessible name, e.g. "CS301 weekly study goal". */
  label: string
  /** Optional human-readable value for screen readers, e.g. "4.5 of 6 hours". */
  valueText?: string
  tone?: ProgressBarTone
  /**
   * Optional 0–100 position of a thin vertical tick, e.g. "where you should be by today".
   * It is independent of `value`. Describe it in `valueText` for screen readers.
   */
  marker?: number
  /** "md" = 8px (default); "sm" = 6px for compact rows (e.g. the Overview's course pace). */
  size?: 'sm' | 'md'
  className?: string
}

/** Thin horizontal progress bar on a light-navy track, with an optional target marker. */
export function ProgressBar({ value, label, valueText, tone = 'primary', marker, size = 'md', className }: ProgressBarProps) {
  const clamped = clampPercent(value)

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-valuetext={valueText}
      className={cn('relative w-full rounded-full bg-primary-50', size === 'sm' ? 'h-1.5' : 'h-2', className)}
    >
      {/* overflow-hidden lives on this inner track so the marker can stick out above and below */}
      <div className="h-full w-full overflow-hidden rounded-full">
        <div
          className={cn('h-full rounded-full transition-[width] duration-300', fillClasses[tone])}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {marker !== undefined && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-ink ring-2 ring-surface"
          style={{ left: `${clampPercent(marker)}%` }}
        />
      )}
    </div>
  )
}
