/**
 * Pure functions that turn the planner's data into what the page shows:
 * the "To Schedule" items, the weekly summary, the phone day agenda and session status rules.
 * Nothing is invented: every item comes from an existing record.
 */
import { plannedComplexity, plannedMinutes, sessionSplit, type SessionSplit } from '@/lib/materialEstimate'
import { isOpenTask, isOverdue } from '@/lib/academics'
import { addDays, formatShortDate, isSameDay, startOfDay } from '@/lib/dates'
import type {
  Assignment,
  Complexity,
  Course,
  CourseMaterial,
  Exam,
  ID,
  ISODateString,
  MaterialType,
  Priority,
  Project,
  RelatedItem,
  StudySession,
  StudySessionStatus,
  StudySessionType,
  StudyTask,
} from '@/types'
import { MATERIAL_TYPE_LABEL, ASSIGNMENT_TYPE_LABEL, EXAM_TYPE_LABEL } from '@/lib/labels'
import { sessionHours } from '@/lib/sessions'
import { DEFAULT_SESSION_MINUTES, MAX_DEFAULT_SESSION_MINUTES, SNAP_MINUTES, dayIndexInWeek } from './plannerTime'

// ── "To Schedule" items ───────────────────────────────────────────────

export type PlannerItemType = 'lecture' | 'chapter' | 'assignment' | 'project' | 'revision' | 'custom'

export const PLANNER_ITEM_TYPES: PlannerItemType[] = ['lecture', 'chapter', 'assignment', 'project', 'revision', 'custom']

export const PLANNER_ITEM_TYPE_LABEL: Record<PlannerItemType, string> = {
  lecture: 'Lecture',
  chapter: 'Chapter',
  assignment: 'Assignment',
  project: 'Project',
  revision: 'Revision',
  custom: 'Custom',
}

/** How each material type appears in the planner, and the kind of session it becomes. */
const MATERIAL_PLAN: Record<MaterialType, { type: PlannerItemType; sessionType: StudySessionType }> = {
  slides: { type: 'lecture', sessionType: 'lecture_review' },
  lab_sheet: { type: 'lecture', sessionType: 'lecture_review' },
  reading: { type: 'chapter', sessionType: 'reading' },
  notes: { type: 'revision', sessionType: 'lecture_review' },
  past_exam: { type: 'revision', sessionType: 'exam_prep' },
}

/** Something the student can put on the calendar. */
export interface PlannerItem {
  /** Unique across all item kinds, e.g. "material:mat-cs301-w10-slides". */
  key: string
  /** What a session stores in `relatedTo` when it covers this item. */
  ref: RelatedItem
  courseId: ID
  title: string
  type: PlannerItemType
  /** Short extra line, e.g. "Lecture slides · Week 10" or "Lab · Due Thu 3 Dec". */
  detail: string
  /** Due date (assignments/projects) or exam date, used for sorting and urgency. */
  date?: ISODateString
  isOverdue: boolean
  estimatedMinutes?: number
  complexity?: Complexity
  priority?: Priority
  /**
   * Materials (D-041): the estimate split into sessions no longer than the student's longest
   * session ("About 3 h: plan 2 sessions of 1.5 h"); a new session starts at that length.
   */
  split?: SessionSplit
  /** Type of the study session created for this item. */
  sessionType: StudySessionType
  /** Title a new session for this item gets. */
  sessionTitle: string
  /** How many sessions already cover this item (0 = unscheduled). */
  scheduledCount: number
}

export function refKey(ref: RelatedItem): string {
  return `${ref.type}:${ref.id}`
}

