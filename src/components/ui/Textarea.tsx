import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { Field } from './Field'
import { fieldControlClasses, useFieldIds, type FieldOwnProps } from './fieldControl'

export type TextareaProps = ComponentProps<'textarea'> & FieldOwnProps

/** Multi-line text field styled like `Input`. Default 4 rows, vertical resize only. */
export function Textarea({ label, hint, error, id, className, rows = 4, ...props }: TextareaProps) {
  const field = useFieldIds(id, { hint, error })

  return (
    <Field id={field.id} label={label} hint={hint} error={error} className={className}>
      <textarea {...field.controlProps} rows={rows} className={cn('resize-y py-2', fieldControlClasses(error))} {...props} />
    </Field>
  )
}
