import { BookOpen, X } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { TextLink } from '@/components/ui/TextLink'
import { MATERIAL_TYPE_LABEL } from '@/features/courseDetail/courseDetailSelectors'
import {
  MATERIAL_FORMAT_ICON,
  MATERIAL_FORMAT_LABEL,
  materialFormat,
  sortMaterials,
} from '@/features/materials/materialSelectors'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { materialsPath } from '@/routes/paths'
import type { Course, CourseMaterial } from '@/types'
import type { ResolvedContext } from './assistantOptions'

interface ContextPanelProps {
  courses: Course[]
  materials: CourseMaterial[]
  context: ResolvedContext
  onChange: (context: ResolvedContext) => void
  className?: string
}

/** Side panel card: pick the course and material the assistant should use, see and clear the selection. */
export function ContextPanel({ courses, materials, context, onChange, className }: ContextPanelProps) {
  const { course, material } = context
  const courseMaterials = course ? sortMaterials(materials.filter((item) => item.courseId === course.id)) : []
  const FormatIcon = material ? MATERIAL_FORMAT_ICON[materialFormat(material)] : BookOpen

  return (
    <Card id="assistant-context" className={cn('scroll-mt-20', className)}>
      <CardHeader
        title="Context"
        description="What the assistant should use for your questions."
        action={
          course && (
            <Button variant="ghost" size="sm" icon={X} onClick={() => onChange({})}>
              Clear
            </Button>
          )
        }
      />

      <div className="space-y-4">
        <Select
          label="Course"
          value={course?.id ?? ''}
          onChange={(event) => onChange({ course: courses.find((item) => item.id === event.target.value) })}
        >
          <option value="">No course (general question)</option>
          {courses.map((item) => (
            <option key={item.id} value={item.id}>
              {item.code} · {item.title}
            </option>
          ))}
        </Select>

        <Select
          label="Study material"
          value={material?.id ?? ''}
          disabled={!course || courseMaterials.length === 0}
          hint={
            !course
              ? 'Choose a course first.'
              : courseMaterials.length === 0
                ? `${course.code} has no materials yet. Add them in Study Materials.`
                : undefined
          }
          onChange={(event) =>
            onChange({ course, material: courseMaterials.find((item) => item.id === event.target.value) })
          }
        >
          <option value="">{course ? 'Whole course (no specific material)' : 'No material'}</option>
          {courseMaterials.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title} ({MATERIAL_FORMAT_LABEL[materialFormat(item)]})
            </option>
          ))}
        </Select>

        <div aria-live="polite" className="rounded-control border border-line bg-canvas p-3">
          <p className="mb-2 text-xs font-medium text-ink-muted">Currently selected</p>
          {course ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-control',
                    COURSE_ACCENT[course.color].tile,
                  )}
                >
                  <FormatIcon aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium break-words text-ink">{material ? material.title : 'Whole course'}</p>
                  <p className="text-xs text-ink-muted">
                    {course.code} · {course.title}
                  </p>
                  {material && (
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                      <Badge>{MATERIAL_FORMAT_LABEL[materialFormat(material)]}</Badge>
                      {MATERIAL_TYPE_LABEL[material.type]}
                      {material.week !== undefined && ` · Week ${material.week}`}
                    </p>
                  )}
                </div>
              </div>
              {material && (
                <p className="text-xs text-ink-muted">
                  {material.summary
                    ? 'Has a saved summary, which the demo responses quote.'
                    : 'No summary yet. A connected assistant would read the material itself.'}
                </p>
              )}
              <TextLink to={materialsPath(course.id)}>Open in Study Materials</TextLink>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">Nothing selected. Answers will be general, not about a course.</p>
          )}
        </div>
      </div>
    </Card>
  )
}
