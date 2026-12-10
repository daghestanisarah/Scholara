import type { ComponentProps } from 'react'
import { LoaderCircle, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { buttonClasses, type ButtonSize, type ButtonVariant } from './buttonClasses'

export type { ButtonSize, ButtonVariant } from './buttonClasses'

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Lucide icon shown before (or after) the label. Icon-only buttons MUST have `aria-label`. */
  icon?: LucideIcon
  iconPosition?: 'start' | 'end'
  /** Shows a spinner and disables the button. */
  loading?: boolean
  fullWidth?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'start',
  loading = false,
  fullWidth = false,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  const iconOnly = !children && Boolean(Icon)
  const iconClasses = size === 'sm' ? 'size-3.5 shrink-0' : 'size-4 shrink-0'
  const LeadingIcon = loading ? LoaderCircle : iconPosition === 'start' ? Icon : undefined
  const TrailingIcon = !loading && iconPosition === 'end' ? Icon : undefined

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses({ variant, size, iconOnly, fullWidth }), className)}
      {...props}
    >
      {LeadingIcon && (
        <LeadingIcon className={cn(iconClasses, loading && 'animate-spin')} aria-hidden="true" />
      )}
      {children}
      {TrailingIcon && <TrailingIcon className={iconClasses} aria-hidden="true" />}
    </button>
  )
}
