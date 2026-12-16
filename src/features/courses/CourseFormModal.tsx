import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Check, Info, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { COURSE_COLORS, COURSE_LIMITS, isMoodleCourse, MOODLE_COURSE_LOCKED, type CourseInput } from '@/lib/courses'
import { WEEKDAY_LABEL, WEEKDAYS } from '@/lib/studyTimes'
import { CLASS_TYPE_LABEL } from '@/lib/timetable'
import type { ClassMeetingType, Course, Weekday } from '@/types'
import {
  courseToValues,
  emptyCourseValues,
  emptyMeeting,
  hasCourseErrors,
  toCourseInput,
  validateCourse,
  type CourseField,
  type CourseFormValues,
  type MeetingValues,
} from './courseForm'

const CLASS_TYPES = Object.keys(CLASS_TYPE_LABEL) as ClassMeetingType[]

interface CourseFormModalProps {
  open: boolean
  onClose: () => void
  /** The student's courses (for the default colour and the "already have" check). */
  courses: Course[]
  /** The course to edit; absent = adding one. */
  course?: Course
  /** Saves; should throw if saving fails (the form then stays open with the values). */
  onSubmit: (input: CourseInput) => Promise<void>
}

/**
 * Add course / Edit course (D-059): code, title, instructor, credits, colour, description and the
 * weekly class times. A Moodle course only lets the colour and class times change (D-030).
 * Remount with `key` to start from fresh values.
 */
