import type { ComponentProps } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Field } from './Field'
import { fieldControlClasses, useFieldIds, type FieldOwnProps } from './fieldControl'

export type SelectProps = ComponentProps<'select'> & FieldOwnProps

/**
 * Native select styled like `Input` (40px, same border and focus ring).
 * Pass `<option>` / `<optgroup>` elements as children.
 */
export function Select({ label, hint, error, id, className, children, ...props }: SelectProps) {
  const field = useFieldIds(id, { hint, error })

  return (
    <Field id={field.id} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        <select
          {...field.controlProps}
          className={cn('h-10 cursor-pointer appearance-none pr-9', fieldControlClasses(error))}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted"
        />
      </div>
    </Field>
  )
}
