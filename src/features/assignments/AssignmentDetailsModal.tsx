import type { ReactNode } from 'react'
import { Clock, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ComplexityMeter } from '@/components/ui/ComplexityMeter'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TextLink } from '@/components/ui/TextLink'
import { ADDED_BY_YOU_LABEL, COMPLEXITY_LABEL, formatHours } from '@/lib/academics'
import { formatDuration, formatLongDate, formatShortDate, formatTime } from '@/lib/dates'
import { courseDetailPath } from '@/routes/paths'
import type { ExamCoverage, ID, StudentTaskStatus, StudySession } from '@/types'
import { SESSION_TYPE_LABEL } from '@/lib/labels'
import { sessionStatusBadge, sessionHours } from '@/lib/sessions'
import { CourseLabel } from '@/components/course/CourseLabel'
import { ASSESSMENT_STATUS_BADGE, type AssessmentListItem } from '@/lib/assessments'
import { dueText } from './assignmentSelectors'
import { ExamCoverageRow } from './ExamCoverageRow'
import type { TaskRef } from './useAssignmentsData'

const STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'submitted', label: 'Completed' },
] as const satisfies readonly { value: StudentTaskStatus; label: string }[]

interface AssignmentDetailsModalProps {
  /** The selected item, or undefined when closed. */
  item: AssessmentListItem | undefined
  /** This item's study sessions (from `selectRelatedSessions`). */
  sessions: StudySession[]
  now: Date
  onClose: () => void
  onStatusChange: (ref: TaskRef, status: StudentTaskStatus) => void
  /** Student-added items only (D-030). */
  onEdit: () => void
  onDelete: () => void
  /** Monday of teaching week 1, for an exam's "Covers" row (D-044). */
  weekOne: Date | null
  onCoverageChange: (examId: ID, coverage: ExamCoverage | null) => Promise<void>
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <h3 className="mb-2 text-sm font-semibold text-ink">{title}</h3>
      {children}
    </section>
  )
}

/**
 * Everything about one assignment, project or exam, with a status picker for assignments and projects.
 * Items the student added can be edited and deleted (D-030); Moodle items say why they can't.
 */
export function AssignmentDetailsModal({
  item,
  sessions,
  now,
  onClose,
  onStatusChange,
  onEdit,
  onDelete,
  weekOne,
  onCoverageChange,
}: AssignmentDetailsModalProps) {
  // Graded work is final, even when the student added it
  const own = Boolean(item?.addedByStudent) && item?.source.record.grade === undefined
  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      size="lg"
      title={item?.title ?? ''}
      description={item && <CourseLabel course={item.course} />}
      footer={
        <>
          {own && (
            <Button variant="ghost" icon={Trash2} onClick={onDelete} className="text-danger hover:bg-danger-soft hover:text-danger sm:mr-auto">
              Delete
            </Button>
          )}
          {own && (
            <Button variant="secondary" icon={Pencil} onClick={onEdit}>
              Edit
            </Button>
          )}
          <Button variant={own ? 'primary' : 'secondary'} onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      {item && (
        <DetailsBody
          item={item}
          sessions={sessions}
          now={now}
          onStatusChange={onStatusChange}
          weekOne={weekOne}
          onCoverageChange={onCoverageChange}
        />
      )}
    </Modal>
  )
}