/** How many sessions point at each item (keyed by `refKey`). */
function countSessionsByRef(sessions: StudySession[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const session of sessions) {
    if (!session.relatedTo) continue
    const key = refKey(session.relatedTo)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

export interface PlannerSources {
  materials: CourseMaterial[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  tasks: StudyTask[]
  sessions: StudySession[]
}

/**
 * Every item the student could schedule, scheduled or not:
 * - course materials the student added to the planner (`studyPlan`, from Study Materials)
 *   or that a session already covers,
 * - open assignments and projects (not submitted/graded, including overdue),
 * - exams that haven't started (as revision),
 * - the student's custom tasks.
 */
export function selectPlannerItems(
  sources: PlannerSources,
  now: Date,
  options: { maxSessionMinutes?: number } = {},
): PlannerItem[] {
  const counts = countSessionsByRef(sources.sessions)
  const make = (item: Omit<PlannerItem, 'key' | 'scheduledCount' | 'isOverdue'> & { isOverdue?: boolean }): PlannerItem => {
    const key = refKey(item.ref)
    return { ...item, key, isOverdue: item.isOverdue ?? false, scheduledCount: counts.get(key) ?? 0 }
  }

  return [
    ...sources.assignments
      .filter((assignment) => isOpenTask(assignment.status))
      .map((assignment) =>
        make({
          ref: { type: 'assignment', id: assignment.id },
          courseId: assignment.courseId,
          title: assignment.title,
          type: 'assignment',
          detail: `${ASSIGNMENT_TYPE_LABEL[assignment.type]} · ${dueText(assignment.dueDate, isOverdue(assignment, now))}`,
          date: assignment.dueDate,
          isOverdue: isOverdue(assignment, now),
          estimatedMinutes: assignment.estimatedHours > 0 ? assignment.estimatedHours * 60 : undefined,
          complexity: assignment.complexity,
          sessionType: 'assignment_work',
          sessionTitle: assignment.title,
        }),
      ),
    ...sources.projects
      .filter((project) => isOpenTask(project.status))
      .map((project) =>
        make({
          ref: { type: 'project', id: project.id },
          courseId: project.courseId,
          title: project.title,
          type: 'project',
          detail: `Project · ${dueText(project.dueDate, isOverdue(project, now))}`,
          date: project.dueDate,
          isOverdue: isOverdue(project, now),
          estimatedMinutes: project.estimatedHours > 0 ? project.estimatedHours * 60 : undefined,
          complexity: project.complexity,
          sessionType: 'project_work',
          sessionTitle: project.title,
        }),
      ),
    ...sources.exams
      .filter((exam) => new Date(exam.date) > now)
      .map((exam) =>
        make({
          ref: { type: 'exam', id: exam.id },
          courseId: exam.courseId,
          title: exam.title,
          type: 'revision',
          detail: `${EXAM_TYPE_LABEL[exam.type]} · ${formatShortDate(exam.date)}`,
          date: exam.date,
          sessionType: 'exam_prep',
          sessionTitle: `Exam prep: ${exam.title}`,
        }),
      ),
    ...sources.materials
      .filter((material) => material.studyPlan || counts.has(refKey({ type: 'material', id: material.id })))
      .map((material) =>
        make({
          ref: { type: 'material', id: material.id },
          courseId: material.courseId,
          title: material.title,
          type: MATERIAL_PLAN[material.type].type,
          detail: materialDetail(material),
          estimatedMinutes: plannedMinutes(material),
          complexity: plannedComplexity(material),
          priority: material.studyPlan?.priority,
          ...materialSplit(plannedMinutes(material), options.maxSessionMinutes),
          sessionType: MATERIAL_PLAN[material.type].sessionType,
          sessionTitle: material.title,
        }),
      ),
    ...sources.tasks.map((task) =>
      make({
        ref: { type: 'task', id: task.id },
        courseId: task.courseId,
        title: task.title,
        type: 'custom',
        detail: 'Custom task',
        estimatedMinutes: task.estimatedMinutes,
        priority: task.priority,
        sessionType: 'other',
        sessionTitle: task.title,
      }),
    ),
  ]
}

/** "Lecture slides · Week 10", "Reading · Link", "Notes · Personal note" */
function materialDetail(material: CourseMaterial): string {
  const where = material.kind === 'link' ? 'Link' : material.kind === 'note' ? 'Personal note' : material.week ? `Week ${material.week}` : 'Uploaded'
  return `${MATERIAL_TYPE_LABEL[material.type]} · ${where}`
}

function dueText(date: ISODateString, overdue: boolean): string {
  return overdue ? `Overdue since ${formatShortDate(date)}` : `Due ${formatShortDate(date)}`
}

const TYPE_ORDER: Record<PlannerItemType, number> = {
  assignment: 0,
  project: 1,
  revision: 2,
  lecture: 3,
  chapter: 4,
  custom: 5,
}

/** Items with a date first (soonest first), then by type, then by title. */
export function compareItems(a: PlannerItem, b: PlannerItem): number {
  if (a.date && b.date) return a.date.localeCompare(b.date)
  if (a.date) return -1
  if (b.date) return 1
  return TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.title.localeCompare(b.title)
}

export interface ItemFilters {
  query: string
  type: PlannerItemType | 'all'
  /** Also show items that already have a session (to plan another one on purpose). */
  includeScheduled: boolean
}

export const NO_ITEM_FILTERS: ItemFilters = { query: '', type: 'all', includeScheduled: false }

/** Search = every typed word must appear in the title or course code (case-insensitive). */
export function matchesItemFilters(item: PlannerItem, filters: ItemFilters, course: Course | undefined): boolean {
  if (!filters.includeScheduled && item.scheduledCount > 0) return false
  if (filters.type !== 'all' && item.type !== filters.type) return false
  const haystack = `${item.title} ${course?.code ?? ''} ${course?.title ?? ''}`.toLowerCase()
  return filters.query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

export interface CourseItemGroup {
  course: Course
  items: PlannerItem[]
}

/** Items grouped by course (enrollment order); courses without matching items are left out. */
export function groupItemsByCourse(items: PlannerItem[], courses: Course[]): CourseItemGroup[] {
  return courses
    .map((course) => ({ course, items: items.filter((item) => item.courseId === course.id).sort(compareItems) }))
    .filter((group) => group.items.length > 0)
}

function materialSplit(minutes: number | undefined, maxSessionMinutes: number | undefined): { split?: SessionSplit } {
  return minutes && maxSessionMinutes ? { split: sessionSplit(minutes, maxSessionMinutes) } : {}
}

/**
 * Length of a new session for an item. Materials: one session of their split (within the
 * student's longest session, D-041). Others: the estimate (rounded to the snap step), capped
 * at 2 h, or 1 hour.
 */
export function defaultSessionMinutes(item: PlannerItem | undefined): number {
  if (item?.split) return item.split.sessionMinutes
  if (!item?.estimatedMinutes) return DEFAULT_SESSION_MINUTES
  const rounded = Math.round(item.estimatedMinutes / SNAP_MINUTES) * SNAP_MINUTES
  return Math.max(SNAP_MINUTES, Math.min(MAX_DEFAULT_SESSION_MINUTES, rounded))
}

// ── Weekly summary ────────────────────────────────────────────────────

export interface WeekSummary {
  /** Hours of every session in the week (planned, completed and missed). */
  plannedHours: number
  completedHours: number
  /** Hours of sessions still marked "planned" (not yet done). */
  remainingHours: number
  missedHours: number
  sessionCount: number
  completedCount: number
  missedCount: number
}

/** Sessions that start in the Monday–Sunday week beginning at `weekStart` (same rule as the Overview). */
export function sessionsInWeek(sessions: StudySession[], weekStart: Date): StudySession[] {
  const weekEnd = addDays(weekStart, 7)
  return sessions.filter((session) => {
    const start = new Date(session.start)
    return start >= weekStart && start < weekEnd
  })
}

/**
 * Totals for one week, calculated from the session records.
 * Completed hours use the same rule as the Overview's weekly progress
 * (`completed` sessions starting this week, `sessionHours`), so the numbers match.
 */
export function selectWeekSummary(weekSessions: StudySession[]): WeekSummary {
  const hoursWith = (status: StudySessionStatus) =>
    weekSessions.filter((session) => session.status === status).reduce((total, session) => total + sessionHours(session), 0)
  return {
    plannedHours: weekSessions.reduce((total, session) => total + sessionHours(session), 0),
    completedHours: hoursWith('completed'),
    remainingHours: hoursWith('planned'),
    missedHours: hoursWith('missed'),
    sessionCount: weekSessions.length,
    completedCount: weekSessions.filter((session) => session.status === 'completed').length,
    missedCount: weekSessions.filter((session) => session.status === 'missed').length,
  }
}

// ── Phone day agenda ──────────────────────────────────────────────────

export interface AgendaDay {
  date: Date
  isToday: boolean
  sessionCount: number
}

/** The seven day chips: which one is today and how many sessions each day has. */
export function selectAgendaDays(days: Date[], weekSessions: StudySession[], now: Date): AgendaDay[] {
  return days.map((date) => ({
    date,
    isToday: isSameDay(date, now),
    sessionCount: weekSessions.filter((session) => isSameDay(session.start, date)).length,
  }))
}

/** One day's sessions in time order. */
export function sessionsOnDay(sessions: StudySession[], day: Date): StudySession[] {
  return sessions
    .filter((session) => isSameDay(session.start, day))
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
}

/**
 * The day the agenda shows: the student's pick if it is in the shown week,
 * otherwise today (current week) or the week's Monday (other weeks).
 */
export function agendaDay(picked: Date | null, weekStart: Date, now: Date): Date {
  if (picked && dayIndexInWeek(picked, weekStart) !== -1) return picked
  return dayIndexInWeek(now, weekStart) !== -1 ? startOfDay(now) : weekStart
}

// ── Status rules ──────────────────────────────────────────────────────

/**
 * Status after a session gets a new time: a missed session moved to a time that
 * hasn't ended yet is planned again. Otherwise the status stays as it was.
 */
export function statusAfterReschedule(session: StudySession, newEnd: Date, now: Date): StudySessionStatus {
  return session.status === 'missed' && newEnd > now ? 'planned' : session.status
}

/** Completed sessions are locked on the calendar (no drag/resize) so recorded progress isn't changed by accident. */
export function canDragSession(session: StudySession): boolean {
  return session.status !== 'completed'
}
