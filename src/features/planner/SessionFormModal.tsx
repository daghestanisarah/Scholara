import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Repeat, TriangleAlert } from 'lucide-react'
import { NoCoursesNote } from '@/components/course/NoCoursesNote'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { Textarea } from '@/components/ui/Textarea'
import { ToggleChip } from '@/components/ui/ToggleChip'
import { defaultUntil, expandSeries, maxUntil, seriesConflictLines, seriesConflicts, seriesSummaryText, seriesText } from '@/lib/sessionSeries'
import { WEEKDAY_LABEL } from '@/lib/studyTimes'
import { orderedWeekdays } from '@/lib/weekStart'
import type { ClassSpan } from '@/lib/timetable'
import type { NewStudySessionInput } from '@/services/studySessionService'
import type { AcademicEvent, Course, RepeatRule, StudySession, Weekday } from '@/types'
import type { CourseLookup } from '@/lib/courses'
import { DURATION_OPTIONS } from '@/lib/sessions'
import { compareItems, PLANNER_ITEM_TYPE_LABEL, refKey, type PlannerItem } from './plannerSelectors'
import { OverlapWarning } from './OverlapWarning'
import { findConflicts } from './plannerTime'
import {
  SESSION_NOTES_MAX_LENGTH,
  SESSION_TITLE_MAX_LENGTH,
  startRepeating,
  validateSessionForm,
  valuesToRule,
  valuesToSessionInput,
  valuesToTimes,
  withDate,
  type SessionFormErrors,
  type SessionFormValues,
} from './sessionForm'

interface SessionFormModalProps {
  open: boolean
  onClose: () => void
  /** Set when editing; absent when adding. */
  session?: StudySession
  initialValues: SessionFormValues
  courses: Course[]
  courseLookup: CourseLookup
  items: PlannerItem[]
  /** All sessions, for the overlap warning. */
  sessions: StudySession[]
  /** The classes a time would overlap (D-039; checked even while classes are hidden). */
  classConflictsFor: (span: { start: Date; end: Date }) => ClassSpan[]
  /** The semester calendar's dates: holidays to skip and the default end of a repeating session (D-048). */
  events: AcademicEvent[]
  now: Date
  /**
   * Saves. `rule` is set when the session repeats (D-048). Should throw if saving fails, so the form
   * can show an error.
   */
  onSubmit: (input: NewStudySessionInput, rule: RepeatRule | null) => Promise<void>
}

/**
 * Add / Edit Study Session form. It is also the keyboard-friendly alternative to
 * drag and drop: date, start time and duration can all be changed here.
 * Remount it (with `key`) to start from fresh values each time it opens.
 */
