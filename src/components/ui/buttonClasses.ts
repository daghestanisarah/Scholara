import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary-fill text-white hover:bg-primary-fill-hover active:bg-primary-fill-active',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-canvas active:bg-primary-50',
  ghost: 'text-ink hover:bg-primary-50 hover:text-primary-700 active:bg-primary-100',
  danger: 'bg-danger-fill text-white hover:bg-danger-fill-hover active:bg-danger-fill-active',
  /** A button that starts a delete (it opens a confirmation or deletes): red text, no fill (D-032). */
  'danger-ghost': 'text-danger hover:bg-danger-soft active:bg-danger-soft',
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

/**
 * The button look as a class string, for a `Link` that should look like a button
 * (e.g. the Overview focus card's "Open").
 */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  iconOnly = false,
  fullWidth = false,
}: { variant?: ButtonVariant; size?: ButtonSize; iconOnly?: boolean; fullWidth?: boolean } = {}): string {
  return cn(
    'inline-flex items-center justify-center rounded-control font-medium whitespace-nowrap transition-colors',
    'disabled:pointer-events-none disabled:opacity-50',
    variantClasses[variant],
    iconOnly ? iconOnlySizeClasses[size] : sizeClasses[size],
    fullWidth && 'w-full',
  )
}
