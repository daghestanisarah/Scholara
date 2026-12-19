import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { CalendarPlus, CalendarRange, CircleAlert, FileUp, PencilLine, Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { buttonClasses } from '@/components/ui/buttonClasses'
import { Card } from '@/components/ui/Card'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { Toast } from '@/components/ui/Toast'
import { AllDatesList, ComingUpList, DayDatesList } from '@/features/calendar/CalendarLists'
import { CalendarSkeleton } from '@/features/calendar/CalendarSkeleton'
import { emptyFormValues, toFormValues } from '@/features/calendar/calendarForm'
import { EventDetailsModal } from '@/features/calendar/EventDetailsModal'
import { EventFormModal } from '@/features/calendar/EventFormModal'
import { MonthGrid } from '@/features/calendar/MonthGrid'
import { useCalendarData } from '@/features/calendar/useCalendarData'
import { useNow } from '@/hooks/useNow'
import { useToast } from '@/hooks/useToast'
import { parseDateOnly, teachingWeekOne } from '@/lib/academicCalendar'
import { dayParts } from '@/lib/dates'
import { NAV } from '@/routes/navigation'
import { CALENDAR_EVENT_PARAM, ROUTES } from '@/routes/paths'
import type { ID } from '@/types'

/** The month view's year and month for `date`, in the student's zone. */
function monthOf(date: Date): { year: number; monthIndex: number } {
  const { year, monthIndex } = dayParts(date)
  return { year, monthIndex }
}

/** One dialog at a time (they never stack). */
type Dialog = { name: 'add' } | { name: 'details'; id: ID } | { name: 'edit'; id: ID } | { name: 'delete'; id: ID }

/**
 * Semester calendar (D-037): the semester's important dates (exam periods, holidays, breaks,
 * deadlines) on a month grid, with Coming up and All dates beside it (under it below `xl`).
 * `?event=<id>` opens one date's details and shows its month.
 */
export default function SemesterCalendarPage() {
  const { data, error, addEvent, editEvent, removeEvent } = useCalendarData()
  const now = useNow()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [month, setMonth] = useState(() => monthOf(now))
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const [openDialog, setOpenDialog] = useState<Dialog | null>(null)
  /** Changes every time a form opens, so it starts from fresh values. */
  const [formKey, setFormKey] = useState(0)
  const { toast, showToast, dismissToast } = useToast()

  const events = useMemo(() => data?.calendar?.events ?? [], [data])
  const courses = useMemo(() => new Map(data?.courses.map((course) => [course.id, course])), [data])
  const weekOne = data ? teachingWeekOne(events, { currentWeek: data.currentWeek, now }) : null

  // `?event=<id>` (search, Overview): show that date's details until another dialog opens, on its month
  const linkedId = searchParams.get(CALENDAR_EVENT_PARAM)
  const linkedEvent = linkedId ? events.find((event) => event.id === linkedId) : undefined
  const dialog: Dialog | null = openDialog ?? (linkedEvent ? { name: 'details', id: linkedEvent.id } : null)
  const [shownLinkedId, setShownLinkedId] = useState<string | null>(null)
  if (linkedEvent && linkedEvent.id !== shownLinkedId) {
    setShownLinkedId(linkedEvent.id)
    setMonth(monthOf(parseDateOnly(linkedEvent.start)))
  }

  const clearLinkedEvent = useCallback(() => {
    if (!searchParams.has(CALENDAR_EVENT_PARAM)) return
    const params = new URLSearchParams(searchParams)
    params.delete(CALENDAR_EVENT_PARAM)
    setSearchParams(params, { replace: true })
  }, [searchParams, setSearchParams])

  const linkIsUnknown = Boolean(data && linkedId && !linkedEvent)
  useEffect(() => {
    if (!linkIsUnknown) return
    showToast({ tone: 'warning', message: 'That date is no longer in your calendar.', autoHide: true })
    clearLinkedEvent()
  }, [linkIsUnknown, clearLinkedEvent, showToast])

  const setDialog = (next: Dialog | null) => {
    setOpenDialog(next)
    if (next === null) {
      clearLinkedEvent()
      setShownLinkedId(null)
    }
  }
  const openForm = (next: Dialog) => {
    setFormKey((key) => key + 1)
    setOpenDialog(next)
  }

  const hasCalendar = Boolean(data?.calendar && data.calendar.events.length > 0)
  const importLink = (
    <Link
      to={ROUTES.CALENDAR_IMPORT}
      state={{ from: `${location.pathname}${location.search}` }}
      className={buttonClasses({ variant: hasCalendar ? 'ghost' : 'primary' })}
    >
      <FileUp aria-hidden="true" className="size-4" />
      {hasCalendar ? 'Replace calendar' : 'Import calendar'}
    </Link>
  )

  const header = (
    <PageHeader
      title={NAV.calendar.label}
      description={`Important dates for ${data?.calendar?.semester || data?.semester || 'this semester'}.`}
      actions={
        data && (
          <>
            <Button variant="secondary" icon={Plus} onClick={() => openForm({ name: 'add' })}>
              Add date
            </Button>
            {importLink}
          </>
        )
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

  if (!data || !weekOne) {
    return (
      <>
        {header}
        <CalendarSkeleton />
      </>
    )
  }

  const current = dialog && dialog.name !== 'add' ? events.find((event) => event.id === dialog.id) : undefined
  const open = (event: { id: ID }) => setDialog({ name: 'details', id: event.id })
  const listProps = { events, courses, weekOne, now, onOpen: open }

  const formModal =
    dialog?.name === 'add' || (dialog?.name === 'edit' && current) ? (
      <EventFormModal
        key={formKey}
        open
        mode={dialog.name}
        initialValues={current ? toFormValues(current, weekOne) : emptyFormValues(selectedDay ?? now, weekOne)}
        courses={data.courses}
        weekOne={weekOne}
        now={now}
        onClose={() => setDialog(current ? { name: 'details', id: current.id } : null)}
        onSubmit={async (changes) => {
          if (current) {
            const saved = await editEvent(current.id, changes)
            setDialog({ name: 'details', id: saved.id })
            showToast({ tone: 'success', message: `Saved “${saved.title}”.` })
          } else {
            const saved = await addEvent({ ...changes, source: 'student' })
            setDialog(null)
            setMonth(monthOf(parseDateOnly(saved.start)))
            showToast({ tone: 'success', message: `Added “${saved.title}” to your calendar.` })
          }
        }}
      />
    ) : null

  const dialogs = (
    <>
      <EventDetailsModal
        event={dialog?.name === 'details' ? current : undefined}
        course={current?.courseId ? courses.get(current.courseId) : undefined}
        weekOne={weekOne}
        now={now}
        onClose={() => setDialog(null)}
        onEdit={() => current && openForm({ name: 'edit', id: current.id })}
        onDelete={() => current && setOpenDialog({ name: 'delete', id: current.id })}
      />
      {formModal}
      <ConfirmModal
        open={dialog?.name === 'delete' && current !== undefined}
        title="Delete this date?"
        confirmLabel="Delete date"
        confirmVariant="danger"
        onCancel={() => setDialog(current ? { name: 'details', id: current.id } : null)}
        onConfirm={async () => {
          if (!current) return
          try {
            await removeEvent(current.id)
            setDialog(null)
            showToast({ tone: 'success', message: `Deleted “${current.title}”.` })
          } catch (removeError) {
            setDialog(null)
            showToast({ tone: 'danger', message: removeError instanceof Error ? removeError.message : 'This date could not be deleted.' })
          }
        }}
      >
        <p>“{current?.title}” will be removed from your semester calendar.</p>
      </ConfirmModal>
      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  )

  if (!hasCalendar) {
    return (
      <>
        {header}
        <Card>
          <EmptyState
            icon={CalendarRange}
            title="No semester calendar yet"
            description="Import your university’s academic calendar (PDF, Word, a calendar file or a photo) or paste its text. You check every date before it is saved."
          />
          <div className="-mt-2 flex flex-wrap justify-center gap-2 pb-6">
            <Link to={ROUTES.CALENDAR_IMPORT} state={{ from: ROUTES.CALENDAR }} className={buttonClasses()}>
              <FileUp aria-hidden="true" className="size-4" />
              Import calendar
            </Link>
            <Link to={ROUTES.CALENDAR_DATES} state={{ from: ROUTES.CALENDAR }} className={buttonClasses({ variant: 'secondary' })}>
              <PencilLine aria-hidden="true" className="size-4" />
              Enter the dates yourself
            </Link>
            <Button variant="secondary" icon={CalendarPlus} onClick={() => openForm({ name: 'add' })}>
              Add a date yourself
            </Button>
          </div>
        </Card>
        {dialogs}
      </>
    )
  }

  return (
    <>
      {header}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-calendar">
        <Card padding="none" className="overflow-hidden">
          <MonthGrid
            year={month.year}
            monthIndex={month.monthIndex}
            events={events}
            courses={courses}
            weekOne={weekOne}
            now={now}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            onOpen={open}
            onMonthChange={(year, monthIndex) => {
              setMonth({ year, monthIndex })
              setSelectedDay(null)
            }}
          />
        </Card>

        <div className="space-y-6">
          {selectedDay && <DayDatesList {...listProps} day={selectedDay} onClose={() => setSelectedDay(null)} />}
          <ComingUpList {...listProps} />
          <AllDatesList {...listProps} />
        </div>
      </div>

      {dialogs}
    </>
  )
}
