import { useId, useRef, useState, type ChangeEvent } from 'react'
import { Trash2, Upload } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import {
  AVATAR_ACCEPT,
  AVATAR_HINT,
  checkAvatarFile,
  cropToSquareDataUrl,
  hasImageSignature,
  readFileHeader,
} from '@/lib/avatarImage'
import { SETTINGS_ANCHOR } from '@/routes/paths'

interface ProfilePhotoProps {
  name: string
  photo?: string
  /** Saves the processed photo; shows its own toast and throws on failure. */
  onUpload: (dataUrl: string) => Promise<void>
  onRemove: () => Promise<void>
}

/**
 * Profile photo: preview, "Upload photo" and "Remove" (D-028). Applies immediately, separate from
 * the profile form's Save button. The upload button has the `settings-photo` anchor, so
 * "Change photo" in the profile menu lands on it.
 */
export function ProfilePhoto({ name, photo, onUpload, onRemove }: ProfilePhotoProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const hintId = useId()
  const errorId = useId()

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // so choosing the same file again still triggers a change
    if (!file) return

    const problem = checkAvatarFile(file)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    setBusy(true)
    try {
      if (!hasImageSignature(await readFileHeader(file), file.name)) {
        setError('This file isn’t a real JPG, PNG or WebP image. Choose another file.')
        return
      }
      let dataUrl: string
      try {
        dataUrl = await cropToSquareDataUrl(file)
      } catch {
        setError('This image couldn’t be read. Choose another file.')
        return
      }
      await onUpload(dataUrl)
    } catch {
      // Saving failed: the page's toast explains it
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mb-6 flex items-center gap-4">
      <Avatar name={name} src={photo} size="xl" className="ring-4 ring-primary-50" />
      <div className="min-w-0">
        <div className="flex flex-wrap gap-2">
          <Button
            id={SETTINGS_ANCHOR.photo}
            variant="secondary"
            size="sm"
            icon={Upload}
            loading={busy}
            aria-describedby={error ? `${hintId} ${errorId}` : hintId}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? 'Processing…' : 'Upload photo'}
          </Button>
          {photo && (
            <Button variant="danger-ghost" size="sm" icon={Trash2} disabled={busy} onClick={() => setConfirmRemove(true)}>
              Remove
            </Button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={AVATAR_ACCEPT}
          onChange={(event) => void handleFile(event)}
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
        />
        <p id={hintId} className="mt-2 text-xs text-ink-muted">
          {AVATAR_HINT}
        </p>
        {error && (
          <p id={errorId} role="alert" className="mt-1 text-xs text-danger">
            {error}
          </p>
        )}
      </div>

      <ConfirmModal
        open={confirmRemove}
        title="Remove your photo?"
        confirmLabel="Remove photo"
        confirmVariant="danger"
        onCancel={() => setConfirmRemove(false)}
        onConfirm={async () => {
          try {
            await onRemove()
          } catch {
            // The page's toast explains it
          }
          setConfirmRemove(false)
        }}
      >
        <p>Your initials will be shown instead. You can upload a new photo at any time.</p>
      </ConfirmModal>
    </div>
  )
}