function DetailsBody({
  item,
  sessions,
  now,
  onStatusChange,
  weekOne,
  onCoverageChange,
}: Pick<AssignmentDetailsModalProps, 'sessions' | 'now' | 'onStatusChange' | 'weekOne' | 'onCoverageChange'> & {
  item: AssessmentListItem
}) {
  const { source } = item
  const status = ASSESSMENT_STATUS_BADGE[item.status]
  const isExam = source.kind === 'exam'
  const description = source.kind === 'exam' ? '' : source.record.description

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <Badge>{item.typeLabel}</Badge>
        {/* Overdue is said once, by the red due text below (D-032) */}
        {item.status !== 'overdue' && <Badge tone={status.tone}>{status.label}</Badge>}
        {item.complexity && <ComplexityMeter complexity={item.complexity} className="ml-1" />}
        {item.addedByStudent && <Badge>{ADDED_BY_YOU_LABEL}</Badge>}
      </div>

      {!item.addedByStudent && (
        <p className="text-sm text-ink-muted">From Moodle. Only the status can be changed here.</p>
      )}

      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail label="Course">
          {item.course ? <TextLink to={courseDetailPath(item.course.id)}>{`${item.course.code} · ${item.course.title}`}</TextLink> : 'Unknown course'}
        </Detail>
        <Detail label={isExam ? 'Date' : 'Due date'}>
          {formatLongDate(item.date)}, {formatTime(item.date)}
          {item.status !== 'completed' && (
            <span className={item.status === 'overdue' ? 'block text-sm text-danger' : 'block text-sm text-ink-muted'}>
              {dueText(item)}
            </span>
          )}
        </Detail>
        <Detail label="Complexity">{item.complexity ? COMPLEXITY_LABEL[item.complexity] : 'Not set for exams'}</Detail>
        <Detail label="Status">{status.label}</Detail>
        {source.kind === 'exam' && (
          <>
            <Detail label="Location">{source.record.location || 'Not set'}</Detail>
            <Detail label="Duration">{formatDuration(source.record.durationMinutes)}</Detail>
            {source.record.type !== 'quiz' && source.record.grade === undefined && (
              <ExamCoverageRow
                key={source.record.id}
                exam={source.record}
                weekOne={weekOne}
                onChange={(coverage) => onCoverageChange(source.record.id, coverage)}
              />
            )}
          </>
        )}
        {source.kind !== 'exam' && source.record.estimatedHours > 0 && (
          <Detail label="Estimated time">{formatHours(source.record.estimatedHours)} h</Detail>
        )}
        {source.record.weight > 0 && <Detail label="Weight">{source.record.weight}% of the course grade</Detail>}
        <Detail label="Source">{item.addedByStudent ? ADDED_BY_YOU_LABEL : 'Moodle'}</Detail>
        {source.kind === 'assignment' && source.record.submittedAt && (
          <Detail label="Submitted">{formatShortDate(source.record.submittedAt)}, {formatTime(source.record.submittedAt)}</Detail>
        )}
        {source.record.grade !== undefined && (
          <Detail label="Grade">
            {source.record.grade} / {source.record.maxGrade}
          </Detail>
        )}
      </dl>

      {source.kind === 'exam' ? (
        <Section title="Topics">
          {source.record.topics.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-ink">
              {source.record.topics.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-muted">No topics listed.</p>
          )}
        </Section>
      ) : (
        <Section title="Description">
          <p className={description ? 'max-w-prose whitespace-pre-line text-ink' : 'text-ink-muted'}>
            {description || 'No description added.'}
          </p>
        </Section>
      )}

      <Section title="Update status">
        {source.kind === 'exam' ? (
          <p className="text-ink-muted">An exam’s status follows its date, so it can’t be changed here.</p>
        ) : source.record.status === 'graded' ? (
          <p className="text-ink-muted">This work has been graded, so its status can’t be changed.</p>
        ) : (
          <>
            <SegmentedControl
              label="Status"
              options={STATUS_OPTIONS}
              value={source.record.status}
              onChange={(next) => onStatusChange({ type: source.kind, id: source.record.id }, next)}
              fullWidth
              className="w-full sm:w-fit"
            />
            <p className="mt-2 text-xs text-ink-muted">
              {item.status === 'overdue'
                ? 'The due date has passed. Mark it completed once you’ve submitted it.'
                : '“Overdue” is shown automatically if the due date passes before it’s completed.'}
            </p>
          </>
        )}
      </Section>

      <Section title="Study sessions">
        {sessions.length === 0 ? (
          <p className="text-ink-muted">No study sessions are linked to this item yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {sessions.map((session) => {
              const badge = sessionStatusBadge(session, now)
              return (
                <li key={session.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{session.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
                      <span>
                        {formatShortDate(session.start)} · {formatTime(session.start)}–{formatTime(session.end)} ·{' '}
                        {formatHours(sessionHours(session))} h · {SESSION_TYPE_LABEL[session.type]}
                      </span>
                    </p>
                  </div>
                  <Badge tone={badge.tone}>{badge.label}</Badge>
                </li>
              )
            })}
          </ul>
        )}
      </Section>
    </div>
  )
}
