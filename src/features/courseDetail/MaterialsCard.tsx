import { StudyEstimateMeta } from '@/components/material/StudyEstimateMeta'
import { courseWorkload, workloadText } from '@/lib/materialEstimate'
import {
  BookOpenText,
  FileQuestionMark,
  FlaskConical,
  FolderOpen,
  NotebookPen,
  Presentation,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { materialsPath } from '@/routes/paths'
import type { CourseMaterial, ID, MaterialType } from '@/types'
import { formatFileSize } from '@/lib/materials'
import { MATERIAL_TYPE_LABEL } from '@/lib/labels'

const TYPE_ICON: Record<MaterialType, LucideIcon> = {
  slides: Presentation,
  notes: NotebookPen,
  reading: BookOpenText,
  lab_sheet: FlaskConical,
  past_exam: FileQuestionMark,
}

/**
 * Slides, notes and other resources for the course.
 * Rows are not links: files, links and notes are opened from Study Materials ("All materials"
 * opens it filtered to this course).
 */
interface MaterialsCardProps {
  courseId: ID
  materials: CourseMaterial[]
  className?: string
}

export function MaterialsCard({ courseId, materials, className }: MaterialsCardProps) {
  return (
    <Card className={className}>
      <CardHeader
        title="Course materials"
        description={materials.length > 0 ? workloadDescription(materials) : undefined}
        action={<TextLink to={materialsPath(courseId)}>All materials</TextLink>}
      />

      {materials.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No materials yet"
          description="Lecture slides, notes and other resources will appear here once they are added."
        />
      ) : (
        // A container: the meta line drops the file size when the card is narrow
        <ul className="@container -my-3 divide-y divide-line">
          {materials.map((material) => {
            const Icon = TYPE_ICON[material.type]
            return (
              <li key={material.id} className="flex gap-3 py-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control bg-canvas text-ink-muted">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{material.title}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                    <span>
                      {MATERIAL_TYPE_LABEL[material.type]}
                      {material.week !== undefined && ` · Week ${material.week}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <StudyEstimateMeta material={material} />
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    {material.kind === 'file' ? (
                      <>
                        <span className="uppercase">{material.fileType}</span>
                        {/* The size only where the card is wide enough (not at 1024–1279px or on phones) */}
                        <span className="hidden items-center gap-x-2 @sm:inline-flex">
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatFileSize(material.fileSizeKb)}</span>
                        </span>
                      </>
                    ) : (
                      <span>{material.kind === 'link' ? 'Link' : 'Personal note'}</span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{material.source === 'moodle' ? 'From Moodle' : 'Added by you'}</span>
                    {material.summary && (
                      <Badge tone="primary">
                        <Sparkles aria-hidden="true" className="size-3" />
                        Summary ready
                      </Badge>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/** "About 14 h of material · 3 high-complexity · Newest week first" (D-041). */
function workloadDescription(materials: CourseMaterial[]): string {
  const workload = courseWorkload(materials)
  const total = workloadText(workload)
  const missing = workload.unestimated > 0 ? ` (${workload.unestimated} not estimated yet)` : ''
  return total ? `${total}${missing} · Newest week first` : 'Newest week first'
}
