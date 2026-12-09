/**
 * Pure functions for the Assignments page. Assignments, projects and exams are
 * turned into one list item shape; nothing is copied or stored. Status,
 * "overdue", "due soon" and all counts are derived from the records and the time.
 */
import { ClipboardList, FolderKanban, GraduationCap, ListChecks, type LucideIcon } from 'lucide-react'
import type { BadgeTone } from '@/components/ui/Badge'
import { ASSIGNMENT_TYPE_LABEL, EXAM_TYPE_LABEL } from '@/features/overview/overviewSelectors'
import { isOverdue } from '@/lib/academics'
import { matchesQuery, searchText } from '@/lib/search'
import { calendarDaysBetween, formatDueIn, formatShortDate, formatTime } from '@/lib/dates'
import type {
  Assignment,
  Complexity,
  Course,
  Exam,
  ID,
  ISODateString,
  ItemSource,
  Project,
  RelatedItem,
  StudySession,
  TaskStatus,
} from '@/types'

// ── Categories ────────────────────────────────────────────────────────

/** The four kinds of assessment the page filters by. */
export type AssessmentCategory = 'assignment' | 'project' | 'quiz' | 'exam'

export const ASSESSMENT_CATEGORIES = ['assignment', 'project', 'quiz', 'exam'] as const satisfies readonly AssessmentCategory[]

export const ASSESSMENT_CATEGORY_LABEL: Record<AssessmentCategory, string> = {
  assignment: 'Assignment',
  project: 'Project',
  quiz: 'Quiz',
  exam: 'Exam',
}

/** Icon per category (list rows and the top-bar search). */
export const ASSESSMENT_CATEGORY_ICON: Record<AssessmentCategory, LucideIcon> = {
  assignment: ClipboardList,
  project: FolderKanban,
  quiz: ListChecks,
  exam: GraduationCap,
}

// ── Status ────────────────────────────────────────────────────────────

/**
 * Status shown to the student:
 * - Assignments/projects: Not started / In progress / Completed (submitted or graded) / Overdue (derived).
 * - Exams have no task status in the data: Scheduled before the exam starts, Completed after.
 */
export type AssessmentStatus = 'not_started' | 'in_progress' | 'completed' | 'overdue' | 'scheduled'

