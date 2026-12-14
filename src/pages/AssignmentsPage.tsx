import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CircleAlert, CircleCheck, ClipboardCheck, Plus, SearchX, X } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { Toast } from '@/components/ui/Toast'
import { AssignmentDetailsModal } from '@/features/assignments/AssignmentDetailsModal'
import { AssignmentFormModal } from '@/features/assignments/AssignmentFormModal'
import { AssignmentList } from '@/features/assignments/AssignmentList'
import { ASSESSMENT_TAB_LABEL, ASSESSMENT_TABS, hasActiveFilters, matchesFilters, matchesTab, NO_FILTERS, selectRelatedSessions, selectSummary, sortAssessments, type AssessmentFilters, type AssessmentTab } from '@/features/assignments/assignmentSelectors'
import { AssignmentsSkeleton } from '@/features/assignments/AssignmentsSkeleton'
import { AssignmentsToolbar } from '@/features/assignments/AssignmentsToolbar'
import { AssignmentSummary } from '@/features/assignments/AssignmentSummary'
import { useAssignmentsData, type AssessmentRef, type NewAssessmentInput } from '@/features/assignments/useAssignmentsData'
import { useNow } from '@/hooks/useNow'
import { useSearchQueryParam } from '@/hooks/useSearchQueryParam'
import { useCurrentStudent } from '@/hooks/useCurrentStudent'
import { useToast } from '@/hooks/useToast'
import { teachingWeekOne } from '@/lib/academicCalendar'
import { linkedSessionsText, pluralize } from '@/lib/academics'
import { NAV } from '@/routes/navigation'
import { ASSIGNMENTS_ITEM_PARAM, ASSIGNMENTS_TAB_PARAM } from '@/routes/paths'
import { toAssessmentItems } from '@/lib/assessments'

