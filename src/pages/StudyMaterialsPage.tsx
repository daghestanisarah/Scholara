import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CircleAlert, CircleCheck, FolderOpen, SearchX, Upload, X } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { Toast } from '@/components/ui/Toast'
import { AddMaterialModal } from '@/features/materials/AddMaterialModal'
import { AddToPlannerModal } from '@/features/materials/AddToPlannerModal'
import { EditMaterialModal } from '@/features/materials/EditMaterialModal'
import { MaterialDetailsModal } from '@/features/materials/MaterialDetailsModal'
import { MaterialList } from '@/features/materials/MaterialList'
import { countByCourse, hasActiveMaterialFilters, matchesSearchAndFormat, MATERIAL_FORMAT_FILTER_LABEL, NO_MATERIAL_FILTERS, plannerStatus, sessionsByMaterial, type MaterialFilters } from '@/features/materials/materialSelectors'
import { MaterialsSkeleton } from '@/features/materials/MaterialsSkeleton'
import { MaterialsToolbar } from '@/features/materials/MaterialsToolbar'
import { useMaterialsData } from '@/features/materials/useMaterialsData'
import { useSearchQueryParam } from '@/hooks/useSearchQueryParam'
import { useToast } from '@/hooks/useToast'
import { pluralize } from '@/lib/academics'
import { NAV } from '@/routes/navigation'
import { MATERIALS_COURSE_PARAM, MATERIALS_MATERIAL_PARAM, ROUTES } from '@/routes/paths'
import type { CourseMaterial, ID } from '@/types'
import { sortMaterials, type MaterialFormat } from '@/lib/materials'

/** One dialog at a time (they never stack). */
type Dialog =
  | { name: 'add' }
  | { name: 'details'; id: ID }
  | { name: 'edit'; id: ID }
  | { name: 'plan'; id: ID; returnToDetails: boolean }
  | { name: 'delete'; id: ID }

interface Notice {
  tone: 'success' | 'danger'
  message: string
  /** Show an "Open Study Planner" link. */
  plannerLink?: boolean
}

