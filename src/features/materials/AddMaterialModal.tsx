import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { FileUp, Info, X } from 'lucide-react'
import { NoCoursesNote } from '@/components/course/NoCoursesNote'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'
import {
  ACCEPTED_FILES_TEXT,
  checkUploadFile,
  FileRefusedError,
  fileTypeFromName,
  formatBytes,
  MAX_UPLOAD_MB,
  titleFromFileName,
  UPLOAD_ACCEPT,
} from '@/lib/materialFiles'
import { FILES_ARE_STORED } from '@/services/courseMaterialService'
import type { Course, CourseMaterial, ID, MaterialType } from '@/types'
import { MATERIAL_TYPE_LABEL } from '@/lib/labels'
import { formatNumber } from '@/lib/numbers'
import { normalizeUrl } from '@/lib/validation'
import { MATERIAL_FORMAT_ICON, MATERIAL_FORMAT_LABEL } from '@/lib/materials'
import { categoryForFile, emptyAddValues, MATERIAL_TITLE_MAX_LENGTH, NOTE_MAX_LENGTH, URL_MAX_LENGTH, validateAddMaterial, type AddMaterialValues, type AddMode } from './materialForm'
import { MATERIAL_CATEGORIES } from './materialSelectors'
import type { useMaterialsData } from './useMaterialsData'

type Actions = Pick<ReturnType<typeof useMaterialsData>, 'uploadFile' | 'addLink' | 'addNote'>

const MODE_OPTIONS: { value: AddMode; label: string }[] = [
  { value: 'file', label: 'Upload file' },
  { value: 'link', label: 'Add link' },
  { value: 'note', label: 'Write note' },
]

const SUBMIT_LABEL: Record<AddMode, string> = { file: 'Upload', link: 'Add link', note: 'Save note' }

interface AddMaterialModalProps {
  open: boolean
  onClose: () => void
  courses: Course[]
  /** Preselected course (the course filter), or '' for none. */
  defaultCourseId: ID | ''
  actions: Actions
  /** Called with the saved material once saving has succeeded. */
  onAdded: (material: CourseMaterial) => void
}

/**
 * Upload a file, add an external link or write a personal note. Remount with `key` to start empty.
 * The dialog only closes after the service has saved the material; errors stay in the form.
 */
