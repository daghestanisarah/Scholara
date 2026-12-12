import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import type { Course } from '@/types'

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
