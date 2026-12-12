import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import type { Course } from '@/types'
import { eventFromForm, validateEventForm, type EventFormValues } from './calendarForm'
import type { EventChanges } from './useCalendarData'
import { EventFormFields } from './EventFormFields'

interface EventFormModalProps {
  open: boolean
  mode: 'add' | 'edit'
  /** Starting values (remount with `key` for fresh values each time). */
  initialValues: EventFormValues
  courses: Course[]
  weekOne: Date
  now: Date
  onClose: () => void
  /** Should throw if saving fails. */
  onSubmit: (changes: EventChanges) => Promise<void>
}

/** Add a date by hand, or edit one (name, type, how exact, dates, course, note). */
export function EventFormModal({ open, mode, initialValues, courses, weekOne, now, onClose, onSubmit }: EventFormModalProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState(initialValues)
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  const allErrors = validateEventForm(values)
  const errors = showErrors ? allErrors : {}

  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowErrors(true)
    if (Object.keys(allErrors).length > 0) {
      setFocusRequest((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit(eventFromForm(values, weekOne))
    } catch (error) {
      setSaveError(error instanceof Error && error.message ? error.message : 'This date could not be saved. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'add' ? 'Add a date' : 'Edit date'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            {mode === 'add' ? 'Add date' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        <EventFormFields
          idPrefix={`${formId}-event`}
          values={values}
          errors={errors}
          onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
          courses={courses}
          weekOne={weekOne}
          referenceDate={now}
          disabled={saving}
          showNote
          autoFocusTitle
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
