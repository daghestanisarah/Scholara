import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  /** One line under the label. */
  description?: ReactNode
  disabled?: boolean
  /** Shown under the description while disabled, so the student knows why it can't change. */
  disabledReason?: string
  className?: string
}

/**
 * On/off setting: a button with role="switch" and aria-checked. The whole row (label included)
 * toggles it, which gives a large hit area. Navy track when on.
 */
export function Switch({ checked, onChange, label, description, disabled = false, disabledReason, className }: SwitchProps) {
  const switchId = useId()
  const descriptionId = useId()
  const hasDescription = Boolean(description) || Boolean(disabled && disabledReason)

  return (
    <div className={cn('flex items-start justify-between gap-4 py-3', className)}>
      <div className="min-w-0">
        <label
          htmlFor={switchId}
          className={cn('block text-sm font-medium', disabled ? 'cursor-not-allowed text-ink-muted' : 'cursor-pointer text-ink')}
        >
          {label}
        </label>
        {hasDescription && (
          <div id={descriptionId} className="mt-0.5 text-xs text-ink-muted">
            {description && <p>{description}</p>}
            {disabled && disabledReason && <p className={description ? 'mt-0.5' : undefined}>{disabledReason}</p>}
          </div>
        )}
      </div>
      <button
        type="button"
        id={switchId}
        role="switch"
        aria-checked={checked}
        aria-describedby={hasDescription ? descriptionId : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        // 44×32 hit area around the 40×24 track
        className={cn(
          'group -my-1 -mr-0.5 flex shrink-0 items-center rounded-full p-1',
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex h-6 w-10 items-center rounded-full border p-0.5 transition-colors duration-150',
            checked ? 'border-primary-fill bg-primary-fill' : 'border-line-strong bg-canvas group-hover:border-primary-200',
            disabled && 'opacity-60',
          )}
        >
          <span
            className={cn(
              'size-4.5 rounded-full shadow-card transition-transform duration-150',
              checked ? 'translate-x-4 bg-surface' : 'translate-x-0 bg-ink-muted',
            )}
          />
        </span>
      </button>
    </div>
  )
}
