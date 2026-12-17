import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { NoCoursesNote } from '@/components/course/NoCoursesNote'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { COMPLEXITY_LABEL } from '@/lib/academics'
import { formatDuration, toDateInputValue } from '@/lib/dates'
import type { Complexity, Course } from '@/types'
import type { AssessmentListItem } from '@/lib/assessments'
import { DESCRIPTION_MAX_LENGTH, EMPTY_FORM, ESTIMATE_MAX_HOURS, ESTIMATE_MIN_HOURS, EXAM_DURATIONS, ITEM_KIND_LABEL, itemKind, LOCATION_MAX_LENGTH, NEW_ITEM_TYPE_GROUPS, TITLE_MAX_LENGTH, toAssessmentChanges, toAssessmentInput, validateAssignmentForm, valuesFromItem, type AssignmentFormErrors, type AssignmentFormValues } from './assignmentForm'
import type { AssessmentChanges } from './useAssignmentsData'

const COMPLEXITIES: Complexity[] = ['low', 'medium', 'high']

interface AssignmentFormModalProps {
  open: boolean
  onClose: () => void
  courses: Course[]
  now: Date
  /** The item to edit; absent = adding a new one. */
  item?: AssessmentListItem
  /** Saves the item. Should throw if saving fails, so the form can show an error. */
  onSubmit: (input: AssessmentChanges) => Promise<void>
}

/**
 * Form for adding or editing an assignment, project or exam. The fields follow the type:
 * assignments and projects have a due date, complexity, estimate and description; exams have a
 * date and start time, duration, location and topics. When editing, the kind can't change, and the
 * grade can be entered: for an exam once it is over (D-066).
 * Errors appear after the first submit attempt and then update as the student types.
 * Remount it (with `key`) to start from fresh values each time it opens.
 */
