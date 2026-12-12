/**
 * Pure functions that turn one course's data into what the Course Details
 * sections display. Nothing is invented: items are filtered, sorted and labelled.
 */
import type { BadgeTone } from '@/components/ui/Badge'
import { isOpenTask, isOverdue } from '@/lib/academics'
import { calendarDaysBetween } from '@/lib/dates'
import type {
  Assignment,
  Complexity,
  CourseMaterial,
  Exam,
  ID,
  ISODateString,
  Project,
  StudySession,
} from '@/types'
import { ASSIGNMENT_TYPE_LABEL, EXAM_TYPE_LABEL } from '@/lib/labels'

// ── Upcoming assessments ──────────────────────────────────────────────

export interface AssessmentItem {
  id: ID
  kind: 'assignment' | 'project' | 'exam'
  /** "Lab", "Quiz", "Project", "Midterm exam", … */
  typeLabel: string
  title: string
  /** Due date (assignments/projects) or start time (exams). */
  date: ISODateString
  daysRemaining: number
  /** Open and past due (assignments/projects only). Shown once, by the red countdown (D-032). */
  overdue: boolean
  statusLabel: string
  statusTone: BadgeTone
  /** Only assignments and projects have a complexity in the data. */
  complexity?: Complexity
  /** Added by the student (D-030), shown with an "Added by you" badge. */
  addedByStudent: boolean
}

const TASK_STATUS: Record<'not_started' | 'in_progress', { label: string; tone: BadgeTone }> = {
  not_started: { label: 'Not started', tone: 'neutral' },
  in_progress: { label: 'In progress', tone: 'primary' },
}

/**
 * Work that is still ahead: open (not submitted/graded) assignments and projects,
 * including overdue ones, plus exams that haven't started. Soonest first.
 */
export function selectUpcomingAssessments(
  assignments: Assignment[],
  projects: Project[],
  exams: Exam[],
  now: Date,
): AssessmentItem[] {
  const fromTask = (task: Assignment | Project, kind: 'assignment' | 'project', typeLabel: string): AssessmentItem => {
    const overdue = isOverdue(task, now)
    const status = task.status === 'in_progress' ? TASK_STATUS.in_progress : TASK_STATUS.not_started
    return {
      id: task.id,
      kind,
      typeLabel,
      title: task.title,
      date: task.dueDate,
      daysRemaining: calendarDaysBetween(now, task.dueDate),
      overdue,
      statusLabel: overdue ? 'Overdue' : status.label,
      statusTone: overdue ? 'danger' : status.tone,
      complexity: task.complexity,
      addedByStudent: task.source === 'student',
    }
  }

  return [
    ...assignments
      .filter((assignment) => isOpenTask(assignment.status))
      .map((assignment) => fromTask(assignment, 'assignment', ASSIGNMENT_TYPE_LABEL[assignment.type])),
    ...projects.filter((project) => isOpenTask(project.status)).map((project) => fromTask(project, 'project', 'Project')),
    ...exams
      .filter((exam) => new Date(exam.date) > now)
      .map(
        (exam): AssessmentItem => ({
          id: exam.id,
          kind: 'exam',
          typeLabel: EXAM_TYPE_LABEL[exam.type],
          title: exam.title,
          date: exam.date,
          daysRemaining: calendarDaysBetween(now, exam.date),
          overdue: false,
          statusLabel: 'Scheduled',
          statusTone: 'neutral',
          addedByStudent: exam.source === 'student',
        }),
      ),
  ].sort((a, b) => a.date.localeCompare(b.date))
}

// ── Study activity ────────────────────────────────────────────────────

/** All of the course's sessions in date order (the schedule covers this week and early next week). */
export function selectCourseSessions(sessions: StudySession[]): StudySession[] {
  return [...sessions].sort((a, b) => a.start.localeCompare(b.start))
}

// ── Materials ─────────────────────────────────────────────────────────

/**
 * Newest teaching week first; within a week, newest upload first.
 * The student's own uploads, links and notes have no week and come first (they are the newest additions).
 */
export function selectMaterials(materials: CourseMaterial[]): CourseMaterial[] {
  const week = (material: CourseMaterial) => material.week ?? Number.POSITIVE_INFINITY
  return [...materials].sort((a, b) => week(b) - week(a) || b.uploadedAt.localeCompare(a.uploadedAt))
}

