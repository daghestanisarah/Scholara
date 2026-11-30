import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { FieldOwnProps } from './fieldControl'

interface FieldProps extends FieldOwnProps {
  id: string
  className?: string
  children: ReactNode
}

/** Label above, control in the middle, hint or error below. */
export function Field({ id, label, hint, error, className, children }: FieldProps) {
  const message = error ?? hint
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
      )}
      {children}
      {message && (
        <p id={`${id}-message`} className={cn('text-xs', error ? 'text-danger' : 'text-ink-muted')}>
          {message}
        </p>
      )}
    </div>
  )
}
