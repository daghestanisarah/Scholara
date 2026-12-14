import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Download, ExternalLink, Info, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { COMPLEXITY_LABEL } from '@/lib/academics'
import { formatDate, formatShortDate, formatTime } from '@/lib/dates'
import { formatEstimate, plannedComplexity, plannedMinutes } from '@/lib/materialEstimate'
import { ROUTES } from '@/routes/paths'
import { getMaterialFile, type EstimateOverrideInput } from '@/services/courseMaterialService'
import type { Course, CourseMaterial, StudySession } from '@/types'
import { CourseLabel } from '@/components/course/CourseLabel'
import { MATERIAL_TYPE_LABEL } from '@/lib/labels'
import { linkHost, MATERIAL_FORMAT_ICON, MATERIAL_FORMAT_LABEL, materialFormat } from '@/lib/materials'
import { PlannerBadge } from './MaterialList'
import { isOwnMaterial, materialDetailText, plannerStatus } from './materialSelectors'
import { StudyEstimateSection } from './StudyEstimateSection'
import type { EstimateState } from './useMaterialsData'

const actionLinkClass =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 text-xs font-medium whitespace-nowrap text-ink transition-colors hover:bg-canvas'

interface MaterialDetailsModalProps {
  material: CourseMaterial | undefined
  course: Course | undefined
  /** Study sessions linked to this material. */
  sessions: StudySession[]
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onPlan: () => void
  /** The study estimate being made, or one that failed. */
  estimateState: EstimateState | undefined
  onReEstimate: () => void
  onSaveOverride: (override: EstimateOverrideInput | null) => Promise<void>
}

/** Everything about one material, with its actions (open, rename/edit, Study Planner, delete). */
export function MaterialDetailsModal({
  material,
  course,
  sessions,
  onClose,
  onEdit,
  onDelete,
  onPlan,
  estimateState,
  onReEstimate,
  onSaveOverride,
}: MaterialDetailsModalProps) {
  if (!material) return null

  const format = materialFormat(material)
  const Icon = MATERIAL_FORMAT_ICON[format]
  const own = isOwnMaterial(material)
  const status = plannerStatus(material, sessions)
  const detail = materialDetailText(material)
  const editLabel = material.kind === 'file' ? 'Rename' : 'Edit'

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={material.title}
      description={<CourseLabel course={course} />}
      footer={
        <>
          {own && (
            <Button variant="ghost" icon={Trash2} onClick={onDelete} className="text-danger hover:bg-danger-soft hover:text-danger sm:mr-auto">
              Delete
            </Button>
          )}
          {own && (
            <Button variant="secondary" icon={Pencil} onClick={onEdit}>
              {editLabel}
            </Button>
          )}
          <Button variant={own ? 'primary' : 'secondary'} onClick={onClose} data-autofocus>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* The content: file, link or note */}
        {material.kind === 'note' ? (
          <div className="max-h-80 overflow-y-auto rounded-control border border-line bg-canvas p-4 text-sm leading-6 whitespace-pre-wrap text-ink">
            {material.body}
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-control border border-line bg-canvas p-3 sm:flex-row sm:items-center">
            <span className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface text-ink-muted">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink">
                  {material.kind === 'file' ? material.fileName : linkHost(material.url)}
                </span>
                <span className="block truncate text-xs text-ink-muted">
                  {material.kind === 'file' ? `${MATERIAL_FORMAT_LABEL[format]} · ${detail}` : material.url}
                </span>
              </span>
            </span>
            {material.kind === 'link' ? (
              <a href={material.url} target="_blank" rel="noopener noreferrer" className={actionLinkClass}>
                <ExternalLink aria-hidden="true" className="size-3.5" />
                Open link
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <FileActions key={material.id} materialId={material.id} fileName={material.fileName} isPdf={format === 'pdf'} source={material.source} />
            )}
          </div>
        )}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          <Fact label="Type">{MATERIAL_FORMAT_LABEL[format]}</Fact>
          <Fact label="Category">{MATERIAL_TYPE_LABEL[material.type]}</Fact>
          <Fact label="Added">{formatDate(material.uploadedAt)}</Fact>
          {material.week !== undefined && <Fact label="Teaching week">Week {material.week}</Fact>}
          <Fact label="Source">{material.source === 'moodle' ? 'Moodle' : 'Added by you'}</Fact>
          {material.kind === 'file' && <Fact label="Size">{detail}</Fact>}
        </dl>

        {material.summary && (
          <section aria-labelledby="material-summary-heading" className="rounded-control border border-line p-4">
            <h3 id="material-summary-heading" className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Sparkles aria-hidden="true" className="size-4 text-primary-600" />
              Summary
            </h3>
            <p className="mt-1 text-sm text-ink">{material.summary.overview}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
              {material.summary.keyPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        )}

        <StudyEstimateSection
          key={material.id}
          material={material}
          state={estimateState}
          onReEstimate={onReEstimate}
          onSaveOverride={onSaveOverride}
        />

        {/* Study Planner */}
        <section aria-labelledby="material-planner-heading" className="rounded-control border border-line p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 id="material-planner-heading" className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                Study Planner
                <PlannerBadge status={status} />
              </h3>
              <p className="mt-1 text-sm text-ink-muted">
                {status.state === 'none'
                  ? 'Not in your plan yet. Add it to the To Schedule list, then drag it onto your calendar.'
                  : material.studyPlan
                    ? planText(material)
                    : 'Planned from the Study Planner.'}
              </p>
            </div>
            <Button
              variant={status.state === 'none' ? 'primary' : 'secondary'}
              size="sm"
              icon={status.state === 'none' ? CalendarPlus : undefined}
              onClick={onPlan}
              className="shrink-0"
            >
              {status.state === 'none' ? 'Add to Study Planner' : material.studyPlan ? 'Edit planner details' : 'Add estimate'}
            </Button>
          </div>
          {sessions.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              {sessions.map((session) => (
                <li key={session.id} className="flex flex-wrap justify-between gap-x-3 text-ink">
                  <span className="tabular-nums">
                    {formatShortDate(session.start)}, {formatTime(session.start)}–{formatTime(session.end)}
                  </span>
                  <span className="text-ink-muted capitalize">{session.status}</span>
                </li>
              ))}
            </ul>
          )}
          {status.state !== 'none' && (
            <Link
              to={ROUTES.PLANNER}
              className="mt-3 inline-block text-sm font-medium text-primary-600 hover:text-primary-700 hover:underline"
            >
              Open Study Planner
            </Link>
          )}
        </section>

        {!own && (
          <p className="flex gap-1.5 text-xs text-ink-muted">
            <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            Materials from Moodle are managed by your course, so they can’t be renamed or deleted here.
          </p>
        )}
      </div>
    </Modal>
  )
}