export function AddMaterialModal({ open, onClose, courses, defaultCourseId, actions, onAdded }: AddMaterialModalProps) {
  const formId = useId()
  const fileInputId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [values, setValues] = useState<AddMaterialValues>(() => emptyAddValues(defaultCourseId))
  /** Title the form filled in from the file name; replaced when another file is picked, unless the student edited it. */
  const [autoTitle, setAutoTitle] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  const allErrors = validateAddMaterial(values)
  // A picked file's problem shows at once (no need to press Upload first)
  const errors = showErrors ? allErrors : values.file && allErrors.file ? { file: allErrors.file } : {}

  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  const set = <K extends keyof AddMaterialValues>(key: K, value: AddMaterialValues[K]) => {
    setSaveError(null)
    setValues((current) => ({ ...current, [key]: value }))
  }

  const pickFile = (file: File | null) => {
    setSaveError(null)
    if (!file) {
      setValues({ ...values, file: null })
      return
    }
    const usable = checkUploadFile(file) === null
    // Suggest a title from the file name, unless the student typed their own
    const keepTitle = values.title.trim() !== '' && values.title !== autoTitle
    const suggested = titleFromFileName(file.name).slice(0, MATERIAL_TITLE_MAX_LENGTH)
    if (usable && !keepTitle) setAutoTitle(suggested)
    setValues({
      ...values,
      file,
      title: usable && !keepTitle ? suggested : values.title,
      type: usable ? categoryForFile(file.name) : values.type,
    })
  }

  const clearFile = () => {
    pickFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragOver(false)
    const files = event.dataTransfer.files
    if (files.length > 1) {
      setSaveError('Drop one file at a time.')
      return
    }
    if (files[0]) pickFile(files[0])
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowErrors(true)
    const { courseId, file } = values
    if (Object.keys(allErrors).length > 0 || !courseId) {
      setFocusRequest((count) => count + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      const title = values.title.trim()
      let saved: CourseMaterial
      if (values.mode === 'file' && file) saved = await actions.uploadFile({ courseId, title, type: values.type, file })
      else if (values.mode === 'link')
        saved = await actions.addLink({ courseId, title, type: values.type, url: normalizeUrl(values.url) ?? values.url })
      else saved = await actions.addNote({ courseId, title, body: values.body.trim() })
      onAdded(saved)
    } catch (cause) {
      setSaveError(
        cause instanceof FileRefusedError
          ? `${cause.message} Nothing was uploaded.`
          : 'This material could not be saved. Please try again.',
      )
      setSaving(false)
    }
  }

  const fileType = values.file ? fileTypeFromName(values.file.name) : null
  const FileIcon = fileType ? MATERIAL_FORMAT_ICON[fileType] : FileUp

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload material"
      description="Add a file, a link to an online resource, or your own notes to a course."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            {SUBMIT_LABEL[values.mode]}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        {courses.length === 0 && <NoCoursesNote>You have no courses yet. Every material belongs to a course.</NoCoursesNote>}
        <SegmentedControl
          label="What do you want to add?"
          options={MODE_OPTIONS}
          value={values.mode}
          onChange={(mode) => {
            setShowErrors(false)
            set('mode', mode)
          }}
          fullWidth
          disabled={saving}
        />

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

        {values.mode === 'file' && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">File</span>
            {values.file ? (
              <div
                className={cn(
                  'flex items-center gap-3 rounded-control border p-3',
                  errors.file ? 'border-danger bg-danger-soft' : 'border-line bg-canvas',
                )}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-surface text-ink-muted">
                  <FileIcon aria-hidden="true" className="size-4.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{values.file.name}</span>
                  <span className="block text-xs text-ink-muted tabular-nums">
                    {fileType ? `${MATERIAL_FORMAT_LABEL[fileType]} · ` : ''}
                    {formatBytes(values.file.size)}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={X}
                  aria-label={`Remove ${values.file.name}`}
                  onClick={clearFile}
                  disabled={saving}
                />
              </div>
            ) : (
              <label
                htmlFor={fileInputId}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={cn(
                  'flex cursor-pointer flex-col items-center gap-2 rounded-control border border-dashed px-4 py-6 text-center transition-colors',
                  'focus-within:border-primary-500 focus-within:ring-3 focus-within:ring-primary-100',
                  dragOver ? 'border-primary-500 bg-primary-50' : errors.file ? 'border-danger' : 'border-line-strong hover:bg-canvas',
                )}
              >
                <span className="flex size-10 items-center justify-center rounded-control bg-primary-50 text-primary-600">
                  <FileUp aria-hidden="true" className="size-5" />
                </span>
                <span className="text-sm font-medium text-ink">
                  <span className="text-primary-600">Choose a file</span> or drag it here
                </span>
                <span className="text-xs text-ink-muted">
                  {ACCEPTED_FILES_TEXT}, up to {MAX_UPLOAD_MB} MB
                </span>
              </label>
            )}
            {/* Kept in the DOM (visually hidden) so the label above opens it and keyboard users can focus it */}
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept={UPLOAD_ACCEPT}
              aria-invalid={errors.file ? true : undefined}
              aria-describedby={errors.file ? `${fileInputId}-message` : undefined}
              onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
              className="sr-only"
              disabled={saving}
            />
            {errors.file && (
              <p id={`${fileInputId}-message`} role="alert" className="text-xs text-danger">
                {errors.file}
              </p>
            )}
            {!FILES_ARE_STORED && (
              <p className="flex gap-1.5 text-xs text-ink-muted">
                <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
                Uploaded files are kept in this browser tab only for now. Reloading the page removes them.
              </p>
            )}
          </div>
        )}

        <Input
          label="Title"
          value={values.title}
          onChange={(event) => set('title', event.target.value)}
          maxLength={MATERIAL_TITLE_MAX_LENGTH}
          placeholder={
            values.mode === 'link'
              ? 'e.g. Dynamic programming explained (video)'
              : values.mode === 'note'
                ? 'e.g. Exam topics to review'
                : 'e.g. Week 11 lecture slides'
          }
          error={errors.title}
          required
        />

        {values.mode === 'link' && (
          <Input
            label="Web address"
            type="url"
            inputMode="url"
            value={values.url}
            onChange={(event) => set('url', event.target.value)}
            maxLength={URL_MAX_LENGTH}
            placeholder="https://"
            error={errors.url}
            required
          />
        )}

        {values.mode !== 'note' && (
          <Select
            label="Category"
            value={values.type}
            onChange={(event) => set('type', event.target.value as MaterialType)}
          >
            {MATERIAL_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {MATERIAL_TYPE_LABEL[category]}
              </option>
            ))}
          </Select>
        )}

        {values.mode === 'note' && (
          <Textarea
            label="Note"
            rows={8}
            value={values.body}
            onChange={(event) => set('body', event.target.value)}
            maxLength={NOTE_MAX_LENGTH}
            placeholder="Write your notes here…"
            hint={`${formatNumber(values.body.length, 0)} / ${formatNumber(NOTE_MAX_LENGTH, 0)} characters`}
            error={errors.body}
            required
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
