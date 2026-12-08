import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Field } from './Field'
import { fieldControlClasses, useFieldIds, type FieldOwnProps } from './fieldControl'

export interface InputProps extends ComponentProps<'input'>, FieldOwnProps {
  /** Lucide icon inside the field on the left (e.g. Search, Mail). */
  icon?: LucideIcon
  /** Small controls inside the field on the right (e.g. a clear button or a shortcut hint). */
  trailing?: ReactNode
}

/** Text input with optional label, leading icon, hint and error message. */
export function Input({ label, hint, error, icon: Icon, trailing, id, className, ...props }: InputProps) {
  const field = useFieldIds(id, { hint, error })

  return (
    <Field id={field.id} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
        )}
        <input
          {...field.controlProps}
          className={cn('h-10', fieldControlClasses(error), Icon && 'pl-9', trailing != null && 'pr-14')}
          {...props}
        />
        {trailing != null && (
          <div className="absolute inset-y-0 right-1.5 flex items-center gap-1">{trailing}</div>
        )}
      </div>
    </Field>
  )
}