/** Assignments: every assignment, project and exam, with filters, details and an Add form. */
export default function AssignmentsPage() {
  const now = useNow()
  const { data, error, addItem, editItem, deleteItem, setTaskStatus, setCoverage } = useAssignmentsData()
  const student = useCurrentStudent()
  // `?tab=overdue` (the Overview's "+N more overdue") opens on that tab; read once when the page opens
  const [tab, setTab] = useState<AssessmentTab>(() => {
    const linkedTab = new URLSearchParams(window.location.search).get(ASSIGNMENTS_TAB_PARAM)
    return ASSESSMENT_TABS.find((option) => option === linkedTab) ?? 'all'
  })
  const [filters, setFilters] = useState<AssessmentFilters>(NO_FILTERS)
  // Opened from the top-bar search's "See all" (`?q=`): search for it on the All tab, no other filters
  useSearchQueryParam((linkedQuery) => {
    setTab('all')
    setFilters({ ...NO_FILTERS, query: linkedQuery })
  })
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  /** Changes every time the Add form opens, so it starts empty. */
  const [addFormKey, setAddFormKey] = useState(0)
  const [addedTitle, setAddedTitle] = useState<string | null>(null)
  /** Student-added item being edited / about to be deleted (D-030), by list key. */
  const [editKey, setEditKey] = useState<string | null>(null)
  const [deleteKey, setDeleteKey] = useState<string | null>(null)
  /** After a delete, focus moves to the results line (the deleted row is gone). */
  const resultsRef = useRef<HTMLParagraphElement>(null)
  const [focusResults, setFocusResults] = useState(0)
  useEffect(() => {
    // Runs after the confirm dialog has closed and handed focus back
    if (focusResults > 0) resultsRef.current?.focus()
  }, [focusResults])
  const { toast, showToast, dismissToast } = useToast()
  // `?item=<id>` (e.g. from a notification) opens that item's details, whatever the tab or filters
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedId = searchParams.get(ASSIGNMENTS_ITEM_PARAM)

  // One sorted list of every item; everything below is derived from it
  const items = useMemo(
    () => (data ? sortAssessments(toAssessmentItems(data.assignments, data.projects, data.exams, data.courses, now)) : []),
    [data, now],
  )

  const summary = selectSummary(items)
  const filtered = items.filter((item) => matchesFilters(item, filters))
  const visible = filtered.filter((item) => matchesTab(item, tab))
  const tabCounts = Object.fromEntries(
    ASSESSMENT_TABS.map((option) => [option, filtered.filter((item) => matchesTab(item, option)).length]),
  ) as Record<AssessmentTab, number>

  const linkedItem = linkedId ? items.find((item) => item.ref.id === linkedId) : undefined
  const selected = items.find((item) => item.key === selectedKey) ?? linkedItem
  const relatedSessions = selected && data ? selectRelatedSessions(data.sessions, selected.ref) : []

  const openAddForm = () => {
    setAddFormKey((key) => key + 1)
    setAddOpen(true)
  }

  const handleAdd = async (input: NewAssessmentInput) => {
    await addItem(input)
    setAddOpen(false)
    // Show the new item: reset the view so filters can't hide it
    setTab('all')
    setFilters(NO_FILTERS)
    setAddedTitle(input.title)
  }

  const clearFilters = () => setFilters(NO_FILTERS)

  const editing = editKey ? items.find((item) => item.key === editKey) : undefined
  const deleting = deleteKey ? items.find((item) => item.key === deleteKey) : undefined
  const deletingSessions = deleting && data ? selectRelatedSessions(data.sessions, deleting.ref) : []
  const refOf = (item: (typeof items)[number]) => item.ref as AssessmentRef

  /** Details → Edit form (dialogs don't stack). Cancel or Save comes back to the details. */
  const startEdit = () => {
    if (!selected) return
    const key = selected.key
    closeDetails()
    setAddFormKey((formKey) => formKey + 1)
    setEditKey(key)
  }

  const finishEdit = () => {
    setSelectedKey(editKey)
    setEditKey(null)
  }

  const handleEdit = async (input: NewAssessmentInput) => {
    if (!editing) return
    await editItem(refOf(editing), input)
    finishEdit()
    showToast({ tone: 'success', message: `Saved changes to “${input.title}”.` })
  }

  /** Details → Delete confirmation. Cancel comes back to the details. */
  const startDelete = () => {
    if (!selected) return
    const key = selected.key
    closeDetails()
    setDeleteKey(key)
  }

  const handleDelete = async () => {
    if (!deleting) return
    try {
      await deleteItem(refOf(deleting))
      showToast({ tone: 'success', message: `Deleted “${deleting.title}”.` })
      setFocusResults((count) => count + 1)
    } catch (cause) {
      showToast({
        tone: 'danger',
        message: cause instanceof Error && /Moodle|graded/.test(cause.message) ? cause.message : 'This item could not be deleted. Please try again.',
      })
    }
    setDeleteKey(null)
  }

  /** Removes `?item=` without adding a history entry, so Back doesn't reopen the details. */
  const clearLinkedItem = () => {
    if (!searchParams.has(ASSIGNMENTS_ITEM_PARAM)) return
    const params = new URLSearchParams(searchParams)
    params.delete(ASSIGNMENTS_ITEM_PARAM)
    setSearchParams(params, { replace: true })
  }

  const closeDetails = () => {
    setSelectedKey(null)
    clearLinkedItem()
  }

  // A link to an item that no longer exists: say so and load the page normally
  const linkIsUnknown = Boolean(data && linkedId && !linkedItem)
  useEffect(() => {
    if (!linkIsUnknown) return
    showToast({ tone: 'warning', message: 'That item is no longer available.', autoHide: true })
    const params = new URLSearchParams(searchParams)
    params.delete(ASSIGNMENTS_ITEM_PARAM)
    setSearchParams(params, { replace: true })
  }, [linkIsUnknown, searchParams, setSearchParams, showToast])

  const header = (
    <PageHeader
      title={NAV.assignments.label}
      description="Keep track of your coursework, deadlines, and submissions."
      actions={
        <Button icon={Plus} onClick={openAddForm} disabled={!data}>
          Add assignment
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
        <AssignmentsSkeleton />
      </>
    )
  }

  const isFiltered = hasActiveFilters(filters) || tab !== 'all'

  return (
    <>
      {header}

      <AssignmentSummary summary={summary} />

      <AssignmentsToolbar
        tab={tab}
        onTabChange={setTab}
        tabCounts={tabCounts}
        filters={filters}
        onFiltersChange={setFilters}
        onClearFilters={clearFilters}
        courses={data.courses}
      />

      {addedTitle && (
        <div
          role="status"
          className="mb-3 flex items-center justify-between gap-3 rounded-control border border-success-soft bg-success-soft px-3 py-2 text-sm text-success"
        >
          <span className="flex min-w-0 items-center gap-2">
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0">
              Added “<span className="font-medium">{addedTitle}</span>” to your list.
            </span>
          </span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setAddedTitle(null)}
            className="shrink-0 rounded-md p-1 transition-colors hover:bg-surface"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      {/* Announced to screen readers whenever the result count changes */}
      <p ref={resultsRef} tabIndex={-1} aria-live="polite" className="mb-3 text-sm text-ink-muted focus-visible:outline-none">
        {isFiltered
          ? `Showing ${visible.length} of ${pluralize(items.length, 'item')}`
          : `${pluralize(items.length, 'item')} this semester`}
      </p>

      <Card>
        {visible.length > 0 ? (
          <AssignmentList items={visible} onSelect={(item) => setSelectedKey(item.key)} />
        ) : (
          <>
            <EmptyState
              icon={items.length === 0 ? ClipboardCheck : SearchX}
              title={
                items.length === 0
                  ? 'No assignments yet'
                  : hasActiveFilters(filters)
                    ? 'Nothing matches your filters'
                    : `No ${ASSESSMENT_TAB_LABEL[tab].toLowerCase()} items`
              }
              description={
                items.length === 0
                  ? 'Add your first assignment to start tracking it.'
                  : hasActiveFilters(filters)
                    ? 'Try another title, course or type.'
                    : tab === 'overdue'
                      ? 'You’re all caught up.'
                      : 'Items will show up here as their status changes.'
              }
            />
            {hasActiveFilters(filters) && (
              <div className="flex justify-center pb-4">
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      <AssignmentFormModal
        key={addFormKey}
        open={addOpen || Boolean(editing)}
        onClose={() => (editing ? finishEdit() : setAddOpen(false))}
        courses={data.courses}
        now={now}
        item={editing}
        onSubmit={editing ? handleEdit : handleAdd}
      />

      <AssignmentDetailsModal
        item={selected}
        sessions={relatedSessions}
        now={now}
        onClose={closeDetails}
        onStatusChange={setTaskStatus}
        onEdit={startEdit}
        onDelete={startDelete}
        weekOne={teachingWeekOne(data.events, student ? { currentWeek: student.currentWeek, now } : undefined)}
        onCoverageChange={setCoverage}
      />

      <ConfirmModal
        open={Boolean(deleting)}
        title={`Delete this ${deleting?.source.kind ?? 'item'}?`}
        confirmLabel="Delete"
        confirmVariant="danger"
        onCancel={() => {
          setSelectedKey(deleteKey)
          setDeleteKey(null)
        }}
        onConfirm={handleDelete}
      >
        <p>“{deleting?.title}” will be removed from your list. This can’t be undone.</p>
        {deletingSessions.length > 0 && <p>{linkedSessionsText(deletingSessions.length)}</p>}
      </ConfirmModal>

      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  )
}
