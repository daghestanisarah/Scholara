/** Shared styling and accessibility wiring for form controls (Input, Select, Textarea). */
import { useId } from 'react'
import { cn } from '@/lib/cn'

/** Border, focus ring and disabled look shared by Input, Select and Textarea. */
export function fieldControlClasses(error?: string): string {
  return cn(
    'w-full rounded-control border bg-surface px-3 text-sm text-ink transition-colors',
    'placeholder:text-ink-muted',
    'focus-visible:outline-none focus-visible:ring-3',
    'disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-muted',
    error
      ? 'border-danger focus-visible:ring-danger-soft'
      : 'border-line-strong hover:border-primary-200 focus-visible:border-primary-500 focus-visible:ring-primary-100',
  )
}

/** Props every form control (Input, Select, Textarea) accepts on top of its native props. */
export interface FieldOwnProps {
  label?: string
  /** Helper text under the field (hidden while an error is shown). */
  hint?: string
  /** Error message; turns the field red and sets aria-invalid. */
  error?: string
}

interface FieldIds {
  id: string
  /** Spread onto the control: wires aria-invalid and aria-describedby. */
  controlProps: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }
}

/** IDs for a control and its message, using the caller's `id` if given. */
export function useFieldIds(id: string | undefined, { hint, error }: FieldOwnProps): FieldIds {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const hasMessage = Boolean(error ?? hint)
  return {
    id: controlId,
    controlProps: {
      id: controlId,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': hasMessage ? `${controlId}-message` : undefined,
    },
  }
}
