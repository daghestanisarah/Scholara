import { CalendarCheck2, CalendarPlus, ListTodo } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CourseLabel } from '@/features/assignments/AssessmentBits'
import { MATERIAL_TYPE_LABEL } from '@/features/courseDetail/courseDetailSelectors'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/dates'
import type { Course, CourseMaterial, ID } from '@/types'
import {
  MATERIAL_FORMAT_ICON,
  MATERIAL_FORMAT_LABEL,
  materialDetailText,
  materialFormat,
  type PlannerStatus,
} from './materialSelectors'

interface MaterialListProps {
  materials: CourseMaterial[]
  courseLookup: Map<ID, Course>
  statusOf: (material: CourseMaterial) => PlannerStatus
  onOpen: (material: CourseMaterial) => void
  onAddToPlanner: (material: CourseMaterial) => void
}

/**
 * The filtered library. Each row opens the material's details (rename, delete, open file, …);
 * the calendar button adds it to the Study Planner directly.
 */
export function MaterialList({ materials, courseLookup, statusOf, onOpen, onAddToPlanner }: MaterialListProps) {
  return (
    <ul className="-my-3 divide-y divide-line">
      {materials.map((material) => {
        const course = courseLookup.get(material.courseId)
        const format = materialFormat(material)
        const Icon = MATERIAL_FORMAT_ICON[format]
        const detail = materialDetailText(material)
        const status = statusOf(material)
        return (
          <li key={material.id} className="py-1">
            <div className="-mx-3 flex items-start gap-2 rounded-control px-3 py-2.5 transition-colors duration-150 hover:bg-canvas sm:gap-3">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => onOpen(material)}
                className="group flex min-w-0 flex-1 gap-3 text-left sm:gap-4"
              >
                <span
                  className={cn(
                    'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-control',
                    course ? COURSE_ACCENT[course.color].tile : 'bg-canvas text-ink-muted',
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink transition-colors duration-150 group-hover:text-primary-700">
                    {material.title}
                  </span>
                  <CourseLabel course={course} className="mt-0.5 text-xs text-ink-muted" />
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    <Badge>{MATERIAL_FORMAT_LABEL[format]}</Badge>
                    <span>{MATERIAL_TYPE_LABEL[material.type]}</span>
                    {detail && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="max-w-48 truncate tabular-nums">{detail}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Added {formatDate(material.uploadedAt)}</span>
                    {material.source === 'moodle' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>From Moodle</span>
                      </>
                    )}
                    <PlannerBadge status={status} />
                  </span>
                </span>
              </button>

              {status.state === 'none' && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={CalendarPlus}
                  aria-label={`Add ${material.title} to Study Planner`}
                  title="Add to Study Planner"
                  aria-haspopup="dialog"
                  onClick={() => onAddToPlanner(material)}
                  className="shrink-0"
                />
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function PlannerBadge({ status }: { status: PlannerStatus }) {
  if (status.state === 'none') return null
  if (status.state === 'to_schedule') {
    return (
      <Badge tone="primary">
        <ListTodo aria-hidden="true" className="size-3" />
        In To Schedule
      </Badge>
    )
  }
  return (
    // Scheduled is a state, not a success: neutral (D-032)
    <Badge>
      <CalendarCheck2 aria-hidden="true" className="size-3" />
      {status.sessionCount === 1 ? 'Scheduled' : `Scheduled ×${status.sessionCount}`}
    </Badge>
  )
}
