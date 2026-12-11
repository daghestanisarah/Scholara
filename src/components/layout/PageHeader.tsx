import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface PageHeaderProps {
  title: string
  description?: ReactNode
  /** Small muted line above the title, e.g. today's date. */
  eyebrow?: ReactNode
  /** "hero" uses the larger `text-display` title (welcome headings like the Overview greeting). */
  variant?: 'default' | 'hero'
  /** Right-aligned actions, e.g. a primary Button. Stacks under the title on mobile. */
  actions?: ReactNode
  /**
   * For pages whose content must fit the window (the AI Assistant chat): on phones and short
   * windows the description is visually hidden (still read by screen readers) and the gap below shrinks.
   */
  compact?: boolean
}

/** Standard heading block at the top of every page (the page's only h1). */
export function PageHeader({ title, description, eyebrow, variant = 'default', actions, compact = false }: PageHeaderProps) {
  return (
    <div
      className={cn(
        'mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8',
        compact && 'short:mb-4 lg:short:mb-4',
      )}
    >
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-sm font-medium text-ink-muted">{eyebrow}</p>}
        <h1 className={cn('text-ink', variant === 'hero' ? 'text-h1 sm:text-display' : 'text-h1')}>
          {title}
        </h1>
        {description && (
          <p className={cn('mt-1 max-w-2xl text-ink-muted', compact && 'max-sm:sr-only short:sr-only')}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
