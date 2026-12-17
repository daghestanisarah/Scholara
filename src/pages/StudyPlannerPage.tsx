import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useBlocker, useSearchParams } from 'react-router-dom'
import { CircleAlert, Plus, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Toast } from '@/components/ui/Toast'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { AcademicEventModal } from '@/features/planner/AcademicEventModal'
import { CustomTaskModal } from '@/features/planner/CustomTaskModal'
import { PLANNER_GRID, PLANNER_MAIN, PLANNER_SIDE, PLANNER_SIDE_REVIEW } from '@/features/planner/plannerLayout'
import { PlanForMeModal } from '@/features/planner/PlanForMeModal'
import { PLAN_REVIEW_HEADING_ID, PlanReviewPanel } from '@/features/planner/PlanReviewPanel'
import { DayAgenda } from '@/features/planner/DayAgenda'
import {
  agendaDay,
  defaultSessionMinutes,
  groupItemsByCourse,
  matchesItemFilters,
  NO_ITEM_FILTERS,
  refKey,
  selectAgendaDays,
  selectPlannerItems,
  selectWeekSummary,
  sessionsOnDay,
  sessionsInWeek,
  statusAfterReschedule,
  type ItemFilters,
  type PlannerItem,
} from '@/features/planner/plannerSelectors'
import { parseWeekParam } from '@/features/planner/plannerLinks'
import { PlannerSkeleton } from '@/features/planner/PlannerSkeleton'
import { PlannerSummary } from '@/features/planner/PlannerSummary'
import {
  blockPosition,
  dayIndexInWeek,
  DEFAULT_HOUR_RANGE,
  durationMinutes,
  findConflicts,
  formatWeekRange,
  HOUR_HEIGHT_PX,
  minutesOfDay,
  overlappingIds,
  overlapWhat,
  weekDays,
  type HourRange,
} from '@/features/planner/plannerTime'
import { SessionDetailsModal } from '@/features/planner/SessionDetailsModal'
import { newSessionValues, sameRule, sessionToValues, type SessionFormValues } from '@/features/planner/sessionForm'
import { SessionFormModal } from '@/features/planner/SessionFormModal'
import { SeriesScopeModal } from '@/features/planner/SeriesScopeModal'
import { ToSchedulePanel } from '@/features/planner/ToSchedulePanel'
import { useCalendarDrag, type DropResult } from '@/features/planner/useCalendarDrag'
import { usePlanReview } from '@/features/planner/usePlanReview'
import { usePlannerData } from '@/features/planner/usePlannerData'
import { WeekCalendar } from '@/features/planner/WeekCalendar'
import { useCurrentStudent } from '@/hooks/useCurrentStudent'
import { useNow } from '@/hooks/useNow'
import { useStoredFlag } from '@/hooks/useStoredFlag'
import { useToast } from '@/hooks/useToast'
import { linkedSessionsText } from '@/lib/academics'
import { eventsBetween, sortEvents, teachingWeekOne } from '@/lib/academicCalendar'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { addDays, formatDuration, formatShortDate, formatTime, isSameDay, startOfDay, startOfWeek } from '@/lib/dates'
import { NAV } from '@/routes/navigation'
import { PLANNER_PLAN_PARAM, PLANNER_SESSION_PARAM, PLANNER_WEEK_PARAM } from '@/routes/paths'
import { newSeriesId, type NewStudySessionInput } from '@/services/studySessionService'
import type { ID, PlanFix, PlanHorizon, RepeatRule, StudySession, SuggestedSession } from '@/types'
import { buildCourseLookup } from '@/lib/courses'
import { statusWhenNotCompleted } from '@/lib/sessions'
import {
  expandSeries,
  seriesDeleteBatch,
  seriesDrafts,
  seriesEditBatch,
  seriesText,
  type SeriesScope,
} from '@/lib/sessionSeries'
import { classConflicts, classesBetween, classText, sessionsOverlappingClasses, type ClassSpan } from '@/lib/timetable'

const PANEL_HEADING_ID = 'to-schedule'
/** localStorage key for the "Show classes" toggle (D-039; on by default). */
const SHOW_CLASSES_KEY = 'scholara-planner-classes'
interface Feedback {
  tone: 'success' | 'warning' | 'danger'
  message: string
  /** Offered after a drag, so a slip of the mouse is easy to reverse. */
  undo?: () => Promise<unknown>
}

interface FormState {
  open: boolean
  /** Set when editing an existing session. */
  session?: StudySession
  values: SessionFormValues
}

