import { ClipboardList, FolderKanban, GraduationCap, ListChecks, type LucideIcon } from 'lucide-react'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import type { Course } from '@/types'
import type { AssessmentCategory } from './assignmentSelectors'

const CATEGORY_ICON: Record<AssessmentCategory, LucideIcon> = {
  assignment: ClipboardList,
  project: FolderKanban,
  quiz: ListChecks,
  exam: GraduationCap,
}

/** Neutral icon tile for an assessment category (same style as Course Details rows). */
export function CategoryIcon({ category, className }: { category: AssessmentCategory; className?: string }) {
  const Icon = CATEGORY_ICON[category]
  return (
    <span
      className={cn('flex size-9 shrink-0 items-center justify-center rounded-control bg-canvas text-ink-muted', className)}
    >
      <Icon aria-hidden="true" className="size-4.5" />
    </span>
  )
}

/** Course accent dot + "CS301 · Data Structures and Algorithms". The dot is decorative. */
export function CourseLabel({ course, className }: { course: Course | undefined; className?: string }) {
  if (!course) return <span className={cn('text-ink-muted', className)}>Unknown course</span>
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5', className)}>
      <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', COURSE_ACCENT[course.color].line)} />
      <span className="truncate">
        {course.code} · {course.title}
      </span>
    </span>
  )
}
