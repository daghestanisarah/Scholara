import { Link } from 'react-router-dom'
import { CalendarRange, FileUp, PencilLine, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { buttonClasses } from '@/components/ui/buttonClasses'
import { pluralize } from '@/lib/academics'
import { formatRelativeTime } from '@/lib/dates'
import { ROUTES, settingsPath, SETTINGS_ANCHOR } from '@/routes/paths'
import type { AcademicCalendar } from '@/types'
import { SettingsSection } from './SettingsSection'

interface CalendarSectionProps {
  calendar: AcademicCalendar | null
  /** From the profile, for a calendar saved before the semester was filled in. */
  semester: string
  now: Date
  onRemove: () => void
}

/** Where the import's and the dates form's Cancel return: back to this section. */
const IMPORT_STATE = { from: settingsPath(SETTINGS_ANCHOR.calendar) }

/** "calendar.pdf, uploaded 2 h ago" / "Uploaded yesterday" / "Added by you". */
function sourceText(calendar: AcademicCalendar, now: Date): string {
  if (!calendar.uploadedAt) return 'Added by you'
  const when = formatRelativeTime(calendar.uploadedAt, now)
  // "Just now", "5 min ago", "2 h ago", "Yesterday", "3 days ago" read as they are; a date gets "on"
  const relative = /^(\d|Just now|Yesterday)/.test(when)
  const uploaded = `uploaded ${relative ? when.toLowerCase() : `on ${when}`}`
  return calendar.fileName ? `${calendar.fileName}, ${uploaded}` : uploaded.charAt(0).toUpperCase() + uploaded.slice(1)
}

/** The semester calendar (D-037): what is saved, Replace (→ import), Edit dates (→ the dates form, D-070) and Remove; or Upload / Enter the dates when there is none. */
export function CalendarSection({ calendar, semester, now, onRemove }: CalendarSectionProps) {
  return (
    <SettingsSection
      id={SETTINGS_ANCHOR.calendar}
      title="Semester calendar"
      description="Your university’s important dates: exam periods, holidays, breaks and deadlines."
    >
      {calendar ? (
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-ink-muted">Semester</dt>
            <dd className="mt-1 text-sm text-ink">{calendar.semester || semester || 'Not set'}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Dates</dt>
            <dd className="mt-1 text-sm text-ink">{pluralize(calendar.events.length, 'date')}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Source</dt>
            <dd className="mt-1 truncate text-sm text-ink">{sourceText(calendar, now)}</dd>
          </div>
        </dl>
      ) : (
        <p className="text-sm text-ink-muted">
          No calendar yet. Upload it once, check the dates, and Scholara shows them in your Study Planner and Overview.
        </p>
      )}

      <div className="mt-5 flex flex-col gap-2 border-t border-line pt-5 sm:flex-row sm:flex-wrap">
        {calendar ? (
          <>
            <Link to={ROUTES.CALENDAR} className={buttonClasses({ variant: 'secondary' })}>
              <CalendarRange aria-hidden="true" className="size-4" />
              Open Semester calendar
            </Link>
            <Link to={ROUTES.CALENDAR_IMPORT} state={IMPORT_STATE} className={buttonClasses({ variant: 'ghost' })}>
              <FileUp aria-hidden="true" className="size-4" />
              Replace calendar
            </Link>
            <Link to={ROUTES.CALENDAR_DATES} state={IMPORT_STATE} className={buttonClasses({ variant: 'ghost' })}>
              <PencilLine aria-hidden="true" className="size-4" />
              Edit dates
            </Link>
            <Button variant="danger-ghost" icon={Trash2} onClick={onRemove}>
              Remove
            </Button>
          </>
        ) : (
          <>
            <Link to={ROUTES.CALENDAR_IMPORT} state={IMPORT_STATE} className={buttonClasses({ variant: 'primary' })}>
              <FileUp aria-hidden="true" className="size-4" />
              Upload semester calendar
            </Link>
            <Link to={ROUTES.CALENDAR_DATES} state={IMPORT_STATE} className={buttonClasses({ variant: 'ghost' })}>
              <PencilLine aria-hidden="true" className="size-4" />
              Enter the dates yourself
            </Link>
          </>
        )}
      </div>
    </SettingsSection>
  )
}