/** An edit of a repeating session's occurrence, waiting for "This session / This and following / All". */
interface ScopeRequest {
  input: NewStudySessionInput
  rule: RepeatRule
  /** False when the rule changed: a rule belongs to the series, so "This session" isn't offered. */
  allowThis: boolean
  /** Lets the form's save finish (the form stays open on Cancel). */
  done: () => void
}

/** "Tue 1 Dec, 18:00–19:30" */
function describeTime(start: Date | string, end: Date | string): string {
  return `${formatShortDate(start)}, ${formatTime(start)}–${formatTime(end)}`
}

/** Below `md` the planner is the one-day agenda (matches DayAgenda's `md:hidden`). */
function isPhoneLayout(): boolean {
  return window.matchMedia('(width < 48rem)').matches
}

/** The day a new session starts on: today when the shown week includes it, else the week's Monday (or today for past weeks). */
function defaultDay(weekStart: Date, now: Date): Date {
  if (dayIndexInWeek(now, weekStart) !== -1 || weekStart < now) return startOfDay(now)
  return weekStart
}

/** Study Planner: a weekly calendar with drag-and-drop study sessions and a "To Schedule" panel. */
export default function StudyPlannerPage() {
  const now = useNow()
  const {
    data,
    error,
    createSession,
    updateSession,
    deleteSession,
    applyBatch,
    addTask,
    editTask,
    deleteTask,
    removeMaterialFromPlan,
  } = usePlannerData()

  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [range, setRange] = useState<HourRange>(DEFAULT_HOUR_RANGE)
  const [filters, setFilters] = useState<ItemFilters>(NO_ITEM_FILTERS)
  const [form, setForm] = useState<FormState>({ open: false, values: newSessionValues({}) })
  /** Changes every time the form opens, so it starts from fresh values. */
  const [formKey, setFormKey] = useState(0)
  const [detailsId, setDetailsId] = useState<ID | null>(null)
  const [scopeRequest, setScopeRequest] = useState<ScopeRequest | null>(null)
  /** Changes every time the scope dialog opens, so it starts from its default choice. */
  const [scopeKey, setScopeKey] = useState(0)
  /** The day picked in the phone agenda (ignored once another week is shown, see `agendaDay`). */
  const [pickedDay, setPickedDay] = useState<Date | null>(null)
  const [taskFormOpen, setTaskFormOpen] = useState(false)
  /** The custom task being edited; null = the form adds a new one. */
  const [editingTaskId, setEditingTaskId] = useState<ID | null>(null)
  const [taskFormKey, setTaskFormKey] = useState(0)
  const [pendingDrop, setPendingDrop] = useState<{ result: DropResult; conflicts: StudySession[]; classes: ClassSpan[] } | null>(null)
  const [showClasses, setShowClasses] = useStoredFlag(SHOW_CLASSES_KEY, true)
  /** The semester date whose read-only details are open. */
  const [eventId, setEventId] = useState<ID | null>(null)
  const student = useCurrentStudent()
  /** Custom task to delete, or material to take off the "To Schedule" list. */
  const [itemToRemove, setItemToRemove] = useState<PlannerItem | null>(null)
  const { toast, showToast, dismissToast } = useToast()
  const gridRef = useRef<HTMLDivElement>(null)

  /** Shows a toast; `undo` adds an "Undo" button (offered after a drag). */
  const setFeedback = (next: Feedback | null) => {
    const undo = next?.undo
    showToast(
      next && {
        tone: next.tone,
        message: next.message,
        action: undo ? { label: 'Undo', onClick: () => void runUndo(undo) } : undefined,
      },
    )
  }

  const days = useMemo(() => weekDays(weekStart), [weekStart])
  const courseLookup = useMemo(() => buildCourseLookup(data?.courses ?? []), [data?.courses])
  const maxSessionMinutes = student?.preferences.maxSessionMinutes
  const items = useMemo(
    () => (data ? selectPlannerItems(data, now, { maxSessionMinutes }) : []),
    [data, now, maxSessionMinutes],
  )
  const weekSessions = useMemo(() => (data ? sessionsInWeek(data.sessions, weekStart) : []), [data, weekStart])
  const overlapIds = useMemo(() => overlappingIds(weekSessions), [weekSessions])
  // Semester calendar (D-037) and timetable (D-039): this week's dates and classes. Class overlaps
  // are found even while the classes are hidden.
  const events = useMemo(() => data?.events ?? [], [data])
  const weekEvents = useMemo(() => sortEvents(eventsBetween(events, days[0], days[6])), [events, days])
  const weekClasses = useMemo(() => (data ? classesBetween(data.courses, events, days[0], days[6]) : []), [data, events, days])
  const classOverlapIds = useMemo(() => sessionsOverlappingClasses(weekSessions, weekClasses), [weekSessions, weekClasses])
  const weekOne = teachingWeekOne(events, student ? { currentWeek: student.currentWeek, now } : undefined)
  const classConflictsFor = (span: { start: Date | string; end: Date | string }) =>
    data ? classConflicts(span, data.courses, events) : []

  // ── Plan for me (D-043) ─────────────────────────────────────────────

  const [searchParams, setSearchParams] = useSearchParams()

  // ── Deep links (D-051) ──────────────────────────────────────────────

  const clearParam = useCallback(
    (name: string) => {
      if (!searchParams.has(name)) return
      const params = new URLSearchParams(searchParams)
      params.delete(name)
      setSearchParams(params, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  // `?week=YYYY-MM-DD`: open on that day's week; the link stays until another week is shown
  const weekParam = searchParams.get(PLANNER_WEEK_PARAM)
  const linkedWeek = parseWeekParam(weekParam)
  const [shownWeekParam, setShownWeekParam] = useState<string | null>(null)
  if (weekParam !== null && weekParam !== shownWeekParam) {
    setShownWeekParam(weekParam)
    if (linkedWeek instanceof Date) {
      setPickedDay(null)
      setWeekStart(linkedWeek)
    }
  }
  const weekLinkInvalid = linkedWeek === 'invalid'
  useEffect(() => {
    if (!weekLinkInvalid) return
    showToast({ tone: 'warning', message: 'That link’s week isn’t a valid date, so this week is shown.', autoHide: true })
    clearParam(PLANNER_WEEK_PARAM)
  }, [weekLinkInvalid, clearParam, showToast])
  const linkedWeekTime = linkedWeek instanceof Date ? linkedWeek.getTime() : null
  useEffect(() => {
    if (linkedWeekTime !== null && linkedWeekTime !== weekStart.getTime()) clearParam(PLANNER_WEEK_PARAM)
  }, [linkedWeekTime, weekStart, clearParam])

  // `?session=<id>` (search): open its week and its details (phones: its day)
  const sessionParam = searchParams.get(PLANNER_SESSION_PARAM)
  const linkedSession = sessionParam && data ? data.sessions.find((session) => session.id === sessionParam) : undefined
  const [shownSessionParam, setShownSessionParam] = useState<string | null>(null)
  // Forgotten only once the address has changed: closing must not open the same session again
  if (!sessionParam && shownSessionParam) setShownSessionParam(null)
  if (linkedSession && linkedSession.id !== shownSessionParam) {
    setShownSessionParam(linkedSession.id)
    setWeekStart(startOfWeek(linkedSession.start))
    setPickedDay(startOfDay(linkedSession.start))
    setDetailsId(linkedSession.id)
  }
  const sessionLinkUnknown = Boolean(data && sessionParam && !linkedSession && sessionParam !== shownSessionParam)
  useEffect(() => {
    if (!sessionLinkUnknown) return
    showToast({ tone: 'warning', message: 'That study session couldn’t be found.', autoHide: true })
    clearParam(PLANNER_SESSION_PARAM)
  }, [sessionLinkUnknown, clearParam, showToast])

  /** Closing the details also drops `?session=`, so Back doesn't reopen them. */
  const closeDetails = () => {
    setDetailsId(null)
    clearParam(PLANNER_SESSION_PARAM)
  }
  const [planOpenState, setPlanOpenState] = useState(false)
  /** `?plan=1` (the Overview's setup checklist) opens "Plan for me". */
  const planOpen = planOpenState || searchParams.has(PLANNER_PLAN_PARAM)
  const review = usePlanReview({ data, student, now, weekOne, createSession, deleteSession, notify: setFeedback })
  const reviewing = review.pending.length > 0
  const weekSuggestions = useMemo(
    () => review.pending.filter((suggestion) => dayIndexInWeek(suggestion.start, weekStart) !== -1),
    [review.pending, weekStart],
  )

  const closePlanModal = () => {
    setPlanOpenState(false)
    if (!searchParams.has(PLANNER_PLAN_PARAM)) return
    const params = new URLSearchParams(searchParams)
    params.delete(PLANNER_PLAN_PARAM)
    setSearchParams(params, { replace: true })
  }

  const suggest = (horizon: PlanHorizon) => {
    const plan = review.run(horizon)
    closePlanModal()
    const first = plan?.suggestions[0]
    if (first) {
      setPickedDay(null)
      setWeekStart(startOfWeek(first.start))
    }
    // Move focus to the review list once it is shown (phones: without jumping past the agenda)
    requestAnimationFrame(() => document.getElementById(PLAN_REVIEW_HEADING_ID)?.focus({ preventScroll: isPhoneLayout() }))
  }

  /** A fix plans again (same horizon, same week shown); focus goes back to the top of the review list. */
  const applyFix = (fix: PlanFix) => {
    review.applyFix(fix)
    requestAnimationFrame(() => document.getElementById(PLAN_REVIEW_HEADING_ID)?.focus({ preventScroll: isPhoneLayout() }))
  }

  /** A ghost block leads to its item in the review list. */
  const showSuggestion = (suggestion: SuggestedSession) => {
    const item = document.querySelector<HTMLElement>(`aside [data-suggestion-id="${CSS.escape(suggestion.id)}"]`)
    item?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    item?.focus({ preventScroll: true })
  }

  // Leaving with suggestions not accepted yet: the same warning as unsaved forms
  const blocker = useBlocker(({ currentLocation, nextLocation }) => reviewing && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!reviewing) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [reviewing])

  const { drag, begin } = useCalendarDrag({
    gridRef,
    days,
    range,
    now,
    onDrop: handleDrop,
    onInvalidDrop: () =>
      setFeedback({ tone: 'warning', message: 'Study sessions can’t start in the past. Drop it at a later time.' }),
  })

  // ── Drag and drop ───────────────────────────────────────────────────

  function handleDrop(result: DropResult) {
    if (!data) return
    const { source, start, end } = result
    if (
      source.kind !== 'item' &&
      start.getTime() === new Date(source.session.start).getTime() &&
      end.getTime() === new Date(source.session.end).getTime()
    ) {
      return // dropped where it was
    }
    const conflicts = findConflicts({ id: source.kind === 'item' ? undefined : source.session.id, start, end }, data.sessions)
    const classes = classConflictsFor({ start, end })
    if (conflicts.length > 0 || classes.length > 0) setPendingDrop({ result, conflicts, classes })
    else void applyDrop(result)
  }

  async function applyDrop({ source, start, end }: DropResult) {
    try {
      if (source.kind === 'item') {
        const { item } = source
        const saved = await createSession({
          courseId: item.courseId,
          title: item.sessionTitle,
          type: item.sessionType,
          start: start.toISOString(),
          end: end.toISOString(),
          relatedTo: item.ref,
        })
        setFeedback({
          tone: 'success',
          message: `Scheduled “${item.title}” for ${describeTime(start, end)}.`,
          undo: () => deleteSession(saved.id),
        })
      } else {
        const { session } = source
        const previous = { start: session.start, end: session.end, status: session.status, detached: session.detached }
        await updateSession(session.id, {
          start: start.toISOString(),
          end: end.toISOString(),
          status: statusAfterReschedule(session, end, now),
          // An occurrence moved on its own keeps its time when the series is edited (D-048)
          ...(session.repeat && { detached: true }),
        })
        const minutes = Math.round((end.getTime() - start.getTime()) / 60_000)
        setFeedback({
          tone: 'success',
          message:
            source.kind === 'move'
              ? `Moved “${session.title}” to ${describeTime(start, end)}.`
              : `“${session.title}” now lasts ${formatDuration(minutes)} (${formatTime(start)}–${formatTime(end)}).`,
          undo: () => updateSession(session.id, previous),
        })
      }
    } catch {
      setFeedback({ tone: 'danger', message: 'The change could not be saved. Please try again.' })
    }
  }

  const startMove = (event: ReactPointerEvent, session: StudySession) => {
    // Remember where the block was grabbed, so it doesn't jump under the pointer
    const rect = event.currentTarget.getBoundingClientRect()
    const startMinutes = minutesOfDay(session.start)
    const visibleStart = blockPosition(startMinutes, durationMinutes(session), range)?.clippedTop
      ? range.startHour * 60
      : startMinutes
    const grabOffsetMinutes = visibleStart - startMinutes + ((event.clientY - rect.top) / HOUR_HEIGHT_PX) * 60
    begin(event, { kind: 'move', session, grabOffsetMinutes })
  }

  const startResize = (event: ReactPointerEvent, session: StudySession) => {
    event.stopPropagation()
    begin(event, { kind: 'resize', session })
  }

  const startItemDrag = (event: ReactPointerEvent, item: PlannerItem) =>
    begin(event, { kind: 'item', item, minutes: defaultSessionMinutes(item) })

  // ── Forms ───────────────────────────────────────────────────────────

  const openCreate = (prefill: Parameters<typeof newSessionValues>[0]) => {
    setFormKey((key) => key + 1)
    setForm({ open: true, values: newSessionValues(prefill) })
  }

  const openEdit = (session: StudySession) => {
    closeDetails()
    setFormKey((key) => key + 1)
    setForm({ open: true, session, values: sessionToValues(session) })
  }

  const closeForm = () => setForm((current) => ({ ...current, open: false }))

  /** After a save: close the form and show the week the session is in. */
  const finishForm = (start: string) => {
    closeForm()
    setWeekStart(startOfWeek(start))
  }

  const handleFormSubmit = async (input: NewStudySessionInput, rule: RepeatRule | null) => {
    if (!data) return
    const original = form.session
    // An occurrence of a series: ask which sessions the changes apply to (D-048)
    if (original?.repeat && rule) {
      return new Promise<void>((resolve) => {
        setScopeKey((key) => key + 1)
        setScopeRequest({ input, rule, allowThis: sameRule(original.repeat?.rule, rule), done: resolve })
      })
    }
    // A new repeating session, or a single one that starts repeating: one batch, with Undo
    if (rule) {
      const { start, end, ...base } = input
      const { occurrences } = expandSeries({ start: new Date(start), end: new Date(end) }, rule, events)
      const add = seriesDrafts(base, newSeriesId(data.sessions), rule, occurrences)
      const result = await applyBatch({ put: [], remove: original ? [original.id] : [], add })
      setFeedback({
        tone: 'success',
        message: `Added ${add.length === 1 ? '1 session' : `${add.length} sessions`} of “${input.title}” (${seriesText(rule)}).`,
        undo: () => applyBatch(result.undo),
      })
      finishForm(start)
      return
    }
    if (original) {
      await updateSession(original.id, { ...input, status: statusAfterReschedule(original, new Date(input.end), now) })
      setFeedback({ tone: 'success', message: `Saved “${input.title}” for ${describeTime(input.start, input.end)}.` })
    } else {
      await createSession(input)
      setFeedback({ tone: 'success', message: `Added “${input.title}” on ${describeTime(input.start, input.end)}.` })
    }
    finishForm(input.start)
  }

  const closeScope = () => {
    scopeRequest?.done()
    setScopeRequest(null)
  }

  const applyScope = async (scope: SeriesScope) => {
    const original = form.session
    if (!data || !original || !scopeRequest) return
    const { input, rule } = scopeRequest
    if (scope === 'this') {
      // Edited on its own: series-wide edits leave it alone from now on
      await updateSession(original.id, {
        ...input,
        status: statusAfterReschedule(original, new Date(input.end), now),
        detached: true,
      })
      setFeedback({ tone: 'success', message: `Saved “${input.title}” for ${describeTime(input.start, input.end)}.` })
    } else {
      const batch = seriesEditBatch(
        data.sessions,
        original,
        scope,
        { ...input, start: new Date(input.start), end: new Date(input.end), rule },
        { now, events, newSeriesId: newSeriesId(data.sessions) },
      )
      const result = await applyBatch(batch)
      setFeedback({
        tone: 'success',
        message:
          scope === 'all'
            ? `Saved all sessions of “${input.title}”.`
            : `Saved “${input.title}” from ${formatShortDate(input.start)} on.`,
        undo: () => applyBatch(result.undo),
      })
    }
    closeScope()
    finishForm(input.start)
  }

  const toggleCompleted = async (session: StudySession) => {
    const completing = session.status !== 'completed'
    await updateSession(session.id, { status: completing ? 'completed' : statusWhenNotCompleted(session, now) })
    setFeedback({
      tone: 'success',
      message: completing ? `Marked “${session.title}” as completed.` : `“${session.title}” is no longer marked completed.`,
    })
  }

  /** Every delete goes through one batch, so it can be undone (D-048). */
  const handleDelete = async (session: StudySession, scope: SeriesScope = 'this') => {
    if (!data) return
    const result = await applyBatch(seriesDeleteBatch(data.sessions, session, scope))
    closeDetails()
    const count = result.removed.length
    setFeedback({
      tone: 'success',
      message: count > 1 ? `Deleted ${count} sessions of “${session.title}”.` : `Deleted “${session.title}”.`,
      undo: () => applyBatch(result.undo),
    })
  }

  const runUndo = async (undo: () => Promise<unknown>) => {
    try {
      await undo()
      setFeedback({ tone: 'success', message: 'Change undone.' })
    } catch {
      setFeedback({ tone: 'danger', message: 'The change could not be undone. Please try again.' })
    }
  }

  // ── Render ──────────────────────────────────────────────────────────

  const selectedDay = agendaDay(pickedDay, weekStart, now)
  /** Phones show one day at a time (DayAgenda), so a new session starts on that day. */
  const newSessionDay = () => (isPhoneLayout() ? selectedDay : defaultDay(weekStart, now))
  const showToSchedule = () => {
    const heading = document.getElementById(PANEL_HEADING_ID)
    heading?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    heading?.focus({ preventScroll: true })
  }

  const header = (
    <PageHeader
      title={NAV.planner.label}
      description="Plan your study sessions around your schedule."
      actions={
        <>
          <Button variant="secondary" icon={Sparkles} onClick={() => setPlanOpenState(true)} disabled={!data || !student}>
            Plan for me
          </Button>
          <Button
            icon={Plus}
            onClick={() => openCreate({ day: newSessionDay() })}
            disabled={!data}
          >
            Add session
          </Button>
        </>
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
        <PlannerSkeleton />
      </>
    )
  }

  const isCurrentWeek = dayIndexInWeek(now, weekStart) !== -1
  const unscheduledCount = items.filter((item) => item.scheduledCount === 0).length
  const groups = groupItemsByCourse(
    items.filter((item) => matchesItemFilters(item, filters, courseLookup.get(item.courseId))),
    data.courses,
  )
  const selected = data.sessions.find((session) => session.id === detailsId)
  const selectedLink = selected?.relatedTo ? refKey(selected.relatedTo) : null
  const draggedItem = drag?.source.kind === 'item' ? drag.source.item : null
  const removingMaterial = itemToRemove?.ref.type === 'material'
  const editingTask = editingTaskId ? data.tasks.find((task) => task.id === editingTaskId) : undefined

  return (
    <>
      {header}

      <PlannerSummary
        summary={selectWeekSummary(weekSessions)}
        weekLabel={isCurrentWeek ? 'This week' : formatWeekRange(weekStart)}
      />

      <div className={PLANNER_GRID}>
        <div className={PLANNER_MAIN}>
          {/* Phones: one day at a time */}
          <div className="md:hidden">
            <DayAgenda
              weekStart={weekStart}
              isCurrentWeek={isCurrentWeek}
              days={selectAgendaDays(days, weekSessions, now)}
              selectedDay={selectedDay}
              onSelectDay={setPickedDay}
              sessions={sessionsOnDay(weekSessions, selectedDay)}
              courses={courseLookup}
              overlapIds={overlapIds}
              classOverlapIds={classOverlapIds}
              dayEvents={eventsBetween(weekEvents, selectedDay, selectedDay)}
              weekOne={weekOne}
              onEventOpen={(event) => setEventId(event.id)}
              dayClasses={showClasses ? weekClasses.filter((span) => span.start.toDateString() === selectedDay.toDateString()) : []}
              showClasses={showClasses}
              onShowClassesChange={setShowClasses}
              // A new week starts on its default day (today, or Monday)
              onPreviousWeek={() => {
                setPickedDay(null)
                setWeekStart((current) => addDays(current, -7))
              }}
              onNextWeek={() => {
                setPickedDay(null)
                setWeekStart((current) => addDays(current, 7))
              }}
              onToday={() => {
                setPickedDay(null)
                setWeekStart(startOfWeek(now))
              }}
              onSessionOpen={(session) => setDetailsId(session.id)}
              onAdd={(day) => openCreate({ day })}
              toScheduleCount={unscheduledCount}
              onShowToSchedule={showToSchedule}
              suggestions={weekSuggestions.filter((suggestion) => isSameDay(suggestion.start, selectedDay))}
              onAcceptSuggestion={(suggestion) => void review.accept(suggestion)}
              onSkipSuggestion={review.skip}
            />
          </div>

          {/* From md: the week grid with drag and drop */}
          <div className="hidden md:block">
            <WeekCalendar
              weekStart={weekStart}
              days={days}
              sessions={weekSessions}
              courses={courseLookup}
              overlapIds={overlapIds}
              classOverlapIds={classOverlapIds}
              events={weekEvents}
              weekOne={weekOne}
              onEventOpen={(event) => setEventId(event.id)}
              classes={weekClasses}
              showClasses={showClasses}
              onShowClassesChange={setShowClasses}
              now={now}
              range={range}
              onRangeChange={setRange}
              onPreviousWeek={() => setWeekStart((current) => addDays(current, -7))}
              onNextWeek={() => setWeekStart((current) => addDays(current, 7))}
              onToday={() => setWeekStart(startOfWeek(now))}
              gridRef={gridRef}
              drag={drag}
              onSessionOpen={(session) => setDetailsId(session.id)}
              onMoveStart={startMove}
              onResizeStart={startResize}
              onSlotClick={(day, startMinutes) => openCreate({ day, startMinutes })}
              toScheduleCount={unscheduledCount}
              onShowToSchedule={showToSchedule}
              suggestions={weekSuggestions}
              onSuggestionOpen={showSuggestion}
            />
          </div>
        </div>

        <aside
          className={review.plan ? PLANNER_SIDE_REVIEW : PLANNER_SIDE}
          aria-labelledby={review.plan ? `${PLAN_REVIEW_HEADING_ID} ${PANEL_HEADING_ID}` : PANEL_HEADING_ID}
        >
          {review.plan && (
            <PlanReviewPanel
              plan={review.plan}
              pending={review.pending}
              courses={courseLookup}
              onAccept={(suggestion) => void review.accept(suggestion)}
              onSkip={review.skip}
              onAcceptAll={() => void review.acceptAll()}
              onFix={applyFix}
              onClose={review.close}
            />
          )}
          <ToSchedulePanel
            id={PANEL_HEADING_ID}
            groups={groups}
            unscheduledCount={unscheduledCount}
            hasItems={items.length > 0}
            hasCourses={data.courses.length > 0}
            filters={filters}
            onFiltersChange={setFilters}
            draggingKey={draggedItem?.key ?? null}
            onItemDragStart={startItemDrag}
            onSchedule={(item) => openCreate({ item, day: newSessionDay() })}
            onAddTask={() => {
              setEditingTaskId(null)
              setTaskFormKey((key) => key + 1)
              setTaskFormOpen(true)
            }}
            onEditTask={(item) => {
              setEditingTaskId(item.ref.id)
              setTaskFormKey((key) => key + 1)
              setTaskFormOpen(true)
            }}
            onRemoveItem={setItemToRemove}
          />
        </aside>
      </div>

      {/* Follows the pointer while an item is dragged outside the calendar */}
      {draggedItem && drag && !drag.target && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 flex max-w-64 items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 text-xs shadow-overlay"
          style={{ left: drag.pointer.x + 12, top: drag.pointer.y + 12 }}
        >
          <span
            className={cn(
              'h-6 w-1 shrink-0 rounded-full',
              COURSE_ACCENT[courseLookup.get(draggedItem.courseId)?.color ?? 'sky'].line,
            )}
          />
          <span className="min-w-0">
            <span className="block truncate font-medium text-ink">{draggedItem.title}</span>
            <span className="block text-ink-muted">
              {formatDuration(defaultSessionMinutes(draggedItem))} · drop on the calendar
            </span>
          </span>
        </div>
      )}

      <Toast toast={toast} onDismiss={dismissToast} />

      <PlanForMeModal open={planOpen} hasCourses={data.courses.length > 0} onClose={closePlanModal} preview={review.preview} reviewing={reviewing} onSuggest={suggest} />

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Leave without accepting the suggestions?"
        confirmLabel="Leave"
        cancelLabel="Stay on this page"
        onCancel={() => blocker.reset?.()}
        onConfirm={async () => blocker.proceed?.()}
      >
        <p>
          {review.pending.length === 1 ? 'The suggestion' : `The ${review.pending.length} suggestions`} you haven’t accepted
          will be lost. Sessions you accepted stay in your plan.
        </p>
      </ConfirmModal>

      <SessionFormModal
        key={formKey}
        open={form.open}
        onClose={closeForm}
        session={form.session}
        initialValues={form.values}
        courses={data.courses}
        courseLookup={courseLookup}
        items={items}
        sessions={data.sessions}
        classConflictsFor={classConflictsFor}
        now={now}
        events={events}
        onSubmit={handleFormSubmit}
      />

      <SeriesScopeModal
        key={`scope-${scopeKey}`}
        session={scopeRequest ? form.session : undefined}
        sessions={data.sessions}
        allowThis={scopeRequest?.allowThis ?? true}
        onCancel={closeScope}
        onConfirm={applyScope}
      />

      <SessionDetailsModal
        session={selected}
        courses={courseLookup}
        linkedItem={items.find((item) => item.key === selectedLink)}
        conflicts={selected ? findConflicts(selected, data.sessions) : []}
        classConflicts={selected ? classConflictsFor(selected) : []}
        now={now}
        sessions={data.sessions}
        onClose={closeDetails}
        onEdit={openEdit}
        onToggleCompleted={toggleCompleted}
        onDelete={handleDelete}
        onMove={(session, start, end) => {
          // Same path as a drag: the overlap check, then a toast with Undo (D-050)
          closeDetails()
          handleDrop({ source: { kind: 'move', session, grabOffsetMinutes: 0 }, start, end })
          setWeekStart(startOfWeek(start))
        }}
      />

      <CustomTaskModal
        key={`task-${taskFormKey}`}
        open={taskFormOpen}
        onClose={() => setTaskFormOpen(false)}
        courses={data.courses}
        task={editingTask}
        onSubmit={async (input) => {
          if (editingTask) {
            await editTask(editingTask.id, input)
            setTaskFormOpen(false)
            setFeedback({ tone: 'success', message: `Saved “${input.title}”.` })
            return
          }
          await addTask(input)
          setTaskFormOpen(false)
          setFilters(NO_ITEM_FILTERS) // make sure the new task is visible
          setFeedback({ tone: 'success', message: `Added “${input.title}” to To Schedule.` })
        }}
      />

      <AcademicEventModal
        event={events.find((event) => event.id === eventId)}
        course={courseLookup.get(events.find((event) => event.id === eventId)?.courseId ?? '')}
        weekOne={weekOne}
        now={now}
        onClose={() => setEventId(null)}
      />

      <ConfirmModal
        open={pendingDrop !== null}
        title={`This overlaps ${pendingDrop ? overlapWhat(pendingDrop.conflicts.length, pendingDrop.classes.length) : 'another session'}`}
        confirmLabel={pendingDrop && pendingDrop.conflicts.length === 0 ? 'Schedule anyway' : 'Keep both'}
        onCancel={() => setPendingDrop(null)}
        onConfirm={async () => {
          if (!pendingDrop) return
          await applyDrop(pendingDrop.result)
          setPendingDrop(null)
        }}
      >
        {pendingDrop && (
          <>
            <p>
              {describeTime(pendingDrop.result.start, pendingDrop.result.end)} overlaps with:
            </p>
            <ul className="list-disc space-y-0.5 pl-5">
              {pendingDrop.conflicts.map((conflict) => (
                <li key={conflict.id}>
                  {courseLookup.get(conflict.courseId)?.code} · {conflict.title} ({formatTime(conflict.start)}–
                  {formatTime(conflict.end)})
                </li>
              ))}
              {pendingDrop.classes.map((span) => (
                <li key={span.key}>Class: {classText(span, courseLookup.get(span.courseId)?.code ?? 'Class')}</li>
              ))}
            </ul>
            <p className="text-ink-muted">
              {pendingDrop.conflicts.length > 0
                ? 'Nothing is replaced: both sessions stay in your plan and are marked as overlapping.'
                : 'The session is marked as overlapping a class.'}{' '}
              Choose Cancel to leave everything as it was.
            </p>
          </>
        )}
      </ConfirmModal>

      <ConfirmModal
        open={itemToRemove !== null}
        title={removingMaterial ? 'Remove from To Schedule?' : 'Delete this task?'}
        confirmLabel={removingMaterial ? 'Remove' : 'Delete task'}
        confirmVariant={removingMaterial ? 'primary' : 'danger'}
        onCancel={() => setItemToRemove(null)}
        onConfirm={async () => {
          if (!itemToRemove) return
          try {
            if (removingMaterial) {
              await removeMaterialFromPlan(itemToRemove.ref.id)
              setFeedback({ tone: 'success', message: `Removed “${itemToRemove.title}” from To Schedule.` })
            } else {
              await deleteTask(itemToRemove.ref.id)
              setFeedback({ tone: 'success', message: `Deleted “${itemToRemove.title}”.` })
            }
          } catch {
            setFeedback({
              tone: 'danger',
              message: removingMaterial
                ? 'The material could not be removed. Please try again.'
                : 'The task could not be deleted. Please try again.',
            })
          }
          setItemToRemove(null)
        }}
      >
        <p>
          {removingMaterial
            ? `“${itemToRemove?.title}” will be taken off your To Schedule list. The material stays in Study Materials, and you can add it again there.`
            : `“${itemToRemove?.title}” will be removed from To Schedule. This can’t be undone.`}
        </p>
        {!removingMaterial && itemToRemove && itemToRemove.scheduledCount > 0 && (
          <p>{linkedSessionsText(itemToRemove.scheduledCount)}</p>
        )}
      </ConfirmModal>
    </>
  )
}
