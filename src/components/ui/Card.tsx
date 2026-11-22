import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type CardPadding = 'none' | 'sm' | 'md' | 'lg'

const paddingClasses: Record<CardPadding, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
}

export type CardTone = 'default' | 'brand'

const toneClasses: Record<CardTone, string> = {
  default: 'border-line bg-surface',
  brand: 'border-primary-100 bg-primary-50',
}

export interface CardProps extends ComponentProps<'div'> {
  /** Inner padding. Use "none" for lists/tables that run edge to edge. */
  padding?: CardPadding
  /** "brand" = light-navy card for the single most important card on a page. */
  tone?: CardTone
  /** Adds a hover lift. Use only when the whole card is clickable. */
  interactive?: boolean
}

/** White surface container: the main building block for grouping content. */
export function Card({
  padding = 'md',
  tone = 'default',
  interactive = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-card border shadow-card',
        toneClasses[tone],
        paddingClasses[padding],
        interactive && 'transition-shadow hover:shadow-raised',
        className,
      )}
      {...props}
    />
  )
}

export interface CardHeaderProps {
  title: ReactNode
  description?: ReactNode
  /** Right-aligned slot, e.g. a "View all" button. */
  action?: ReactNode
  className?: string
}

/** Standard title row for a Card. */
export function CardHeader({ title, description, action, className }: CardHeaderProps) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <h3 className="text-h3 text-ink">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
