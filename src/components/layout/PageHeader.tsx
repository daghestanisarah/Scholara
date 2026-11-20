import type { ReactNode } from 'react'

export interface PageHeaderProps {
  title: string
  description?: string
  /** Right-aligned actions, e.g. a primary Button. Stacks under the title on mobile. */
  actions?: ReactNode
}

/** Standard heading block at the top of every page (the page's only h1). */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
      <div className="min-w-0">
        <h1 className="text-h1 text-ink">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