/** Study Materials: every course's files, links and personal notes, with upload, edit and "Add to Study Planner". */
export default function StudyMaterialsPage() {
  const { data, error, estimates, uploadFile, addLink, addNote, editMaterial, setStudyPlan, removeMaterial, estimate, setOverride } =
    useMaterialsData()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [format, setFormat] = useState<MaterialFormat | 'all'>('all')
  // Starts from `?course=…` (Course Details links to one course's materials). Kept in state so the
  // list updates at once; the URL is only kept in sync so the filtered view can be shared or reloaded.
  const courseParam = searchParams.get(MATERIALS_COURSE_PARAM)
  const [courseFilter, setCourseFilter] = useState<ID | 'all'>(courseParam ?? 'all')
  // A new link while already on this page (e.g. from the bell) moves the filter too
  const [syncedCourseParam, setSyncedCourseParam] = useState(courseParam)
  if (courseParam !== syncedCourseParam) {
    setSyncedCourseParam(courseParam)
    setCourseFilter(courseParam ?? 'all')
  }
  // Opened from the top-bar search's "See all" (`?q=`): search for it in all courses and types
  useSearchQueryParam((linkedQuery) => {
    setQuery(linkedQuery)
    setFormat('all')
    setCourseFilter('all')
  })
  const [openDialog, setOpenDialog] = useState<Dialog | null>(null)
  const { toast, showToast, dismissToast } = useToast()

  // `?material=<id>` (e.g. from a notification) shows that material's details until another dialog
  // opens; works together with `?course=`. Closing removes it (replace: Back doesn't reopen it).
  const linkedId = searchParams.get(MATERIALS_MATERIAL_PARAM)
  const linkedExists = Boolean(linkedId && data?.materials.some((material) => material.id === linkedId))
  const dialog: Dialog | null = openDialog ?? (linkedId && linkedExists ? { name: 'details', id: linkedId } : null)

  const clearLinkedMaterial = useCallback(() => {
    if (!searchParams.has(MATERIALS_MATERIAL_PARAM)) return
    const params = new URLSearchParams(searchParams)
    params.delete(MATERIALS_MATERIAL_PARAM)
    setSearchParams(params, { replace: true })
  }, [searchParams, setSearchParams])

  const setDialog = (next: Dialog | null) => {
    setOpenDialog(next)
    if (next === null) clearLinkedMaterial()
  }

  // A link to a material that no longer exists: say so and show the library as usual
  const linkIsUnknown = Boolean(data && linkedId && !linkedExists)
  useEffect(() => {
    if (!linkIsUnknown) return
    showToast({ tone: 'warning', message: 'That material is no longer available.', autoHide: true })
    clearLinkedMaterial()
  }, [linkIsUnknown, clearLinkedMaterial, showToast])
  /** Changes every time a form opens, so it starts from fresh values. */
  const [formKey, setFormKey] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)

  // An unknown course ID (e.g. an old link) shows all courses
  const courseId = data?.courses.some((course) => course.id === courseFilter) ? courseFilter : 'all'
  const filters: MaterialFilters = { query, courseId, format }

  const setFilters = (next: MaterialFilters) => {
    setQuery(next.query)
    setFormat(next.format)
    if (next.courseId === courseId) return
    setCourseFilter(next.courseId)
    const params = new URLSearchParams(searchParams)
    if (next.courseId === 'all') params.delete(MATERIALS_COURSE_PARAM)
    else params.set(MATERIALS_COURSE_PARAM, next.courseId)
    setSearchParams(params, { replace: true })
  }

  const courseLookup = useMemo(() => new Map(data?.courses.map((course) => [course.id, course])), [data])
  const linkedSessions = useMemo(() => sessionsByMaterial(data?.sessions ?? []), [data])

  const open = (next: Dialog) => {
    setFormKey((key) => key + 1)
    setDialog(next)
  }

  const header = (
    <PageHeader
      title={NAV.materials.label}
      description="Keep your course resources organized in one place."
      actions={
        <Button icon={Upload} onClick={() => open({ name: 'add' })} disabled={!data}>
          Upload material
        </Button>
      }
    />
  )

  if (error) {
    return (
      <>
        {header}
        <Card>
          <EmptyState icon={CircleAlert} title="Something went wrong" description={error} />
        </Card>
      </>
    )
  }

  if (!data) {
    return (
      <>
        {header}
        <MaterialsSkeleton />
      </>
    )
  }

  const matching = data.materials.filter((material) =>
    matchesSearchAndFormat(material, filters, courseLookup.get(material.courseId)),
  )
  const visible = sortMaterials(courseId === 'all' ? matching : matching.filter((material) => material.courseId === courseId))
  const selectedCourse = courseId === 'all' ? undefined : courseLookup.get(courseId)
  const filtered = hasActiveMaterialFilters(filters)
  const searchOrType = query.trim() !== '' || format !== 'all'

  const current = dialog && dialog.name !== 'add' ? data.materials.find((material) => material.id === dialog.id) : undefined
  const currentSessions = current ? (linkedSessions.get(current.id) ?? []) : []
  const statusOf = (material: CourseMaterial) => plannerStatus(material, linkedSessions.get(material.id))

  const handleAdded = (material: CourseMaterial) => {
    setDialog(null)
    // Show the new material: clear search and type, and switch course if another one is selected
    setFilters({ query: '', format: 'all', courseId: courseId === 'all' ? 'all' : material.courseId })
    const course = courseLookup.get(material.courseId)
    setNotice({
      tone: 'success',
      message:
        material.kind === 'file'
          ? `Uploaded “${material.title}” to ${course?.code ?? 'the course'}. The file is kept in this browser tab only: reloading the page removes it.`
          : `Added “${material.title}” to ${course?.code ?? 'the course'}.`,
    })
  }

  let emptyState = { title: 'No materials yet', description: 'Upload slides, add a useful link or write a note to get started.', icon: FolderOpen }
  if (data.materials.length > 0 && searchOrType) {
    emptyState = {
      title: 'Nothing matches your filters',
      description:
        format !== 'all' && !query.trim()
          ? `No ${MATERIAL_FORMAT_FILTER_LABEL[format].toLowerCase()}${selectedCourse ? ` for ${selectedCourse.code}` : ''} yet.`
          : 'Try another word, course or type.',
      icon: SearchX,
    }
  } else if (selectedCourse) {
    emptyState = {
      title: `No materials for ${selectedCourse.code} yet`,
      description: 'Upload a file, add a link or write a note for this course.',
      icon: FolderOpen,
    }
  }

  return (
    <>
      {header}

      <MaterialsToolbar
        courses={data.courses}
        courseCounts={countByCourse(matching)}
        totalCount={matching.length}
        filters={filters}
        onFiltersChange={setFilters}
      />

      {notice && (
        <div
          role={notice.tone === 'danger' ? 'alert' : 'status'}
          className={
            notice.tone === 'success'
              ? 'mb-3 flex items-start justify-between gap-3 rounded-control border border-success-soft bg-success-soft px-3 py-2 text-sm text-success'
              : 'mb-3 flex items-start justify-between gap-3 rounded-control border border-danger-soft bg-danger-soft px-3 py-2 text-sm text-danger'
          }
        >
          <span className="flex min-w-0 items-start gap-2">
            {notice.tone === 'success' ? (
              <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            ) : (
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            )}
            <span className="min-w-0">
              {notice.message}
              {notice.plannerLink && (
                <>
                  {' '}
                  <Link to={ROUTES.PLANNER} className="font-medium underline underline-offset-2">
                    Open Study Planner
                  </Link>
                </>
              )}
            </span>
          </span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setNotice(null)}
            className="shrink-0 rounded-md p-1 transition-colors hover:bg-surface"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      {/* Announced to screen readers whenever the result count changes */}
      <p aria-live="polite" className="mb-3 text-sm text-ink-muted">
        {filtered
          ? `Showing ${visible.length} of ${pluralize(data.materials.length, 'material')}`
          : `${pluralize(data.materials.length, 'material')} across ${pluralize(data.courses.length, 'course')}`}
      </p>

      <Card>
        {visible.length > 0 ? (
          <MaterialList
            materials={visible}
            courseLookup={courseLookup}
            statusOf={statusOf}
            estimates={estimates}
            onOpen={(material) => open({ name: 'details', id: material.id })}
            onAddToPlanner={(material) => open({ name: 'plan', id: material.id, returnToDetails: false })}
          />
        ) : (
          <>
            <EmptyState icon={emptyState.icon} title={emptyState.title} description={emptyState.description} />
            <div className="flex flex-wrap justify-center gap-2 pb-4">
              {searchOrType && (
                <Button variant="secondary" size="sm" onClick={() => setFilters({ ...NO_MATERIAL_FILTERS, courseId })}>
                  Clear search and type
                </Button>
              )}
              {!searchOrType && (
                <Button size="sm" icon={Upload} onClick={() => open({ name: 'add' })}>
                  Upload material
                </Button>
              )}
            </div>
          </>
        )}
      </Card>

      <AddMaterialModal
        key={`add-${formKey}`}
        open={dialog?.name === 'add'}
        onClose={() => setDialog(null)}
        courses={data.courses}
        defaultCourseId={courseId === 'all' ? '' : courseId}
        actions={{ uploadFile, addLink, addNote }}
        onAdded={handleAdded}
      />

      <MaterialDetailsModal
        material={dialog?.name === 'details' ? current : undefined}
        course={current ? courseLookup.get(current.courseId) : undefined}
        sessions={currentSessions}
        onClose={() => setDialog(null)}
        onEdit={() => current && open({ name: 'edit', id: current.id })}
        onDelete={() => current && setDialog({ name: 'delete', id: current.id })}
        onPlan={() => current && open({ name: 'plan', id: current.id, returnToDetails: true })}
        estimateState={current ? estimates[current.id] : undefined}
        onReEstimate={() => current && void estimate(current)}
        onSaveOverride={async (override) => {
          if (current) await setOverride(current.id, override)
        }}
      />

      <EditMaterialModal
        key={`edit-${formKey}`}
        material={dialog?.name === 'edit' ? current : undefined}
        onClose={() => current && setDialog({ name: 'details', id: current.id })}
        onSubmit={async (changes) => {
          if (!current) return
          await editMaterial(current.id, changes)
          setDialog({ name: 'details', id: current.id })
          setNotice({ tone: 'success', message: `Saved changes to “${changes.title ?? current.title}”.` })
        }}
      />

      <AddToPlannerModal
        key={`plan-${formKey}`}
        material={dialog?.name === 'plan' ? current : undefined}
        sessionCount={currentSessions.length}
        maxSessionMinutes={data.maxSessionMinutes}
        onClose={() =>
          setDialog(dialog?.name === 'plan' && dialog.returnToDetails ? { name: 'details', id: dialog.id } : null)
        }
        onSubmit={async (plan) => {
          if (!current) return
          const wasPlanned = current.studyPlan !== undefined
          await setStudyPlan(current.id, plan)
          setDialog(null)
          setNotice(
            plan === null
              ? { tone: 'success', message: `Removed “${current.title}” from To Schedule.` }
              : wasPlanned
                ? { tone: 'success', message: `Updated the planner details for “${current.title}”.`, plannerLink: true }
                : {
                    tone: 'success',
                    message: `Added “${current.title}” to To Schedule in your Study Planner.`,
                    plannerLink: true,
                  },
          )
        }}
      />

      <ConfirmModal
        open={dialog?.name === 'delete' && current !== undefined}
        title="Delete this material?"
        confirmLabel="Delete"
        confirmVariant="danger"
        onCancel={() => current && setDialog({ name: 'details', id: current.id })}
        onConfirm={async () => {
          if (!current) return
          try {
            await removeMaterial(current.id)
            setNotice({ tone: 'success', message: `Deleted “${current.title}”.` })
          } catch {
            setNotice({ tone: 'danger', message: 'The material could not be deleted. Please try again.' })
          }
          setDialog(null)
        }}
      >
        <p>
          “{current?.title}” will be removed from Study Materials
          {current?.kind === 'file' ? ', together with its uploaded file' : ''}
          {current?.studyPlan ? ' and from your To Schedule list' : ''}.
        </p>
        {currentSessions.length > 0 && (
          <p>
            {currentSessions.length === 1
              ? 'One study session in your planner stays on the calendar'
              : `${currentSessions.length} study sessions in your planner stay on the calendar`}
            , but won’t be linked to this material any more.
          </p>
        )}
        <p>This can’t be undone.</p>
      </ConfirmModal>

      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  )
}