export const ASSESSMENT_STATUS_BADGE: Record<AssessmentStatus, { label: string; tone: BadgeTone }> = {
  not_started: { label: 'Not started', tone: 'neutral' },
  in_progress: { label: 'In progress', tone: 'primary' },
  completed: { label: 'Completed', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger' },
  scheduled: { label: 'Scheduled', tone: 'neutral' },
}

function taskStatus(task: { status: TaskStatus; dueDate: ISODateString }, now: Date): AssessmentStatus {
  if (task.status === 'submitted' || task.status === 'graded') return 'completed'
  if (isOverdue(task, now)) return 'overdue'
  return task.status
}

// ── List items ────────────────────────────────────────────────────────

/** The record behind a list item (used by the details view). */
export type AssessmentSource =
  | { kind: 'assignment'; record: Assignment }
  | { kind: 'project'; record: Project }
  | { kind: 'exam'; record: Exam }

export interface AssessmentListItem {
  /** Unique across all three entities, e.g. "assignment:asg-cs301-2". */
  key: string
  /** Typed reference, the same shape study sessions use in `relatedTo`. */
  ref: RelatedItem
  source: AssessmentSource
  category: AssessmentCategory
  /** Specific type: "Lab", "Problem set", "Project", "Midterm exam", … */
  typeLabel: string
  title: string
  courseId: ID
  /** Undefined only if the record points to an unknown course. */
  course: Course | undefined
  /** Due date (assignments/projects) or start time (exams). */
  date: ISODateString
  daysRemaining: number
  status: AssessmentStatus
  /** Assignments and projects only; exams have no complexity in the data. */
  complexity?: Complexity
  /** Added by the student in Scholara: can be edited and deleted (D-030). Moodle items can't. */
  addedByStudent: boolean
}

/** Every assignment, project and exam as one list item shape. */
export function toAssessmentItems(
  assignments: Assignment[],
  projects: Project[],
  exams: Exam[],
  courses: Course[],
  now: Date,
): AssessmentListItem[] {
  const courseById = new Map(courses.map((course) => [course.id, course]))

  const base = (courseId: ID, date: ISODateString, source: ItemSource) => ({
    addedByStudent: source === 'student',
    courseId,
    course: courseById.get(courseId),
    date,
    daysRemaining: calendarDaysBetween(now, date),
  })

  return [
    ...assignments.map(
      (assignment): AssessmentListItem => ({
        ...base(assignment.courseId, assignment.dueDate, assignment.source),
        key: `assignment:${assignment.id}`,
        ref: { type: 'assignment', id: assignment.id },
        source: { kind: 'assignment', record: assignment },
        category: assignment.type === 'quiz' ? 'quiz' : 'assignment',
        typeLabel: ASSIGNMENT_TYPE_LABEL[assignment.type],
        title: assignment.title,
        status: taskStatus(assignment, now),
        complexity: assignment.complexity,
      }),
    ),
    ...projects.map(
      (project): AssessmentListItem => ({
        ...base(project.courseId, project.dueDate, project.source),
        key: `project:${project.id}`,
        ref: { type: 'project', id: project.id },
        source: { kind: 'project', record: project },
        category: 'project',
        typeLabel: 'Project',
        title: project.title,
        status: taskStatus(project, now),
        complexity: project.complexity,
      }),
    ),
    ...exams.map(
      (exam): AssessmentListItem => ({
        ...base(exam.courseId, exam.date, exam.source),
        key: `exam:${exam.id}`,
        ref: { type: 'exam', id: exam.id },
        source: { kind: 'exam', record: exam },
        category: exam.type === 'quiz' ? 'quiz' : 'exam',
        typeLabel: EXAM_TYPE_LABEL[exam.type],
        title: exam.title,
        status: new Date(exam.date) > now ? 'scheduled' : 'completed',
      }),
    ),
  ]
}

/** Open work that hasn't passed its date yet. */
function isUpcoming(item: AssessmentListItem): boolean {
  return item.status === 'not_started' || item.status === 'in_progress' || item.status === 'scheduled'
}

/**
 * List order: overdue first (oldest first), then upcoming (soonest first),
 * then completed (most recent first).
 */
export function sortAssessments(items: AssessmentListItem[]): AssessmentListItem[] {
  const group = (item: AssessmentListItem) => (item.status === 'overdue' ? 0 : item.status === 'completed' ? 2 : 1)
  return [...items].sort((a, b) => {
    const byGroup = group(a) - group(b)
    if (byGroup !== 0) return byGroup
    return group(a) === 2 ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
  })
}

// ── Display text ───────────────────────────────────────────────────

/** "Overdue by 2 days" / "Due tomorrow" / "In 5 days"; "Overdue" if the time passed earlier today. */
export function dueText(item: AssessmentListItem): string {
  if (item.status === 'overdue' && item.daysRemaining >= 0) return 'Overdue'
  return formatDueIn(item.daysRemaining)
}

/** Date with the start time for exams (their time matters), e.g. "Thu 3 Dec, 09:00". */
export function itemDateText(item: AssessmentListItem): string {
  return item.source.kind === 'exam' ? `${formatShortDate(item.date)}, ${formatTime(item.date)}` : formatShortDate(item.date)
}

// ── Summary ───────────────────────────────────────────────────────────

/** "Due soon" = still upcoming and due today or within this many calendar days. */
export const DUE_SOON_WITHIN_DAYS = 3

export function isDueSoon(item: AssessmentListItem): boolean {
  return isUpcoming(item) && item.daysRemaining <= DUE_SOON_WITHIN_DAYS
}

export interface AssessmentSummary {
  total: number
  dueSoon: number
  overdue: number
  completed: number
}

/** Counts for the summary cards, always calculated from the full list. */
export function selectSummary(items: AssessmentListItem[]): AssessmentSummary {
  return {
    total: items.length,
    dueSoon: items.filter(isDueSoon).length,
    overdue: items.filter((item) => item.status === 'overdue').length,
    completed: items.filter((item) => item.status === 'completed').length,
  }
}

// ── Tabs and filters ──────────────────────────────────────────────────

export type AssessmentTab = 'all' | 'upcoming' | 'overdue' | 'completed'

export const ASSESSMENT_TABS = ['all', 'upcoming', 'overdue', 'completed'] as const satisfies readonly AssessmentTab[]

export const ASSESSMENT_TAB_LABEL: Record<AssessmentTab, string> = {
  all: 'All',
  upcoming: 'Upcoming',
  overdue: 'Overdue',
  completed: 'Completed',
}

export function matchesTab(item: AssessmentListItem, tab: AssessmentTab): boolean {
  if (tab === 'upcoming') return isUpcoming(item)
  if (tab === 'overdue') return item.status === 'overdue'
  if (tab === 'completed') return item.status === 'completed'
  return true
}

export interface AssessmentFilters {
  query: string
  courseId: ID | 'all'
  category: AssessmentCategory | 'all'
}

export const NO_FILTERS: AssessmentFilters = { query: '', courseId: 'all', category: 'all' }

export function hasActiveFilters(filters: AssessmentFilters): boolean {
  return filters.query.trim() !== '' || filters.courseId !== 'all' || filters.category !== 'all'
}

/** What a search looks through (also the top-bar search, D-029): title, type, course code and title. */
export function assessmentSearchText(item: AssessmentListItem): string {
  return searchText([item.title, item.typeLabel, item.course?.code, item.course?.title])
}

/** Search (every typed word must appear, shared rule in `lib/search`) + course + category. */
export function matchesFilters(item: AssessmentListItem, filters: AssessmentFilters): boolean {
  return (
    matchesQuery(assessmentSearchText(item), filters.query) &&
    (filters.courseId === 'all' || item.courseId === filters.courseId) &&
    (filters.category === 'all' || item.category === filters.category)
  )
}

// ── Details ───────────────────────────────────────────────────────────

/** Study sessions that work towards this item (via the session's `relatedTo`), in date order. */
export function selectRelatedSessions(sessions: StudySession[], ref: RelatedItem): StudySession[] {
  return sessions
    .filter((session) => session.relatedTo?.type === ref.type && session.relatedTo.id === ref.id)
    .sort((a, b) => a.start.localeCompare(b.start))
}
