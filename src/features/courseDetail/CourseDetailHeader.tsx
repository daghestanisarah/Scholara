import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/routes/paths'
import type { Course } from '@/types'

interface CourseDetailHeaderProps {
  course: Course
  /** Extra buttons before the back link (Edit course, Delete course; D-059). */
  actions?: ReactNode
}

/** Breadcrumb (My Courses › Course), course code + title, description, actions and a back link. */
export function CourseDetailHeader({ course, actions }: CourseDetailHeaderProps) {
  const accent = COURSE_ACCENT[course.color]

  return (
    <>
      {/* In-page breadcrumb. Named differently from the top bar's "Breadcrumb" landmark. */}
      <nav aria-label="Course breadcrumb" className="mb-4">
        <ol className="flex min-w-0 items-center gap-1.5 text-sm">
          <li className="shrink-0">
            <Link to={ROUTES.COURSES} className="rounded-control text-ink-muted transition-colors hover:text-primary-600">
              My Courses
            </Link>
          </li>
          <li aria-hidden="true" className="shrink-0 text-ink-muted">
            <ChevronRight className="size-4" />
          </li>
          <li aria-current="page" className="truncate font-medium text-ink">
            {course.title}
          </li>
        </ol>
      </nav>

      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {/* Same course accent as on the My Courses card */}
            <span aria-hidden="true" className={cn('size-2.5 rounded-full', accent.line)} />
            <span className="text-ink">{course.code}</span>
            {course.instructor && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-normal">{course.instructor}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-normal">{course.credits} credits</span>
          </span>
        }
        title={course.title}
        description={course.description}
        actions={
          <>
            {actions}
            <Link
              to={ROUTES.COURSES}
              className="inline-flex h-10 items-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-sm font-medium text-ink shadow-card transition-colors duration-150 hover:bg-canvas"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to My Courses
            </Link>
          </>
        }
      />
    </>
  )
}