export function CourseFormModal({ open, onClose, courses, course, onSubmit }: CourseFormModalProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<CourseFormValues>(() => (course ? courseToValues(course) : emptyCourseValues(courses)))
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)
  const locked = course ? isMoodleCourse(course) : false

  const otherCodes = courses.filter((other) => other.id !== course?.id).map((other) => other.code)
  const errors = showErrors ? validateCourse(values, otherCodes) : { fields: {}, meetings: {} }

  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  const set = <K extends keyof CourseFormValues>(key: K, value: CourseFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))
  const setMeeting = (key: string, changes: Partial<MeetingValues>) =>
    set(
      'meetings',
      values.meetings.map((meeting) => (meeting.key === key ? { ...meeting, ...changes } : meeting)),
    )

  const addMeeting = () => {
    const last = values.meetings.at(-1)
    // A new row starts like the last one (often the same times on another day)
    set('meetings', [...values.meetings, last ? { ...last, key: emptyMeeting().key } : emptyMeeting()])
    requestAnimationFrame(() =>
      formRef.current?.querySelector<HTMLElement>('[data-meeting-row]:last-of-type select')?.focus(),
    )
  }
  const removeMeeting = (key: string) => set('meetings', values.meetings.filter((meeting) => meeting.key !== key))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowErrors(true)
    if (hasCourseErrors(validateCourse(values, otherCodes))) {
      setFocusRequest((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit(toCourseInput(values))
    } catch (caught) {
      setSaveError(caught instanceof Error && caught.message === MOODLE_COURSE_LOCKED ? caught.message : 'This course could not be saved. Please try again.')
      setSaving(false)
    }
  }

  const text = (field: CourseField, label: string, extra: { maxLength: number; placeholder?: string; autoFocus?: boolean }) => (
    <Input
      label={label}
      value={values[field]}
      onChange={(event) => set(field, event.target.value)}
      error={errors.fields[field]}
      disabled={locked}
      maxLength={extra.maxLength}
      placeholder={extra.placeholder}
      data-autofocus={extra.autoFocus || undefined}
    />
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={course ? `Edit ${course.code}` : 'Add course'}
      description={course ? undefined : 'A course you take this semester. You can add its class times now or later.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            {course ? 'Save changes' : 'Add course'}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-5">
        {locked && (
          <p className="flex items-start gap-2 rounded-control bg-primary-50 px-3 py-2 text-xs text-primary-700">
            <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            From Moodle. Only the colour and class times can be changed here.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
          {text('code', 'Course code', { maxLength: COURSE_LIMITS.code, placeholder: 'e.g. CS301', autoFocus: !locked })}
          {text('title', 'Title', { maxLength: COURSE_LIMITS.title, placeholder: 'e.g. Data Structures and Algorithms' })}
        </div>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,10rem)]">
          {text('instructor', 'Instructor (optional)', { maxLength: COURSE_LIMITS.instructor })}
          <Input
            label="Credits"
            type="number"
            inputMode="numeric"
            min={COURSE_LIMITS.minCredits}
            max={COURSE_LIMITS.maxCredits}
            step={1}
            value={values.credits}
            onChange={(event) => set('credits', event.target.value)}
            error={errors.fields.credits}
            disabled={locked}
          />
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {COURSE_COLORS.map(({ value, label }) => {
              const checked = values.color === value
              return (
                <label
                  key={value}
                  className={cn(
                    'relative flex size-10 cursor-pointer items-center justify-center rounded-full border-2 transition-colors',
                    'has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary-100',
                    checked ? 'border-ink' : 'border-transparent hover:border-line-strong',
                  )}
                >
                  <input
                    type="radio"
                    name="course-color"
                    value={value}
                    checked={checked}
                    onChange={() => set('color', value)}
                    className="sr-only"
                    data-autofocus={locked && checked ? true : undefined}
                  />
                  <span aria-hidden="true" className={cn('flex size-7 items-center justify-center rounded-full', COURSE_ACCENT[value].line)}>
                    {checked && <Check className="size-4 text-surface" />}
                  </span>
                  <span className="sr-only">{label}</span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <Textarea
          label="Description (optional)"
          rows={3}
          value={values.description}
          onChange={(event) => set('description', event.target.value)}
          error={errors.fields.description}
          disabled={locked}
          maxLength={COURSE_LIMITS.description}
        />

        <fieldset>
          <legend className="mb-1 text-sm font-medium text-ink">Class times</legend>
          <p className="mb-3 text-xs text-ink-muted">
            Your weekly lectures, labs and tutorials. The planner shows them and plans study around them.
          </p>
          {values.meetings.length > 0 && (
            <ul className="mb-3 space-y-3">
              {values.meetings.map((meeting, index) => (
                <MeetingRow
                  key={meeting.key}
                  meeting={meeting}
                  number={index + 1}
                  error={errors.meetings[meeting.key]}
                  onChange={(changes) => setMeeting(meeting.key, changes)}
                  onRemove={() => removeMeeting(meeting.key)}
                />
              ))}
            </ul>
          )}
          <Button variant="secondary" size="sm" icon={Plus} onClick={addMeeting}>
            Add class time
          </Button>
        </fieldset>

        {saveError && (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {saveError}
          </p>
        )}
      </form>
    </Modal>
  )
}

interface MeetingRowProps {
  meeting: MeetingValues
  number: number
  error?: string
  onChange: (changes: Partial<MeetingValues>) => void
  onRemove: () => void
}

/** One weekly class: day, start–end, type, room; stacks on phones. */
function MeetingRow({ meeting, number, error, onChange, onRemove }: MeetingRowProps) {
  const errorId = useId()
  return (
    <li data-meeting-row className="rounded-control border border-line p-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,8rem)_minmax(0,6.5rem)_minmax(0,6.5rem)_minmax(0,7rem)_minmax(0,1fr)_auto] sm:items-end">
        <Select
          label={`Class ${number}: day`}
          value={meeting.day}
          onChange={(event) => onChange({ day: event.target.value as Weekday })}
        >
          {WEEKDAYS.map((day) => (
            <option key={day} value={day}>
              {WEEKDAY_LABEL[day].long}
            </option>
          ))}
        </Select>
        <Select
          label="Type"
          value={meeting.type}
          onChange={(event) => onChange({ type: event.target.value as ClassMeetingType })}
          className="sm:order-4"
        >
          {CLASS_TYPES.map((type) => (
            <option key={type} value={type}>
              {CLASS_TYPE_LABEL[type]}
            </option>
          ))}
        </Select>
        <Input
          label="Starts"
          type="time"
          value={meeting.startTime}
          onChange={(event) => onChange({ startTime: event.target.value })}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="sm:order-2"
        />
        <Input
          label="Ends"
          type="time"
          value={meeting.endTime}
          onChange={(event) => onChange({ endTime: event.target.value })}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="sm:order-3"
        />
        <Input
          label="Room (optional)"
          value={meeting.location}
          onChange={(event) => onChange({ location: event.target.value })}
          maxLength={100}
          className="col-span-2 sm:order-5 sm:col-span-1"
        />
        <Button
          variant="ghost"
          icon={Trash2}
          aria-label={`Remove class ${number}`}
          onClick={onRemove}
          className="col-span-2 justify-self-end sm:order-6 sm:col-span-1"
        />
      </div>
      {error && (
        <p id={errorId} className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
    </li>
  )
}
