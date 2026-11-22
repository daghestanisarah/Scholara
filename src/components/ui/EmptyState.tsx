import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: ReactNode
  className?: string
}

/** Friendly placeholder shown when a list or card has no data. */
export function EmptyState({ icon: Icon, title, description, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-4 py-8 text-center', className)}>
      <div className="mb-3 flex size-10 items-center justify-center rounded-control bg-canvas text-ink-muted">
        <Icon aria-hidden="true" className="size-5" />
      </div>
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm text-ink-muted">{description}</p>}
    </div>
  )
}
