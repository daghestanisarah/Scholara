import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Info, LoaderCircle, Plus, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { emptyFormValues, eventFromForm, toFormValues } from '@/features/calendar/calendarForm'
import { ImportChooser, type ImportSource } from '@/features/calendar/ImportChooser'
import { ReviewList } from '@/features/calendar/ReviewList'
import { ADDED_GROUP, needsCheck, rowHasErrors, type ReviewRow } from '@/features/calendar/reviewRows'
import { refreshCurrentStudent, useCurrentStudent } from '@/hooks/useCurrentStudent'
import { queueToast } from '@/hooks/useToast'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { groupByMonth, teachingWeekOne } from '@/lib/academicCalendar'
import { pluralize } from '@/lib/academics'
import { FileRefusedError } from '@/lib/materialFiles'
import { getAcademicCalendar, saveAcademicCalendar, type NewAcademicEvent } from '@/services/academicCalendarService'
import { extractAcademicCalendar } from '@/services/aiService'
import { getCourses } from '@/services/courseService'
import { getCurrentStudent } from '@/services/studentService'
import { ROUTES } from '@/routes/paths'
import type { Course } from '@/types'

type Step =
  | { name: 'choose'; error: string | null }
  | { name: 'reading'; source: ImportSource }
  | { name: 'review'; source: ImportSource; demo: boolean; warnings: string[]; weekOne: Date }

/**
 * Import the semester calendar (D-037, D-038): 1. choose a file or paste text → 2. Scholara reads
 * it → 3. the student checks every date, then saves. Nothing is saved before step 3. Leaving with a
 * choice or unsaved dates asks first. Cancel returns to the page the student came from.
 */
