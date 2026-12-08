import type { ComponentProps } from 'react'
import { LoaderCircle, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary-fill text-white hover:bg-primary-fill-hover active:bg-primary-fill-active',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-canvas active:bg-primary-50',
  ghost: 'text-ink hover:bg-primary-50 hover:text-primary-700 active:bg-primary-100',
  danger: 'bg-danger-fill text-white hover:bg-danger-fill-hover active:bg-danger-fill-active',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-11 gap-2 px-5 text-sm',
}

const iconOnlySizeClasses: Record<ButtonSize, string> = {
  sm: 'size-8',
  md: 'size-10',
  lg: 'size-11',
}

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
      className={cn(
        'inline-flex items-center justify-center rounded-control font-medium whitespace-nowrap transition-colors',
        'disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        iconOnly ? iconOnlySizeClasses[size] : sizeClasses[size],
        fullWidth && 'w-full',
        className,
      )}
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
