import { useState, type ReactNode } from 'react'
import { CalendarClock, CircleCheck, Pencil, RotateCcw, Trash2, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { TextLink } from '@/components/ui/TextLink'
import { SESSION_TYPE_LABEL, sessionStatusBadge } from '@/features/courseDetail/courseDetailSelectors'
import type { CourseLookup } from '@/features/overview/overviewSelectors'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDuration, formatLongDate, formatShortDate, formatTime } from '@/lib/dates'
import { courseDetailPath } from '@/routes/paths'
import type { StudySession } from '@/types'
import { PLANNER_ITEM_TYPE_LABEL, type PlannerItem } from './plannerSelectors'
import { durationMinutes } from './plannerTime'

interface SessionDetailsModalProps {
  /** The session to show; undefined = closed. */
  session: StudySession | undefined
  courses: CourseLookup
  /** The material/task the session is linked to, if it is still in the list. */
  linkedItem: PlannerItem | undefined
  conflicts: StudySession[]
  now: Date
  onClose: () => void
  onEdit: (session: StudySession) => void
  onToggleCompleted: (session: StudySession) => Promise<void>
  /** Should throw if deleting fails. */
  onDelete: (session: StudySession) => Promise<void>
}

/** Details of one session with its actions: complete, edit (incl. date/time), delete (with confirmation). */
export function SessionDetailsModal({
  session,
  courses,
  linkedItem,
  conflicts,
  now,
  onClose,
  onEdit,
  onToggleCompleted,
  onDelete,
}: SessionDetailsModalProps) {
  return (
    <Modal open={Boolean(session)} onClose={onClose} title={session?.title ?? ''} description={session ? 'Study session' : undefined}>
      {session && (
        // Keyed so the delete confirmation resets when another session opens
        <DetailsBody
          key={session.id}
          session={session}
          courses={courses}
          linkedItem={linkedItem}
          conflicts={conflicts}
          now={now}
          onEdit={onEdit}
          onToggleCompleted={onToggleCompleted}
          onDelete={onDelete}
        />
      )}
    </Modal>
  )
}

function DetailsBody({
  session,
  courses,
  linkedItem,
  conflicts,
  now,
  onEdit,
  onToggleCompleted,
  onDelete,
}: Omit<SessionDetailsModalProps, 'session' | 'onClose'> & { session: StudySession }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [busy, setBusy] = useState<'complete' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const course = courses.get(session.courseId)
  const status = sessionStatusBadge(session, now)
  const completed = session.status === 'completed'
  const missed = session.status === 'missed'

  const run = async (kind: 'complete' | 'delete', action: () => Promise<void>, message: string) => {
    setBusy(kind)
    setError(null)
    try {
      await action()
    } catch {
      setError(message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-5">
      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail label="Course">
          {course ? (
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', COURSE_ACCENT[course.color].line)} />
              <TextLink to={courseDetailPath(course.id)}>{`${course.code} · ${course.title}`}</TextLink>
            </span>
          ) : (
            'Unknown course'
          )}
        </Detail>
        <Detail label="Status">
          <Badge tone={status.tone}>{status.label}</Badge>
        </Detail>
        <Detail label="Date">{formatLongDate(session.start)}</Detail>
        <Detail label="Time">
          <span className="tabular-nums">
            {formatTime(session.start)}–{formatTime(session.end)} · {formatDuration(durationMinutes(session))}
          </span>
        </Detail>
        <Detail label="Type">{SESSION_TYPE_LABEL[session.type]}</Detail>
        {linkedItem && (
          <Detail label="Studying">
            {PLANNER_ITEM_TYPE_LABEL[linkedItem.type]}: {linkedItem.title}
          </Detail>
        )}
      </dl>

      {session.notes && (
        <div>
          <p className="text-xs font-medium text-ink-muted">Notes</p>
          <p className="mt-1 whitespace-pre-line text-ink">{session.notes}</p>
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
            Overlaps {conflicts.length === 1 ? 'another session' : `${conflicts.length} sessions`}
          </p>
          <ul className="mt-1 space-y-0.5 pl-6">
            {conflicts.map((conflict) => (
              <li key={conflict.id}>
                {courses.get(conflict.courseId)?.code} · {conflict.title} ({formatShortDate(conflict.start)},{' '}
                {formatTime(conflict.start)}–{formatTime(conflict.end)})
              </li>
            ))}
          </ul>
        </div>
      )}

      {missed && (
        <p className="flex items-start gap-2 rounded-control bg-canvas px-3 py-2 text-sm text-ink-muted">
          <CalendarClock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Missed this one? Reschedule it: drag it to a new time, or use Edit to pick another day.
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {confirmingDelete ? (
        <div role="alertdialog" aria-label="Confirm delete" className="rounded-control border border-danger-soft bg-danger-soft p-3">
          <p className="text-sm font-medium text-danger">Delete this study session?</p>
          <p className="mt-0.5 text-sm text-ink">
            “{session.title}” will be removed from your plan
            {completed ? ' and its hours will no longer count as completed' : ''}. This can’t be undone.
          </p>
          <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" size="sm" onClick={() => setConfirmingDelete(false)} disabled={busy === 'delete'}>
              Keep session
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              loading={busy === 'delete'}
              onClick={() => run('delete', () => onDelete(session), 'The session could not be deleted. Please try again.')}
            >
              Delete session
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center">
          <Button
            variant={completed ? 'secondary' : 'primary'}
            icon={completed ? RotateCcw : CircleCheck}
            loading={busy === 'complete'}
            onClick={() =>
              run('complete', () => onToggleCompleted(session), 'The status could not be saved. Please try again.')
            }
          >
            {completed ? 'Mark as not completed' : 'Mark as completed'}
          </Button>
          <Button variant="secondary" icon={Pencil} onClick={() => onEdit(session)}>
            {missed ? 'Reschedule' : 'Edit'}
          </Button>
          <Button variant="ghost" icon={Trash2} onClick={() => setConfirmingDelete(true)} className="sm:ml-auto">
            Delete
          </Button>
        </div>
      )}
    </div>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="mt-1 text-ink">{children}</dd>
    </div>
  )
}
