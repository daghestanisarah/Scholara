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
import { ROUTES } from '@/routes/paths'
import type { CourseMaterial, MaterialType } from '@/types'
import { formatFileSize, MATERIAL_TYPE_LABEL } from './courseDetailSelectors'

const TYPE_ICON: Record<MaterialType, LucideIcon> = {
  slides: Presentation,
  notes: NotebookPen,
  reading: BookOpenText,
  lab_sheet: FlaskConical,
  past_exam: FileQuestionMark,
}

/**
 * Slides, notes and other resources for the course.
 * Rows are not links: the mock data has file names but no real files to open.
 */
export function MaterialsCard({ materials, className }: { materials: CourseMaterial[]; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader
        title="Course materials"
        description={materials.length > 0 ? 'Newest week first' : undefined}
        action={<TextLink to={ROUTES.MATERIALS}>All materials</TextLink>}
      />

      {materials.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No materials yet"
          description="Lecture slides, notes and other resources will appear here once they are added."
        />
      ) : (
        <ul className="-my-3 divide-y divide-line">
          {materials.map((material) => {
            const Icon = TYPE_ICON[material.type]
            return (
              <li key={material.id} className="flex gap-3 py-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control bg-canvas text-ink-muted">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{material.title}</p>
                  <p className="text-xs text-ink-muted">
                    {MATERIAL_TYPE_LABEL[material.type]} · Week {material.week}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    <span className="uppercase">{material.fileType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatFileSize(material.fileSizeKb)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{material.source === 'moodle' ? 'From Moodle' : 'Uploaded by you'}</span>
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
