import { useState } from 'react'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import type { SeriesScope } from '@/lib/sessionSeries'
import type { StudySession } from '@/types'
import { SeriesScopeChoice } from './SeriesScopeChoice'

interface SeriesScopeModalProps {
  /** The occurrence being edited; undefined = closed. Key the modal by it, so the choice starts from the default. */
  session: StudySession | undefined
  sessions: StudySession[]
  /** False when the repeat rule changed, so "This session" isn't offered. */
  allowThis: boolean
  onCancel: () => void
  /** Should throw if saving fails (the dialog stays open). */
  onConfirm: (scope: SeriesScope) => Promise<void>
}

/** Asked after "Save changes" on an occurrence of a repeating session (D-048); opens over the form. */
export function SeriesScopeModal({ session, sessions, allowThis, onCancel, onConfirm }: SeriesScopeModalProps) {
  const [scope, setScope] = useState<SeriesScope>(allowThis ? 'this' : 'following')
  const [error, setError] = useState<string | null>(null)

  return (
    <ConfirmModal
      open={Boolean(session)}
      title="Edit a repeating session"
      confirmLabel="Save"
      onCancel={onCancel}
      onConfirm={async () => {
        setError(null)
        try {
          await onConfirm(scope)
        } catch {
          setError('The changes could not be saved. Please try again.')
        }
      }}
    >
      {session && (
        <SeriesScopeChoice session={session} sessions={sessions} action="edit" value={scope} onChange={setScope} allowThis={allowThis} />
      )}
      {error && (
        <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
    </ConfirmModal>
  )
}