export default function CalendarImportPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = (location.state as { from?: string } | null)?.from ?? ROUTES.CALENDAR
  const student = useCurrentStudent()
  const [courses, setCourses] = useState<Course[]>([])
  const [existingCount, setExistingCount] = useState(0)
  const [step, setStep] = useState<Step>({ name: 'choose', error: null })
  const [source, setSource] = useState<ImportSource | null>(null)
  const [rows, setRows] = useState<ReviewRow[]>([])
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const reviewRef = useRef<HTMLDivElement>(null)
  const nextKey = useRef(0)
  const [focusRequest, setFocusRequest] = useState(0)
  const [now] = useState(() => new Date())

  useEffect(() => {
    let active = true
    Promise.all([getCourses(), getAcademicCalendar()])
      .then(([loadedCourses, calendar]) => {
        if (!active) return
        setCourses(loadedCourses)
        setExistingCount(calendar?.events.length ?? 0)
      })
      .catch(() => {}) // Courses only fill the optional course field; the import works without them
    return () => {
      active = false
      abortRef.current?.abort()
    }
  }, [])

  // Ask before leaving with a chosen file, pasted text or dates still to save
  const unsaved = !done && (step.name !== 'choose' || source !== null)
  const blocker = useUnsavedChanges(unsaved)

  useEffect(() => {
    if (focusRequest === 0) return
    const target = reviewRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? reviewRef.current?.querySelector<HTMLElement>('h2')
    target?.focus()
  }, [focusRequest])

  // Move focus to the new step's heading, so screen readers hear where they are
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (step.name !== 'choose' || step.error) stepHeadingRef.current?.focus()
  }, [step])

  const read = async (chosen: ImportSource) => {
    const controller = new AbortController()
    abortRef.current = controller
    setStep({ name: 'reading', source: chosen })
    // The demo calendar is built around the student's current week: wait for the student if they
    // haven't loaded yet (a fast click used week 1 and put classes start in the current week)
    const current = student ?? (await getCurrentStudent().catch(() => null))
    const fallback = { currentWeek: current?.currentWeek ?? 1, now }
    try {
      const result = await extractAcademicCalendar(chosen, {
        signal: controller.signal,
        referenceDate: now,
        teachingWeekStart: teachingWeekOne([], fallback),
      })
      if (result.events.length === 0) {
        setStep({ name: 'choose', error: result.warnings[0] ?? 'No dates were found. Try another file or paste the text.' })
        return
      }
      const weekOne = teachingWeekOne(result.events, fallback)!
      const found: ReviewRow[] = []
      for (const group of groupByMonth(result.events)) {
        for (const event of group.events) {
          const row = {
            key: String(nextKey.current++),
            keep: true,
            values: toFormValues(event, weekOne),
            confidence: event.confidence,
            originalText: event.originalText,
            warning: event.warning,
            group: group.label,
          }
          // Dates to double-check start open, with their note visible
          found.push({ ...row, expanded: needsCheck(row) })
        }
      }
      setRows(found)
      setShowErrors(false)
      setSaveError(null)
      setStep({ name: 'review', source: chosen, demo: result.demo, warnings: result.warnings, weekOne })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setStep({ name: 'choose', error: null })
        return
      }
      setStep({ name: 'choose', error: error instanceof Error ? error.message : 'Your calendar couldn’t be read. Please try again.' })
    } finally {
      if (abortRef.current === controller) abortRef.current = null
    }
  }

  const cancelReading = () => abortRef.current?.abort()

  const leave = () => navigate(returnTo)

  const save = async () => {
    if (step.name !== 'review') return
    setShowErrors(true)
    setSaveError(null)
    const kept = rows.filter((row) => row.keep)
    if (kept.length === 0) {
      setSaveError('Keep at least one date to save a calendar.')
      return
    }
    if (kept.some(rowHasErrors)) {
      // Open the rows that need a fix, then focus the first invalid field
      setRows((current) => current.map((row) => (row.keep && rowHasErrors(row) ? { ...row, expanded: true } : row)))
      setFocusRequest((count) => count + 1)
      return
    }
    const events: NewAcademicEvent[] = kept.map((row) => ({
      ...eventFromForm(row.values, step.weekOne),
      ...(row.confidence !== undefined
        ? { source: 'calendar_upload' as const, confidence: row.confidence, ...(row.originalText ? { originalText: row.originalText } : {}) }
        : { source: 'student' as const }),
    }))
    setSaving(true)
    try {
      await saveAcademicCalendar(step.source.kind === 'file' ? { events, fileName: step.source.file.name, file: step.source.file } : { events })
      refreshCurrentStudent()
      setDone(true)
      queueToast({ tone: 'success', message: `Saved ${pluralize(events.length, 'date')} to your semester calendar.` })
    } catch (error) {
      // A refused file says why (e.g. the storage is full, D-071)
      setSaveError(error instanceof FileRefusedError ? `${error.message} Nothing was saved.` : 'Your calendar could not be saved. Please try again.')
      setSaving(false)
    }
  }

  // Navigate once the blocker is off (`done` re-renders first)
  useEffect(() => {
    if (done) navigate(ROUTES.CALENDAR)
  }, [done, navigate])

  const header = (
    <PageHeader
      title="Import your semester calendar"
      description="Upload your university’s academic calendar or paste its text. Scholara finds the important dates and you check them before saving."
    />
  )

  let content
  if (step.name === 'choose') {
    content = (
      <Card className="mx-auto max-w-2xl">
        <h2 ref={stepHeadingRef} tabIndex={-1} className="mb-4 text-h3 text-ink focus:outline-none">
          Step 1 of 2 · Your calendar
        </h2>
        <ImportChooser initial={source} error={step.error} onChange={setSource} onSubmit={read} />
        <p className="mt-5 border-t border-line pt-4 text-sm text-ink-muted">
          No calendar file?{' '}
          <Link to={ROUTES.CALENDAR_DATES} state={{ from: returnTo }} className="font-medium text-primary-600 hover:text-primary-700 hover:underline">
            Enter the dates yourself
          </Link>
        </p>
      </Card>
    )
  } else if (step.name === 'reading') {
    content = (
      <Card className="mx-auto flex max-w-2xl flex-col items-center gap-3 py-12 text-center">
        <LoaderCircle aria-hidden="true" className="size-8 animate-spin text-primary-600" />
        <h2 ref={stepHeadingRef} tabIndex={-1} className="text-h3 text-ink focus:outline-none" role="status">
          Reading your calendar…
        </h2>
        <p className="text-sm text-ink-muted">This takes a few seconds.</p>
        <Button variant="secondary" onClick={cancelReading} className="mt-2">
          Cancel
        </Button>
      </Card>
    )
  } else {
    const kept = rows.filter((row) => row.keep)
    const toCheck = rows.filter((row) => row.confidence !== undefined && needsCheck(row)).length
    const found = rows.filter((row) => row.confidence !== undefined).length
    const allExpanded = rows.length > 0 && rows.every((row) => row.expanded)
    content = (
      <div ref={reviewRef} className="mx-auto max-w-3xl space-y-4">
        <div className="space-y-3">
          <h2 ref={stepHeadingRef} tabIndex={-1} className="text-h3 text-ink focus:outline-none">
            Step 2 of 2 · Check the dates
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-ink">
              We found {pluralize(found, 'date')}.{' '}
              {toCheck > 0 ? `${toCheck} ${toCheck === 1 ? 'needs' : 'need'} a quick check.` : 'Check that they look right, then save.'}
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRows((current) => current.map((row) => ({ ...row, expanded: !allExpanded })))}
              disabled={saving || rows.length === 0}
              className="-mr-3"
            >
              {allExpanded ? 'Collapse all' : 'Expand all'}
            </Button>
          </div>
          {step.demo && (
            <p className="flex gap-2 rounded-control border border-primary-100 bg-primary-50 px-3 py-2 text-sm text-ink">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-600" />
              Demo: these dates come from a sample calendar, not your file. Reading PDFs, Word files and photos needs an AI
              provider, which isn’t connected yet.
            </p>
          )}
          {step.warnings.map((warning) => (
            <p key={warning} className="flex gap-2 text-sm text-ink-muted">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {warning}
            </p>
          ))}
        </div>

        <ReviewList
          rows={rows}
          showErrors={showErrors}
          courses={courses}
          weekOne={step.weekOne}
          referenceDate={now}
          disabled={saving}
          onChange={(key, patch) =>
            setRows((current) =>
              current.map((row) => (row.key === key ? { ...row, ...patch, values: { ...row.values, ...patch.values } } : row)),
            )
          }
          onRemove={(key) => setRows((current) => current.filter((row) => row.key !== key))}
        />
        <Button
          variant="ghost"
          size="sm"
          icon={Plus}
          disabled={saving}
          className="-mt-1 -ml-3"
          onClick={() =>
            setRows((current) => [
              ...current,
              { key: String(nextKey.current++), keep: true, values: emptyFormValues(now, step.weekOne), group: ADDED_GROUP, expanded: true },
            ])
          }
        >
          Add a date
        </Button>

        <div className="space-y-3 border-t border-line pt-4">
          {existingCount > 0 && (
            <p className="flex gap-2 text-sm text-ink-muted">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              Saving replaces your current calendar ({pluralize(existingCount, 'date')}).
            </p>
          )}
          {saveError && (
            <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
              {saveError}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setStep({ name: 'choose', error: null })} disabled={saving} className="sm:mr-auto">
              Choose another file
            </Button>
            <Button variant="secondary" onClick={leave} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} loading={saving}>
              Save calendar{kept.length > 0 ? ` (${kept.length})` : ''}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      {header}
      {content}
      {step.name === 'choose' && (
        <div className="mx-auto mt-4 flex max-w-2xl justify-end">
          <Button variant="ghost" onClick={leave}>
            Cancel
          </Button>
        </div>
      )}

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Leave without saving"
        cancelLabel="Stay on this page"
        confirmVariant="danger"
        onCancel={() => blocker.reset?.()}
        onConfirm={async () => {
          abortRef.current?.abort()
          blocker.proceed?.()
        }}
      >
        <p>
          {step.name === 'review'
            ? 'The dates you found and checked haven’t been saved. If you leave now, they will be lost.'
            : 'Your calendar hasn’t been read or saved yet. If you leave now, you’ll need to choose it again.'}
        </p>
      </ConfirmModal>
    </>
  )
}
