import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { NoCoursesNote } from '@/components/course/NoCoursesNote'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { COMPLEXITY_LABEL } from '@/lib/academics'
import { formatDuration } from '@/lib/dates'
import { DURATION_OPTIONS } from '@/lib/sessions'
import type { NewStudyTaskInput } from '@/services/studyTaskService'
import type { Course, ID, Priority, StudyTask } from '@/types'
import { SESSION_TITLE_MAX_LENGTH } from './sessionForm'

const PRIORITIES: Priority[] = ['low', 'medium', 'high']

interface TaskFormValues {
  courseId: ID | ''
  title: string
  /** Minutes as a string, '' = not set. */
  estimate: string
  priority: Priority | ''
}

interface CustomTaskModalProps {
  open: boolean
  onClose: () => void
  courses: Course[]
  /** The task to edit; absent = adding a new one (D-030). */
  task?: StudyTask
  /** Should throw if saving fails. */
  onSubmit: (input: NewStudyTaskInput) => Promise<void>
}

/**
 * Adds a custom study task to the "To Schedule" list, or edits one (`task`).
 * Remount with `key` to start from fresh values.
 */
export function CustomTaskModal({ open, onClose, courses, task, onSubmit }: CustomTaskModalProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<TaskFormValues>(() => ({
    courseId: task?.courseId ?? '',
    title: task?.title ?? '',
    estimate: task?.estimatedMinutes ? String(task.estimatedMinutes) : '',
    priority: task?.priority ?? '',
  }))
  // An estimate that isn't one of the usual lengths (e.g. set elsewhere) stays selectable
  const durationOptions =
    task?.estimatedMinutes && !DURATION_OPTIONS.some((option) => option.value === String(task.estimatedMinutes))
      ? [...DURATION_OPTIONS, { value: String(task.estimatedMinutes), label: formatDuration(task.estimatedMinutes) }]
      : DURATION_OPTIONS
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  const validate = (current: TaskFormValues) => {
    const errors: Partial<Record<keyof TaskFormValues, string>> = {}
    if (!current.courseId) errors.courseId = 'Choose a course.'
    const title = current.title.trim()
    if (!title) errors.title = 'Enter what you want to study.'
    else if (title.length > SESSION_TITLE_MAX_LENGTH) errors.title = `Keep it under ${SESSION_TITLE_MAX_LENGTH} characters.`
    return errors
  }
  const errors = showErrors ? validate(values) : {}

  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  const set = <K extends keyof TaskFormValues>(key: K, value: TaskFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowErrors(true)
    if (Object.keys(validate(values)).length > 0 || !values.courseId) {
      setFocusRequest((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit({
        courseId: values.courseId,
        title: values.title.trim(),
        estimatedMinutes: values.estimate ? Number(values.estimate) : undefined,
        priority: values.priority || undefined,
      })
    } catch {
      setSaveError('This task could not be saved. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit custom study task' : 'Add custom study task'}
      description={
        task
          ? undefined
          : 'Something to study that isn’t in your course materials, e.g. a textbook chapter or practice problems.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            {task ? 'Save changes' : 'Add task'}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        {courses.length === 0 && <NoCoursesNote>You have no courses yet. Every study task belongs to a course.</NoCoursesNote>}
        <Select
          label="Course"
          data-autofocus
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

        <Input
          label="Task"
          value={values.title}
          onChange={(event) => set('title', event.target.value)}
          maxLength={SESSION_TITLE_MAX_LENGTH}
          placeholder="e.g. Practice problems 4.1–4.12"
          error={errors.title}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Estimated time (optional)"
            value={values.estimate}
            onChange={(event) => set('estimate', event.target.value)}
          >
            <option value="">Not set</option>
            {durationOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            label="Priority (optional)"
            value={values.priority}
            onChange={(event) => set('priority', event.target.value as Priority | '')}
          >
            <option value="">Not set</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {COMPLEXITY_LABEL[priority]}
              </option>
            ))}
          </Select>
        </div>

        {saveError && (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {saveError}
          </p>
        )}
      </form>
    </Modal>
  )
}
