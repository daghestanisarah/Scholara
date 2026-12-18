import { useState, type ReactNode } from 'react'
import { CalendarClock, CircleCheck, MoveRight, Pencil, Repeat, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { TextLink } from '@/components/ui/TextLink'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { cn } from '@/lib/cn'
import { formatDuration, formatLongDate, formatTime } from '@/lib/dates'
import type { ClassSpan } from '@/lib/timetable'
import { courseDetailPath } from '@/routes/paths'
import type { StudySession } from '@/types'
import { SESSION_TYPE_LABEL } from '@/lib/labels'
import { sessionStatusBadge } from '@/lib/sessions'
import type { CourseLookup } from '@/lib/courses'
import { seriesText, type SeriesScope } from '@/lib/sessionSeries'
import { MoveSessionForm } from './MoveSessionForm'
import { SeriesScopeChoice } from './SeriesScopeChoice'
import { PLANNER_ITEM_TYPE_LABEL, type PlannerItem } from './plannerSelectors'
import { OverlapWarning } from './OverlapWarning'
import { durationMinutes } from './plannerTime'

interface SessionDetailsModalProps {
  /** The session to show; undefined = closed. */
  session: StudySession | undefined
  courses: CourseLookup
  /** The material/task the session is linked to, if it is still in the list. */
  linkedItem: PlannerItem | undefined
  conflicts: StudySession[]
  /** Classes the session overlaps (D-039). */
  classConflicts: ClassSpan[]
  now: Date
  /** All sessions, for a series' "This and following / All" counts (D-048). */
  sessions: StudySession[]
  onClose: () => void
  onEdit: (session: StudySession) => void
  onToggleCompleted: (session: StudySession) => Promise<void>
  /** Should throw if deleting fails. `scope` is "this" for a session that doesn't repeat. */
  onDelete: (session: StudySession, scope: SeriesScope) => Promise<void>
  /** A new day and start time from "Move" (D-050); the page checks overlaps and offers Undo. */
  onMove: (session: StudySession, start: Date, end: Date) => void
}

/** Details of one session with its actions: complete, edit (incl. date/time), move, delete (with confirmation and Undo). */
export function SessionDetailsModal({
  session,
  courses,
  linkedItem,
  conflicts,
  classConflicts,
  now,
  sessions,
  onClose,
  onEdit,
  onToggleCompleted,
  onDelete,
  onMove,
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
          classConflicts={classConflicts}
          now={now}
          sessions={sessions}
          onEdit={onEdit}
          onToggleCompleted={onToggleCompleted}
          onDelete={onDelete}
          onMove={onMove}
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
  classConflicts,
  now,
  sessions,
  onEdit,
  onToggleCompleted,
  onDelete,
  onMove,
}: Omit<SessionDetailsModalProps, 'session' | 'onClose'> & { session: StudySession }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [moving, setMoving] = useState(false)
  const [deleteScope, setDeleteScope] = useState<SeriesScope>('this')
  const repeat = session.repeat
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
        {repeat && (
          <Detail label="Repeats">
            <span className="flex items-start gap-2">
              <Repeat aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-muted" />
              <span>
                {seriesText(repeat.rule)}
                {session.detached && <span className="block text-sm text-ink-muted">You changed this one yourself.</span>}
              </span>
            </span>
          </Detail>
        )}
        {linkedItem && (
          <Detail label="Studying">
            {PLANNER_ITEM_TYPE_LABEL[linkedItem.type]}: {linkedItem.title}
          </Detail>
        )}
      </dl>

      {session.reason && (
        <p className="flex items-start gap-2 rounded-control bg-canvas px-3 py-2 text-sm text-ink">
          <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary-600" />
          <span>
            <span className="font-medium">Suggested by Scholara:</span> {session.reason}
          </span>
        </p>
      )}

      {session.notes && (
        <div>
          <p className="text-xs font-medium text-ink-muted">Notes</p>
          <p className="mt-1 whitespace-pre-line text-ink">{session.notes}</p>
        </div>
      )}

      <OverlapWarning lead="Overlaps" sessions={conflicts} classes={classConflicts} courses={courses} />

      {missed && (
        <p className="flex items-start gap-2 rounded-control bg-canvas px-3 py-2 text-sm text-ink-muted">
          <CalendarClock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Missed this one? Reschedule it: use Move or drag it to a new time, or use Edit to change more.
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {moving ? (
        <MoveSessionForm
          session={session}
          now={now}
          onMove={(start, end) => onMove(session, start, end)}
          onCancel={() => setMoving(false)}
        />
      ) : confirmingDelete ? (
        <div role="alertdialog" aria-label="Confirm delete" className="rounded-control border border-danger-soft bg-danger-soft p-3">
          <p className="text-sm font-medium text-danger">
            {repeat ? 'Delete this repeating session?' : 'Delete this study session?'}
          </p>
          <p className="mt-0.5 text-sm text-ink">
            {deleteScope === 'this' ? `“${session.title}” will be removed from your plan` : 'The sessions will be removed from your plan'}
            {completed && deleteScope === 'this' ? ' and its hours will no longer count as completed' : ''}. You can undo
            this right after.
          </p>
          {repeat && (
            <div className="mt-3">
              <SeriesScopeChoice session={session} sessions={sessions} action="delete" value={deleteScope} onChange={setDeleteScope} />
            </div>
          )}
          <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" size="sm" onClick={() => setConfirmingDelete(false)} disabled={busy === 'delete'}>
              Keep session
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              loading={busy === 'delete'}
              onClick={() =>
                run('delete', () => onDelete(session, deleteScope), 'The session could not be deleted. Please try again.')
              }
            >
              {deleteScope === 'this' ? 'Delete session' : 'Delete sessions'}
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
          <Button variant="secondary" icon={MoveRight} onClick={() => setMoving(true)}>
            Move
          </Button>
          <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirmingDelete(true)} className="sm:ml-auto">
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
