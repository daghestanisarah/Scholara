import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import type { ClassSpan } from '@/lib/timetable'
import type { NewStudySessionInput } from '@/services/studySessionService'
import type { Course, StudySession } from '@/types'
import type { CourseLookup } from '@/lib/courses'
import { DURATION_OPTIONS } from '@/lib/sessions'
import { compareItems, PLANNER_ITEM_TYPE_LABEL, refKey, type PlannerItem } from './plannerSelectors'
import { OverlapWarning } from './OverlapWarning'
import { findConflicts } from './plannerTime'
import {
  SESSION_NOTES_MAX_LENGTH,
  SESSION_TITLE_MAX_LENGTH,
  validateSessionForm,
  valuesToSessionInput,
  valuesToTimes,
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
  now: Date
  /** Saves. Should throw if saving fails, so the form can show an error. */
  onSubmit: (input: NewStudySessionInput) => Promise<void>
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
  now,
  onSubmit,
}: SessionFormModalProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<SessionFormValues>(initialValues)
  /** The topic was typed by the student, so picking a material won't overwrite it. */
  const [titleEdited, setTitleEdited] = useState(Boolean(session))
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  const errors: SessionFormErrors = showErrors ? validateSessionForm(values, now, session) : {}
  const times = valuesToTimes(values)
  const conflicts = times ? findConflicts({ id: session?.id, start: times.start, end: times.end }, sessions) : []
  const classConflicts = times ? classConflictsFor(times) : []

  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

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
    if (Object.keys(validateSessionForm(values, now, session)).length > 0) {
      setFocusRequest((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit(valuesToSessionInput(values, items, session))
    } catch {
      setSaveError('This session could not be saved. Please try again.')
      setSaving(false)
    }
  }

  const submitLabel = conflicts.length > 0 || classConflicts.length > 0 ? 'Save anyway' : session ? 'Save changes' : 'Add session'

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
            onChange={(event) => set('date', event.target.value)}
            error={errors.date}
            required
          />
          <Input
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
