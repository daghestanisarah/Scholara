import { cn } from '@/lib/cn'

interface ToggleChipProps {
  id?: string
  pressed: boolean
  onToggle: () => void
  label: string
  /** Small muted second line, e.g. an hour range. */
  hint?: string
  /** Accessible name when the visible label is short (e.g. "Monday" for "Mon"). */
  ariaLabel?: string
  invalid?: boolean
}

/** Multi-select toggle button (aria-pressed), styled like the Study Materials course chips. */
export function ToggleChip({ id, pressed, onToggle, label, hint, ariaLabel, invalid }: ToggleChipProps) {
  return (
    <button
      id={id}
      type="button"
      aria-pressed={pressed}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={cn(
        'flex min-h-10 flex-col items-center justify-center rounded-control border px-3 py-1.5 text-sm font-medium transition-colors duration-150',
        pressed
          ? 'border-primary-200 bg-primary-50 text-primary-700'
          : cn('bg-surface text-ink-muted hover:border-line-strong hover:text-ink', invalid ? 'border-danger' : 'border-line'),
      )}
    >
      {label}
      {hint && <span className={cn('text-xs font-normal', pressed ? 'text-primary-700' : 'text-ink-muted')}>{hint}</span>}
    </button>
  )
}
