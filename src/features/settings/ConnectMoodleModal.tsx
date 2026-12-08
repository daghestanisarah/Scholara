import { useState, type FormEvent } from 'react'
import { Info } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import type { ConnectMoodleInput } from '@/services/moodleService'
import { normalizeSiteUrl, validateConnectMoodle, type ConnectMoodleValues } from './settingsForm'

interface ConnectMoodleModalProps {
  open: boolean
  /** Prefills the site (kept from an earlier connection). */
  defaultSiteUrl?: string
  onClose: () => void
  /** Connects; a thrown error is shown in the dialog. */
  onSubmit: (input: ConnectMoodleInput) => Promise<void>
}

const FORM_ID = 'connect-moodle-form'

/** Site address + username (never a password). Mount with a new `key` each time it opens. */
export function ConnectMoodleModal({ open, defaultSiteUrl = '', onClose, onSubmit }: ConnectMoodleModalProps) {
  const [values, setValues] = useState<ConnectMoodleValues>({ siteUrl: defaultSiteUrl, username: '' })
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const errors = submitted ? validateConnectMoodle(values) : {}

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    const found = validateConnectMoodle(values)
    if (found.siteUrl || found.username) {
      document.getElementById(found.siteUrl ? 'moodle-site' : 'moodle-username')?.focus()
      return
    }
    setSaving(true)
    setFailure(null)
    try {
      await onSubmit({ siteUrl: normalizeSiteUrl(values.siteUrl), username: values.username.trim() })
    } catch {
      setFailure('Moodle could not be connected. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Connect Moodle"
      description="Link Scholara to your university’s Moodle."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} loading={saving}>
            Connect
          </Button>
        </>
      }
    >
      <p className="mb-5 flex items-start gap-2 rounded-control bg-primary-50 px-3 py-2 text-xs text-primary-700">
        <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
        <span>
          <span className="font-medium">Demo mode.</span> This only marks Moodle as connected in the demo. Scholara never
          asks for your Moodle password: a real connection will use a secure sign-in on your university’s site.
        </span>
      </p>
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          id="moodle-site"
          label="Moodle site address"
          value={values.siteUrl}
          onChange={(event) => setValues((current) => ({ ...current, siteUrl: event.target.value }))}
          error={errors.siteUrl}
          hint="For example moodle.university.edu"
          inputMode="url"
          autoComplete="url"
          data-autofocus
        />
        <Input
          id="moodle-username"
          label="Moodle username"
          value={values.username}
          onChange={(event) => setValues((current) => ({ ...current, username: event.target.value }))}
          error={errors.username}
          autoComplete="username"
        />
        {failure && (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {failure}
          </p>
        )}
      </form>
    </Modal>
  )
}