export function SessionFormModal({
  open,
  onClose,
  session,
  initialValues,
  courses,
  courseLookup,
  items,
  sessions,
  classConflictsFor,
  events,
  now,
  onSubmit,
}: SessionFormModalProps) {
  const formId = useId()
  const startTimeId = useId()
  const weekdaysId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<SessionFormValues>(initialValues)
  /** The topic was typed by the student, so picking a material won't overwrite it. */
  const [titleEdited, setTitleEdited] = useState(Boolean(session))
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  const times = valuesToTimes(values)
  const repeating = values.repeat !== 'none'
  const limit = maxUntil(times?.start ?? now, events)
  const errors: SessionFormErrors = showErrors ? validateSessionForm(values, now, session, limit) : {}
  const rule = valuesToRule(values)
  // A repeating session: every occurrence is checked against classes and other sessions (D-048)
  const series = repeating && rule && times ? expandSeries(times, rule, events) : null
  const ownSeries = session?.repeat?.seriesId
  const seriesLines = series
    ? seriesConflictLines(
        seriesConflicts(series.occurrences, {
          sessions,
          courses,
          events,
          ignore: (other) => other.id === session?.id || (ownSeries !== undefined && other.repeat?.seriesId === ownSeries),
        }),
      )
    : []
  const conflicts = times && !repeating ? findConflicts({ id: session?.id, start: times.start, end: times.end }, sessions) : []
  const classConflicts = times && !repeating ? classConflictsFor(times) : []

  useEffect(() => {
    if (focusRequest === 0) return
    const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (invalid) invalid.focus()
    // The weekday chips are buttons: the first one takes focus when no day is chosen
    else if (document.getElementById(`${weekdaysId}-error`)) document.getElementById(weekdaysId)?.focus()
  }, [focusRequest, weekdaysId])

  const chooseRepeat = (repeat: SessionFormValues['repeat']) =>
    setValues((current) =>
      repeat === 'none' ? { ...current, repeat } : startRepeating({ ...current }, repeat, (first) => defaultUntil(first, events)),
    )
  const toggleDay = (day: Weekday) =>
    setValues((current) => ({
      ...current,
      weekdays: current.weekdays.includes(day) ? current.weekdays.filter((item) => item !== day) : [...current.weekdays, day],
    }))

  const set = <K extends keyof SessionFormValues>(key: K, value: SessionFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const courseItems = items.filter((item) => item.courseId === values.courseId).sort(compareItems)
  // A material's estimate split into sessions (D-041): "About 3 h: plan 2 sessions of 1.5 h"
  const selectedSplit = items.find((item) => item.key === values.itemKey)?.split?.text
  // When editing, the session's own link counts as "scheduled", so it isn't a duplicate
  const ownKey = session?.relatedTo ? refKey(session.relatedTo) : null
  const toSchedule = courseItems.filter((item) => item.scheduledCount === 0)
  const alreadyScheduled = courseItems.filter((item) => item.scheduledCount > 0)
  const linkMissing = ownKey !== null && values.itemKey === ownKey && !courseItems.some((item) => item.key === ownKey)

  const chooseCourse = (courseId: string) =>
    setValues((current) => {
      const keepItem = items.some((item) => item.key === current.itemKey && item.courseId === courseId)
      return { ...current, courseId, itemKey: keepItem ? current.itemKey : '' }
    })

  const chooseItem = (itemKey: string) => {
    const item = items.find((candidate) => candidate.key === itemKey)
    setValues((current) => ({
      ...current,
      itemKey,
      title: item && !titleEdited ? item.sessionTitle : current.title,
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowErrors(true)
    if (Object.keys(validateSessionForm(values, now, session, limit)).length > 0) {
      setFocusRequest((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit(valuesToSessionInput(values, items, session), repeating ? valuesToRule(values) : null)
    } catch {
      setSaveError('This session could not be saved. Please try again.')
    } finally {
      // On success the page closes the form, or keeps it open (e.g. the series scope dialog was cancelled)
      setSaving(false)
    }
  }

  const overlapping = conflicts.length > 0 || classConflicts.length > 0 || seriesLines.length > 0
  const submitLabel = overlapping
    ? session
      ? 'Save anyway'
      : repeating
        ? 'Create anyway'
        : 'Save anyway'
    : session
      ? 'Save changes'
      : repeating
        ? 'Add sessions'
        : 'Add session'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={session ? 'Edit study session' : 'Add study session'}
      description={session ? 'Change the topic, day, time or length.' : 'Plan when you’ll study a material or topic.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        {courses.length === 0 && <NoCoursesNote>You have no courses yet. Every study session belongs to a course.</NoCoursesNote>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Course"
            data-autofocus={!values.courseId || undefined}
            value={values.courseId}
            onChange={(event) => chooseCourse(event.target.value)}
            error={errors.courseId}
            required
          >
            <option value="" disabled>
              Choose a course
            </option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} · {course.title}
              </option>
            ))}
          </Select>

          <Select
            label="Study material (optional)"
            value={values.itemKey}
            onChange={(event) => chooseItem(event.target.value)}
            disabled={!values.courseId}
            hint={!values.courseId ? 'Choose a course first.' : selectedSplit}
          >
            <option value="">None: my own topic</option>
            {linkMissing && <option value={ownKey ?? ''}>Keep current link</option>}
            {toSchedule.length > 0 && (
              <optgroup label="To schedule">
                {toSchedule.map((item) => (
                  <option key={item.key} value={item.key}>
                    {PLANNER_ITEM_TYPE_LABEL[item.type]}: {item.title}
                  </option>
                ))}
              </optgroup>
            )}
            {alreadyScheduled.length > 0 && (
              <optgroup label="Already scheduled (adds another session)">
                {alreadyScheduled.map((item) => (
                  <option key={item.key} value={item.key}>
                    {PLANNER_ITEM_TYPE_LABEL[item.type]}: {item.title}
                    {item.key === ownKey ? ' (this session)' : ''}
                  </option>
                ))}
              </optgroup>
            )}
          </Select>
        </div>

        <Input
          label="Topic"
          data-autofocus={values.courseId ? true : undefined}
          value={values.title}
          onChange={(event) => {
            setTitleEdited(true)
            set('title', event.target.value)
          }}
          maxLength={SESSION_TITLE_MAX_LENGTH}
          placeholder="e.g. Review lecture notes on heaps"
          error={errors.title}
          required
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Date"
            type="date"
            value={values.date}
            onChange={(event) => {
              const date = event.target.value
              setValues((current) => withDate(current, date))
            }}
            error={errors.date}
            required
          />
          <Input
            id={startTimeId}
            label="Start time"
            type="time"
            step={300}
            value={values.startTime}
            onChange={(event) => set('startTime', event.target.value)}
            error={errors.startTime}
            required
          />
          <Select
            label="Duration"
            value={values.duration}
            onChange={(event) => set('duration', event.target.value)}
            error={errors.duration}
            required
          >
            {DURATION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-4 rounded-control border border-line p-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Repeat" value={values.repeat} onChange={(event) => chooseRepeat(event.target.value as SessionFormValues['repeat'])}>
              {/* A series stops by deleting the following sessions */}
              {!session?.repeat && <option value="none">Doesn’t repeat</option>}
              <option value="1">Every week</option>
              <option value="2">Every 2 weeks</option>
            </Select>
            {repeating && (
              <Input
                label="Until"
                type="date"
                min={values.date || undefined}
                max={limit}
                value={values.until}
                onChange={(event) => set('until', event.target.value)}
                error={errors.until}
                required
              />
            )}
          </div>
          {repeating && (
            <>
              <fieldset aria-describedby={errors.weekdays ? `${weekdaysId}-error` : undefined}>
                <legend className="mb-1.5 text-sm font-medium text-ink">Repeat on</legend>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {orderedWeekdays().map((day, index) => (
                    <ToggleChip
                      key={day}
                      id={index === 0 ? weekdaysId : undefined}
                      pressed={values.weekdays.includes(day)}
                      onToggle={() => toggleDay(day)}
                      label={WEEKDAY_LABEL[day].short}
                      ariaLabel={WEEKDAY_LABEL[day].long}
                      invalid={Boolean(errors.weekdays)}
                    />
                  ))}
                </div>
                {errors.weekdays && (
                  <p id={`${weekdaysId}-error`} className="mt-1.5 text-sm text-danger">
                    {errors.weekdays}
                  </p>
                )}
              </fieldset>
              <Switch
                className="py-0"
                label="Skip holidays and breaks"
                description={events.length > 0 ? 'From your semester calendar.' : 'Import your semester calendar so Scholara knows them.'}
                checked={values.skipNoClassDays}
                onChange={(checked) => set('skipNoClassDays', checked)}
              />
              <p className="flex items-start gap-2 text-sm text-ink-muted" aria-live="polite">
                <Repeat aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>
                  {rule ? `${seriesText(rule)}: ` : ''}
                  {series ? seriesSummaryText(series.occurrences, series.skipped) : 'Choose the days and the last day.'}
                  {session?.repeat && ' To stop repeating, delete the following sessions.'}
                </span>
              </p>
            </>
          )}
        </div>

        {seriesLines.length > 0 && (
          <div role="alert" className="rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">
            {seriesLines.map((line) => (
              <p key={line} className="flex items-start gap-2 font-medium">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {line}
              </p>
            ))}
            <p className="mt-1 pl-6">
              Every session will be kept.{' '}
              <button
                type="button"
                onClick={() => document.getElementById(startTimeId)?.focus()}
                className="font-medium underline underline-offset-2 hover:no-underline"
              >
                Change time
              </button>{' '}
              or choose “{session ? 'Save anyway' : 'Create anyway'}”.
            </p>
          </div>
        )}

        <OverlapWarning lead="This time overlaps" sessions={conflicts} classes={classConflicts} courses={courseLookup} live>
          {conflicts.length > 0 ? 'Both sessions will be kept.' : 'The class stays in your timetable.'} Pick another time, or
          choose “Save anyway”.
        </OverlapWarning>

        <Textarea
          label="Notes (optional)"
          rows={3}
          value={values.notes}
          onChange={(event) => set('notes', event.target.value)}
          maxLength={SESSION_NOTES_MAX_LENGTH}
          placeholder="e.g. Focus on sift-down and build-heap"
          error={errors.notes}
        />

        {saveError && (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {saveError}
          </p>
        )}
      </form>
    </Modal>
  )
}