export function AssignmentFormModal({ open, onClose, courses, now, item, onSubmit }: AssignmentFormModalProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [original] = useState(() => (item ? valuesFromItem(item) : undefined))
  const [values, setValues] = useState<AssignmentFormValues>(() => original ?? EMPTY_FORM)
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  const editing = original !== undefined
  const lockedKind = original?.type ? itemKind(original.type) : null
  const kind = values.type ? itemKind(values.type) : null
  const isExam = kind === 'exam'
  // An exam that is over shows as completed (`toAssessmentItems`), so the form follows the same rule
  const canGrade = item !== undefined && (item.source.kind !== 'exam' || item.status === 'completed')
  const validate = () => validateAssignmentForm(values, { now, original })
  const errors: AssignmentFormErrors = showErrors ? validate() : {}

  // After a failed submit, move focus to the first field with an error
  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  const set = <K extends keyof AssignmentFormValues>(key: K, value: AssignmentFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowErrors(true)
    if (Object.keys(validate()).length > 0) {
      setFocusRequest((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit(item ? toAssessmentChanges(values) : toAssessmentInput(values))
    } catch {
      setSaveError('This item could not be saved. Please try again.')
      setSaving(false)
    }
  }

  const durations =
    values.duration && !EXAM_DURATIONS.includes(Number(values.duration))
      ? [...EXAM_DURATIONS, Number(values.duration)].sort((a, b) => a - b)
      : EXAM_DURATIONS

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing && lockedKind ? `Edit ${ITEM_KIND_LABEL[lockedKind]}` : 'Add assignment'}
      description={editing ? undefined : 'Add coursework or an exam that isn’t in your list yet, e.g. one announced in class.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            {editing ? 'Save changes' : 'Add assignment'}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        {courses.length === 0 && <NoCoursesNote>You have no courses yet. Every assignment, project and exam belongs to a course.</NoCoursesNote>}
        <Input
          label="Title"
          data-autofocus
          value={values.title}
          onChange={(event) => set('title', event.target.value)}
          maxLength={TITLE_MAX_LENGTH}
          placeholder={isExam ? 'e.g. Quiz 3: Transactions' : 'e.g. Lab 7: Hash tables'}
          error={errors.title}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Course"
            value={values.courseId}
            onChange={(event) => set('courseId', event.target.value)}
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
            label="Type"
            value={values.type}
            onChange={(event) => set('type', event.target.value as AssignmentFormValues['type'])}
            error={errors.type}
            hint={lockedKind ? 'The kind (assignment, project or exam) can’t be changed after adding.' : undefined}
            required
          >
            <option value="" disabled>
              Choose a type
            </option>
            {NEW_ITEM_TYPE_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={lockedKind !== null && itemKind(option.value) !== lockedKind}
                  >
                    {option.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>

          {isExam ? (
            <>
              <Input
                label="Date"
                type="date"
                value={values.dueDate}
                min={toDateInputValue(now)}
                onChange={(event) => set('dueDate', event.target.value)}
                error={errors.dueDate}
                required
              />
              <Input
                label="Start time"
                type="time"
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
                <option value="" disabled>
                  Choose a duration
                </option>
                {durations.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {formatDuration(minutes)}
                  </option>
                ))}
              </Select>
              <Input
                label="Location (optional)"
                value={values.location}
                onChange={(event) => set('location', event.target.value)}
                maxLength={LOCATION_MAX_LENGTH}
                placeholder="e.g. Hall B-204"
                error={errors.location}
              />
            </>
          ) : (
            <>
              <Input
                label="Due date"
                type="date"
                value={values.dueDate}
                min={toDateInputValue(now)}
                onChange={(event) => set('dueDate', event.target.value)}
                error={errors.dueDate}
                hint="Due at 23:59 on this day."
                required
              />
              <Select
                label="Complexity"
                value={values.complexity}
                onChange={(event) => set('complexity', event.target.value as AssignmentFormValues['complexity'])}
                error={errors.complexity}
                required
              >
                <option value="" disabled>
                  Choose complexity
                </option>
                {COMPLEXITIES.map((complexity) => (
                  <option key={complexity} value={complexity}>
                    {COMPLEXITY_LABEL[complexity]}
                  </option>
                ))}
              </Select>
              <Input
                label="Estimated hours (optional)"
                type="number"
                inputMode="decimal"
                min={ESTIMATE_MIN_HOURS}
                max={ESTIMATE_MAX_HOURS}
                step={0.5}
                value={values.estimatedHours}
                onChange={(event) => set('estimatedHours', event.target.value)}
                placeholder="e.g. 4"
                hint="Used as the session length in the Study Planner."
                error={errors.estimatedHours}
              />
            </>
          )}

          <Input
            label="Weight (% of course grade, optional)"
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step="any"
            value={values.weight}
            onChange={(event) => set('weight', event.target.value)}
            placeholder="e.g. 10"
            error={errors.weight}
          />

          {canGrade && (
            <div className="grid grid-cols-2 gap-4 sm:col-span-2">
              <Input
                label="Grade (optional)"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={values.grade}
                onChange={(event) => set('grade', event.target.value)}
                placeholder="e.g. 17.5"
                hint={isExam ? undefined : 'Marks the work as graded.'}
                error={errors.grade}
              />
              <Input
                label="Out of"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={values.maxGrade}
                onChange={(event) => set('maxGrade', event.target.value)}
                placeholder="e.g. 20"
                error={errors.maxGrade}
              />
            </div>
          )}
        </div>

        {isExam ? (
          <Textarea
            label="Topics (optional)"
            value={values.topics}
            onChange={(event) => set('topics', event.target.value)}
            rows={4}
            placeholder={'One topic per line, e.g.\nSQL joins\nNormalization'}
            hint="One topic per line."
            error={errors.topics}
          />
        ) : (
          <Textarea
            label="Description (optional)"
            value={values.description}
            onChange={(event) => set('description', event.target.value)}
            maxLength={DESCRIPTION_MAX_LENGTH}
            placeholder="What needs to be done?"
            error={errors.description}
          />
        )}

        {saveError && (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {saveError}
          </p>
        )}
      </form>
    </Modal>
  )
}
