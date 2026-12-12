import { ASSESSMENT_CATEGORY_ICON, type AssessmentCategory } from '@/lib/assessments'
import { cn } from '@/lib/cn'

/** Neutral icon tile for an assessment category (same style as Course Details rows). */
export function CategoryIcon({ category, className }: { category: AssessmentCategory; className?: string }) {
  const Icon = ASSESSMENT_CATEGORY_ICON[category]
  return (
    <span
      className={cn('flex size-9 shrink-0 items-center justify-center rounded-control bg-canvas text-ink-muted', className)}
    >
      <Icon aria-hidden="true" className="size-4.5" />
    </span>
  )
}