/** "Planned time ~2.5 h (the estimate) · High priority · Medium complexity" */
function planText(material: CourseMaterial): string {
  const plan = material.studyPlan
  const minutes = plannedMinutes(material)
  const complexity = plannedComplexity(material)
  const time =
    minutes === undefined
      ? 'No planned time yet'
      : `Planned time ${formatEstimate(minutes).short.slice(1)}${plan?.estimatedMinutes === undefined ? ' (the study estimate)' : ' (your own time)'}`
  return [
    time,
    plan?.priority && `${COMPLEXITY_LABEL[plan.priority]} priority`,
    complexity && `${COMPLEXITY_LABEL[complexity]} complexity`,
  ]
    .filter(Boolean)
    .join(' · ')
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="truncate font-medium text-ink">{children}</dd>
    </div>
  )
}

interface FileActionsProps {
  materialId: string
  fileName: string
  isPdf: boolean
  source: CourseMaterial['source']
}

/**
 * Open/download for a file uploaded in this browser tab (a temporary object URL),
 * or an honest note when there is no real file to open.
 */
function FileActions({ materialId, fileName, isPdf, source }: FileActionsProps) {
  const [fileUrl, setFileUrl] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    let url: string | null = null
    let active = true
    void getMaterialFile(materialId).then((file) => {
      if (!active) return
      url = file ? URL.createObjectURL(file) : null
      setFileUrl(url)
    })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [materialId])

  if (fileUrl === undefined) return null
  if (fileUrl === null) {
    return (
      <p className="text-xs text-ink-muted sm:max-w-56 sm:text-right">
        {source === 'moodle'
          ? 'Opens once Moodle is connected. This demo has no copy of the file.'
          : 'No copy of this file is stored in this browser, so it can’t be opened.'}
      </p>
    )
  }
  return (
    <span className="flex shrink-0 flex-col gap-1.5 sm:items-end">
      <span className="flex gap-2">
        {isPdf && (
          <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={actionLinkClass}>
            <ExternalLink aria-hidden="true" className="size-3.5" />
            Open
            <span className="sr-only">{fileName} (opens in a new tab)</span>
          </a>
        )}
        <a href={fileUrl} download={fileName} className={actionLinkClass}>
          <Download aria-hidden="true" className="size-3.5" />
          Download
          <span className="sr-only">{fileName}</span>
        </a>
      </span>
      <span className="text-xs text-ink-muted">Kept in this browser tab until you reload</span>
    </span>
  )
}
