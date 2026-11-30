import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { COMPLEXITY_LABEL } from '@/lib/academics'
import type { Complexity, Course } from '@/types'
import {
  DESCRIPTION_MAX_LENGTH,
  EMPTY_FORM,
  NEW_ITEM_TYPE_GROUPS,
  TITLE_MAX_LENGTH,
  toDateInputValue,
  toNewAssessmentInput,
  validateAssignmentForm,
  type AssignmentFormErrors,
  type AssignmentFormValues,
} from './assignmentForm'
import type { NewAssessmentInput } from './useAssignmentsData'

const COMPLEXITIES: Complexity[] = ['low', 'medium', 'high']

interface AddAssignmentModalProps {
  open: boolean
  onClose: () => void
  courses: Course[]
  now: Date
  /** Saves the item. Should throw if saving fails, so the form can show an error. */
  onSubmit: (input: NewAssessmentInput) => Promise<void>
}

/**
 * Form for adding an assignment, quiz or project. Errors appear after the first
 * submit attempt and then update as the student types. Remount it (with `key`)
 * to start with an empty form each time it opens.
 */
export function AddAssignmentModal({ open, onClose, courses, now, onSubmit }: AddAssignmentModalProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<AssignmentFormValues>(EMPTY_FORM)
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  const errors: AssignmentFormErrors = showErrors ? validateAssignmentForm(values, now) : {}

  // After a failed submit, move focus to the first field with an error
  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  const set = <K extends keyof AssignmentFormValues>(key: K, value: AssignmentFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowErrors(true)
    if (Object.keys(validateAssignmentForm(values, now)).length > 0) {
      setFocusRequest((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit(toNewAssessmentInput(values))
    } catch {
      setSaveError('This item could not be saved. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add assignment"
      description="Add coursework that isn’t in your list yet, e.g. work announced in class."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            Add assignment
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Title"
          data-autofocus
          value={values.title}
          onChange={(event) => set('title', event.target.value)}
          maxLength={TITLE_MAX_LENGTH}
          placeholder="e.g. Lab 7: Hash tables"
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
            hint="Exams come from your course timetable."
            required
          >
            <option value="" disabled>
              Choose a type
            </option>
            {NEW_ITEM_TYPE_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>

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
        </div>

        <Textarea
          label="Description (optional)"
          value={values.description}
          onChange={(event) => set('description', event.target.value)}
          maxLength={DESCRIPTION_MAX_LENGTH}
          placeholder="What needs to be done?"
          error={errors.description}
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
