import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CircleAlert, RotateCcw, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { SEMESTER_DATES_ID, SemesterDatesForm } from '@/features/calendar/SemesterDatesForm'
import {
  calendarFromSemesterDates,
  formWeekOne,
  keptDateCount,
  semesterDatesValues,
  validateSemesterDates,
  type SemesterDatesValues,
} from '@/features/calendar/semesterDates'
import { refreshCurrentStudent } from '@/hooks/useCurrentStudent'
import { queueToast } from '@/hooks/useToast'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { teachingWeekOne } from '@/lib/academicCalendar'
import { pluralize } from '@/lib/academics'
import { getAcademicCalendar, saveAcademicCalendar } from '@/services/academicCalendarService'
import { getCurrentStudent } from '@/services/studentService'
import { ROUTES } from '@/routes/paths'
import type { AcademicCalendar } from '@/types'

interface Loaded {
  calendar: AcademicCalendar | null
  /** Teaching week 1 until the form has a start date (from the student's current week). */
  fallbackWeekOne: Date
  /** What the form opened with, to tell whether anything changed. */
  initial: SemesterDatesValues
}

/**
 * "Enter your semester dates" (D-070): the calendar for students without a calendar file. It opens
 * filled in from the saved calendar, and saving replaces only the dates it covers (registration and
 * other dates from an imported file stay). Leaving with changes asks first; Cancel goes back.
 */
export default function SemesterDatesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = (location.state as { from?: string } | null)?.from ?? ROUTES.CALENDAR
  const [now] = useState(() => new Date())
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [values, setValues] = useState<SemesterDatesValues | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [focusRequest, setFocusRequest] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    let active = true
    Promise.all([getAcademicCalendar(), getCurrentStudent()])
      .then(([calendar, student]) => {
        if (!active) return
        const fallbackWeekOne = teachingWeekOne([], { currentWeek: student.currentWeek, now })!
        const initial = semesterDatesValues(calendar, student.semester, fallbackWeekOne)
        setLoaded({ calendar, fallbackWeekOne, initial })
        setValues(initial)
      })
      .catch(() => active && setLoadError(true))
    return () => {
      active = false
    }
  }, [attempt, now])

  const dirty = !done && values !== null && loaded !== null && JSON.stringify(values) !== JSON.stringify(loaded.initial)
  const blocker = useUnsavedChanges(dirty)

  const errors = submitted && values && loaded ? validateSemesterDates(values, loaded.fallbackWeekOne) : {}

  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  // Navigate once the blocker is off (`done` re-renders first)
  useEffect(() => {
    if (done) navigate(returnTo)
  }, [done, navigate, returnTo])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!values || !loaded) return
    setSubmitted(true)
    setSaveError(null)
    if (Object.keys(validateSemesterDates(values, loaded.fallbackWeekOne)).length > 0) {
      setFocusRequest((count) => count + 1)
      return
    }
    const events = calendarFromSemesterDates(values, loaded.calendar?.events ?? [], loaded.fallbackWeekOne)
    setSaving(true)
    try {
      await saveAcademicCalendar({ events, semester: values.semester.trim(), keepUpload: true })
      refreshCurrentStudent()
      setDone(true)
      queueToast({ tone: 'success', message: 'Saved your semester dates.' })
    } catch {
      setSaveError('Your dates could not be saved. Please try again.')
      setSaving(false)
    }
  }

  const header = (
    <PageHeader
      title="Enter your semester dates"
      description="No calendar file? Type in your semester’s main dates. Scholara plans your studying around them, and you can change them later."
    />
  )

  if (loadError) {
    return (
      <>
        {header}
        <Card className="mx-auto max-w-2xl">
          <EmptyState icon={CircleAlert} title="Something went wrong" description="Your semester calendar could not be loaded." />
          <div className="flex justify-center pb-4">
            <Button
              variant="secondary"
              size="sm"
              icon={RotateCcw}
              onClick={() => {
                setLoadError(false)
                setAttempt((count) => count + 1)
              }}
            >
              Try again
            </Button>
          </div>
        </Card>
      </>
    )
  }

  if (!values || !loaded) {
    return (
      <>
        {header}
        <p role="status" className="sr-only">
          Loading your semester calendar…
        </p>
      </>
    )
  }

  const existing = loaded.calendar?.events.length ?? 0
  const kept = keptDateCount(loaded.calendar?.events ?? [])

  return (
    <>
      {header}
      <form ref={formRef} id={SEMESTER_DATES_ID} noValidate onSubmit={save} className="mx-auto max-w-2xl space-y-4">
        <Card>
          <SemesterDatesForm
            values={values}
            errors={errors}
            onChange={(update) => setValues((current) => (current ? update(current) : current))}
            weekOne={formWeekOne(values, loaded.fallbackWeekOne)}
            referenceDate={now}
            disabled={saving}
          />
        </Card>

        <div className="space-y-3">
          {existing > 0 && (
            <p className="flex gap-2 text-sm text-ink-muted">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                Saving replaces your current calendar ({pluralize(existing, 'date')}).
                {kept > 0 && ` ${pluralize(kept, 'date')} this form doesn’t cover ${kept === 1 ? 'stays as it is' : 'stay as they are'}.`}
              </span>
            </p>
          )}
          {saveError && (
            <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
              {saveError}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => navigate(returnTo)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save dates
            </Button>
          </div>
        </div>
      </form>

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Leave without saving"
        cancelLabel="Stay on this page"
        confirmVariant="danger"
        onCancel={() => blocker.reset?.()}
        onConfirm={async () => blocker.proceed?.()}
      >
        <p>The dates you entered haven’t been saved. If you leave now, they will be lost.</p>
      </ConfirmModal>
    </>
  )
}
