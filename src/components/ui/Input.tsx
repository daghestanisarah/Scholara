import { useId, type ComponentProps } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface InputProps extends ComponentProps<'input'> {
  label?: string
  /** Helper text under the field (hidden while an error is shown). */
  hint?: string
  /** Error message; turns the field red and sets aria-invalid. */
  error?: string
  /** Lucide icon inside the field on the left (e.g. Search, Mail). */
  icon?: LucideIcon
}

/** Text input with optional label, leading icon, hint and error message. */
export function Input({ label, hint, error, icon: Icon, id, className, ...props }: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const messageId = `${inputId}-message`
  const message = error ?? hint

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn(
            'h-10 w-full rounded-control border bg-surface px-3 text-sm text-ink transition-colors',
            'placeholder:text-ink-muted',
            'focus-visible:outline-none focus-visible:ring-3',
            'disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-muted',
            error
              ? 'border-danger focus-visible:ring-danger-soft'
              : 'border-line-strong hover:border-primary-200 focus-visible:border-primary-500 focus-visible:ring-primary-100',
            Icon && 'pl-9',
          )}
          {...props}
        />
      </div>
      {message && (
        <p id={messageId} className={cn('text-xs', error ? 'text-danger' : 'text-ink-muted')}>
          {message}
        </p>
      )}
    </div>
  )
}
