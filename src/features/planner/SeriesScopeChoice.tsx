import { useId } from 'react'
import { Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import { scopeCount, scopeNotes, type SeriesScope } from '@/lib/sessionSeries'
import type { StudySession } from '@/types'

const SCOPE_LABEL: Record<SeriesScope, string> = {
  this: 'This session',
  following: 'This and following sessions',
  all: 'All sessions in the series',
}

interface SeriesScopeChoiceProps {
  /** The occurrence that was opened. */
  session: StudySession
  sessions: StudySession[]
  action: 'edit' | 'delete'
  value: SeriesScope
  onChange: (scope: SeriesScope) => void
  /** "This session" is left out when the repeat rule changed (a rule belongs to the series). */
  allowThis?: boolean
}

/** "This session / This and following / All in the series" as a radio group, with what each choice keeps (D-048). */
export function SeriesScopeChoice({ session, sessions, action, value, onChange, allowThis = true }: SeriesScopeChoiceProps) {
  const name = useId()
  const scopes: SeriesScope[] = allowThis ? ['this', 'following', 'all'] : ['following', 'all']
  const notes = scopeNotes(sessions, session, value, action)

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium text-ink">
        {action === 'edit' ? 'Apply the changes to' : 'Delete'}
      </legend>
      {scopes.map((scope) => {
        const count = scope === 'this' ? 1 : scopeCount(sessions, session, scope)
        return (
          <label
            key={scope}
            className={cn(
              'flex min-h-10 cursor-pointer items-center gap-3 rounded-control border px-3 py-2 text-sm transition-colors duration-150',
              value === scope ? 'border-primary-200 bg-primary-50 text-ink' : 'border-line bg-surface text-ink hover:border-line-strong',
            )}
          >
            <input
              type="radio"
              name={name}
              value={scope}
              checked={value === scope}
              onChange={() => onChange(scope)}
              className="size-4 shrink-0 accent-primary-600"
            />
            <span className="min-w-0 flex-1">{SCOPE_LABEL[scope]}</span>
            {scope !== 'this' && (
              <span className="text-xs text-ink-muted tabular-nums">
                {count === 1 ? '1 session' : `${count} sessions`}
              </span>
            )}
          </label>
        )
      })}
      <div aria-live="polite">
        {notes.map((note) => (
          <p key={note} className="flex items-start gap-2 pt-1 text-sm text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {note}
          </p>
        ))}
      </div>
    </fieldset>
  )
}
