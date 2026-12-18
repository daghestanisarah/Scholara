import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import type { MaterialChanges } from '@/services/courseMaterialService'
import type { CourseMaterial } from '@/types'
import { formatNumber } from '@/lib/numbers'
import { normalizeUrl } from '@/lib/validation'
import { MATERIAL_TITLE_MAX_LENGTH, NOTE_MAX_LENGTH, URL_MAX_LENGTH, validateNoteBody, validateTitle, validateUrl } from './materialForm'

const TITLE: Record<CourseMaterial['kind'], string> = { file: 'Rename material', link: 'Edit link', note: 'Edit note' }

interface EditMaterialModalProps {
  /** The material being edited; the dialog is open while it is set. */
  material: CourseMaterial | undefined
  onClose: () => void
  /** Should throw if saving fails. */
  onSubmit: (changes: MaterialChanges) => Promise<void>
}

/** Rename a file, or edit a link (title + address) or a note (title + text). Remount with `key` per material. */
export function EditMaterialModal({ material, onClose, onSubmit }: EditMaterialModalProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [title, setTitle] = useState(material?.title ?? '')
  const [url, setUrl] = useState(material?.kind === 'link' ? material.url : '')
  const [body, setBody] = useState(material?.kind === 'note' ? material.body : '')
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  const allErrors = {
    title: validateTitle(title),
    url: material?.kind === 'link' ? validateUrl(url) : undefined,
    body: material?.kind === 'note' ? validateNoteBody(body) : undefined,
  }
  const errors: Partial<typeof allErrors> = showErrors ? allErrors : {}

  useEffect(() => {
    if (focusRequest > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!material) return
    setShowErrors(true)
    if (allErrors.title || allErrors.url || allErrors.body) {
      setFocusRequest((count) => count + 1)
      return
    }
    const changes: MaterialChanges = { title: title.trim() }
    if (material.kind === 'link') changes.url = normalizeUrl(url) ?? url
    if (material.kind === 'note') changes.body = body.trim()
    setSaving(true)
    setSaveError(null)
    try {
      await onSubmit(changes)
    } catch {
      setSaveError('Your changes could not be saved. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      open={material !== undefined}
      onClose={onClose}
      title={material ? TITLE[material.kind] : ''}
      size={material?.kind === 'note' ? 'lg' : 'md'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Title"
          data-autofocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={MATERIAL_TITLE_MAX_LENGTH}
          hint={material?.kind === 'file' ? `File: ${material.fileName}` : undefined}
          error={errors.title}
          required
        />
        {material?.kind === 'link' && (
          <Input
            label="Web address"
            type="url"
            inputMode="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            maxLength={URL_MAX_LENGTH}
            error={errors.url}
            required
          />
        )}
        {material?.kind === 'note' && (
          <Textarea
            label="Note"
            rows={10}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={NOTE_MAX_LENGTH}
            hint={`${formatNumber(body.length, 0)} / ${formatNumber(NOTE_MAX_LENGTH, 0)} characters`}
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
