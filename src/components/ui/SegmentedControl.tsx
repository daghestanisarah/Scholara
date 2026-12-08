import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Optional number shown next to the label (e.g. how many items the option shows). */
  count?: number
  /** Optional Lucide icon before the label. */
  icon?: LucideIcon
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Describes the group for screen readers, e.g. "Filter by status". */
  label: string
  /** Stretch to the container width with equal-width segments. */
  fullWidth?: boolean
  /** Phones: show the options as a 2-column grid (for 4+ options that don't fit in one row). One row from `sm`. */
  gridOnMobile?: boolean
  disabled?: boolean
  /** Show only the icons (every option needs one); the label becomes the accessible name and tooltip. */
  iconOnly?: boolean
  className?: string
}

/**
 * A row of toggle buttons where exactly one is selected (filters, tabs, status pickers).
 * Plain buttons with `aria-pressed`, so it works with keyboard and screen readers.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  fullWidth = false,
  gridOnMobile = false,
  disabled = false,
  iconOnly = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'rounded-control border border-line bg-surface p-1 shadow-card',
        gridOnMobile ? 'grid grid-cols-2 gap-1 sm:flex sm:gap-0' : 'flex',
        className,
      )}
    >
      {options.map((option) => {
        const selected = option.value === value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-label={iconOnly ? option.label : undefined}
            title={iconOnly ? option.label : undefined}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-150',
              iconOnly ? 'px-2' : 'px-3',
              'disabled:pointer-events-none disabled:opacity-50',
              !fullWidth && 'sm:flex-none',
              selected ? 'bg-primary-50 text-primary-700' : 'text-ink-muted hover:bg-canvas hover:text-ink',
            )}
          >
            {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
            {!iconOnly && option.label}
            {option.count !== undefined && (
              <span className={cn('text-xs tabular-nums', selected ? 'text-primary-700' : 'text-ink-muted')}>
                {option.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
