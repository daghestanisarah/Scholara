/**
 * Pure functions that turn Overview data into what each card displays.
 * Nothing here invents values: everything is filtered, sorted or calculated
 * from the existing mock data (via the service layer).
 */
import { clampPercent, formatHours, isOpenTask, spellCount, toPercent } from '@/lib/academics'
import {
  compareByRisk,
  expectedHoursByNow,
  getPaceStatus,
  getRiskScore,
  type PaceStatus,
} from '@/lib/coursePace'
import { calendarDaysBetween, hoursBetween, isSameDay, startOfDay, startOfWeek } from '@/lib/dates'
import type {
  AppNotification,
  Assignment,
  AssignmentType,
  Complexity,
  Course,
  Exam,
  ID,
  ISODateString,
  Priority,
  Project,
  StudyProgress,
  StudySession,
  StudySessionStatus,
} from '@/types'

export type CourseLookup = Map<ID, Course>

export function buildCourseLookup(courses: Course[]): CourseLookup {
  return new Map(courses.map((course) => [course.id, course]))
}

// ── Today's study plan ────────────────────────────────────────────────

export interface StudyPlan {
  today: StudySession[]
  /** Next sessions after today, used to fill the card to `minItems` when today is light. */
  comingUp: StudySession[]
}

/**
 * Today's sessions (all of them, up to `maxItems`). If there are fewer than
 * `minItems`, the next upcoming sessions are added as "coming up".
 */
export function selectStudyPlan(sessions: StudySession[], now: Date, minItems = 3, maxItems = 4): StudyPlan {
  const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start))
  const today = sorted.filter((session) => isSameDay(session.start, now)).slice(0, maxItems)
  const tomorrowStart = startOfDay(now)
  tomorrowStart.setDate(tomorrowStart.getDate() + 1)
  const comingUp = sorted
    .filter((session) => new Date(session.start) >= tomorrowStart)
    .slice(0, Math.max(0, minItems - today.length))
  return { today, comingUp }
}

/** Status a session returns to when "completed" is unticked. */
export function statusWhenNotCompleted(session: StudySession, now: Date): StudySessionStatus {
  return new Date(session.end) < now ? 'missed' : 'planned'
}

export function isSessionInProgress(session: StudySession, now: Date): boolean {
  return session.status === 'planned' && new Date(session.start) <= now && now < new Date(session.end)
}

export function sessionHours(session: StudySession): number {
  return hoursBetween(session.start, session.end)
}

// ── Next exam ─────────────────────────────────────────────────────────

export interface UpcomingExam {
  exam: Exam
  daysRemaining: number
}

/** Exams that haven't started yet, soonest first. */
export function selectUpcomingExams(exams: Exam[], now: Date): UpcomingExam[] {
  return exams
    .filter((exam) => new Date(exam.date) > now)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((exam) => ({ exam, daysRemaining: calendarDaysBetween(now, exam.date) }))
}

// ── Upcoming deadlines ────────────────────────────────────────────────

export interface DeadlineItem {
  id: ID
  kind: 'assignment' | 'project'
  /** "Lab", "Problem set", "Project", … */
  kindLabel: string
  title: string
  courseId: ID
  dueDate: ISODateString
  daysRemaining: number
  isOverdue: boolean
  complexity: Complexity
  priority: Priority
}

export const ASSIGNMENT_TYPE_LABEL: Record<AssignmentType, string> = {
  homework: 'Homework',
  problem_set: 'Problem set',
  lab: 'Lab',
  report: 'Report',
  quiz: 'Quiz',
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

/**
 * Open assignments and projects (not submitted/graded), most urgent first:
 * overdue items first, then by due date, then by priority.
 */
export function selectUpcomingDeadlines(
  assignments: Assignment[],
  projects: Project[],
  now: Date,
  limit = 5,
): DeadlineItem[] {
  const toItem = (
    task: Assignment | Project,
    kind: DeadlineItem['kind'],
    kindLabel: string,
  ): DeadlineItem => ({
    id: task.id,
    kind,
    kindLabel,
    title: task.title,
    courseId: task.courseId,
    dueDate: task.dueDate,
    daysRemaining: calendarDaysBetween(now, task.dueDate),
    isOverdue: new Date(task.dueDate) < now,
    complexity: task.complexity,
    priority: task.priority,
  })

  const items = [
    ...assignments
      .filter((assignment) => isOpenTask(assignment.status))
      .map((assignment) => toItem(assignment, 'assignment', ASSIGNMENT_TYPE_LABEL[assignment.type])),
    ...projects
      .filter((project) => isOpenTask(project.status))
      .map((project) => toItem(project, 'project', 'Project')),
  ]

  return items
    .sort(
      (a, b) =>
        Number(b.isOverdue) - Number(a.isOverdue) ||
        a.dueDate.localeCompare(b.dueDate) ||
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
    )
    .slice(0, limit)
}

/**
 * The Overview's calm subtitle (D-032), e.g. "Two study sessions today, about 2.5 hours. Nothing
 * overdue. You’re on top of things." It never leads with a count of deadlines; only overdue work
 * (the same rule as Assignments) is called out. `deadlines` = all open items (`selectUpcomingDeadlines`).
 */
export function buildOverviewSubtitle(sessions: StudySession[], deadlines: DeadlineItem[], now: Date): string {
  const today = sessions.filter((session) => isSameDay(session.start, now))
  const hours = today.reduce((total, session) => total + sessionHours(session), 0)
  const rounded = Math.round(hours * 10) / 10
  const sessionsPart =
    today.length === 0
      ? 'No study sessions planned today.'
      : `${spellCount(today.length)} study ${today.length === 1 ? 'session' : 'sessions'} today, about ${formatHours(rounded)} ${rounded === 1 ? 'hour' : 'hours'}.`

  const overdue = deadlines.filter((item) => item.isOverdue).length
  const attentionPart =
    overdue === 0
      ? 'Nothing overdue. You’re on top of things.'
      : `${spellCount(overdue)} ${overdue === 1 ? 'thing needs' : 'things need'} your attention.`

  return `${sessionsPart} ${attentionPart}`
}

// ── Weekly progress ───────────────────────────────────────────────────

export interface WeeklyProgressItem {
  course: Course
  hoursDone: number
  goalHours: number
  percent: number
}

/**
 * Per course: hours of COMPLETED study sessions in the current week (Mon–Sun)
 * divided by the course's `weeklyGoalHours` from StudyProgress.
 * (Current-week hours are derived, not stored. See DECISIONS D-009.)
 */
export function selectWeeklyProgress(
  progress: StudyProgress[],
  sessions: StudySession[],
  courses: CourseLookup,
  now: Date,
): WeeklyProgressItem[] {
  const weekStart = startOfWeek(now)
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 7)

  const completedThisWeek = sessions.filter((session) => {
    const start = new Date(session.start)
    return session.status === 'completed' && start >= weekStart && start < weekEnd
  })

  return progress.flatMap((record) => {
    const course = courses.get(record.courseId)
    if (!course) return []
    const hoursDone = completedThisWeek
      .filter((session) => session.courseId === record.courseId)
      .reduce((total, session) => total + sessionHours(session), 0)
    return [{ course, hoursDone, goalHours: record.weeklyGoalHours, percent: toPercent(hoursDone, record.weeklyGoalHours) }]
  })
}

// ── This week by course ───────────────────────────────────────────────

export interface NextDeadline {
  /** Short kind shown in the row: "Assignment", "Quiz", "Project", "Midterm exam", … */
  label: string
  /** Full item title (used in the accessible name and tooltip). */
  title: string
  date: ISODateString
  /** Calendar days from today; negative once overdue. */
  daysUntil: number
  /** An open assignment/project past its due date (it comes first, D-032). */
  overdue: boolean
}

export interface CourseWeekItem {
  course: Course
  hoursDone: number
  hoursTarget: number
  expectedHours: number
  /** Bar fill, 0–100: hoursDone / hoursTarget. */
  actualPercent: number
  /** Marker position, 0–100: expectedHours / hoursTarget. */
  expectedPercent: number
  nextDeadline: NextDeadline | null
  status: PaceStatus
  riskScore: number
}

export const EXAM_TYPE_LABEL: Record<Exam['type'], string> = {
  quiz: 'Quiz',
  midterm: 'Midterm exam',
  final: 'Final exam',
}

/**
 * The deadline to show per course (D-032): the OLDEST overdue open assignment/project if there is
 * one (it needs attention first), otherwise the nearest upcoming deadline from open assignments,
 * open projects and exams. Exams in the past aren't overdue (they were taken), so they're skipped.
 */
function selectNextDeadlines(
  assignments: Assignment[],
  projects: Project[],
  exams: Exam[],
  now: Date,
): Map<ID, NextDeadline> {
  // Put every open deadline into one list with the same shape
  const candidates: (NextDeadline & { courseId: ID })[] = [
    ...assignments
      .filter((assignment) => isOpenTask(assignment.status))
      .map((assignment) => ({
        courseId: assignment.courseId,
        label: assignment.type === 'quiz' ? 'Quiz' : 'Assignment',
        title: assignment.title,
        date: assignment.dueDate,
      })),
    ...projects
      .filter((project) => isOpenTask(project.status))
      .map((project) => ({ courseId: project.courseId, label: 'Project', title: project.title, date: project.dueDate })),
    ...exams
      .filter((exam) => new Date(exam.date) > now)
      .map((exam) => ({ courseId: exam.courseId, label: EXAM_TYPE_LABEL[exam.type], title: exam.title, date: exam.date })),
  ].map((item) => ({ ...item, daysUntil: calendarDaysBetween(now, item.date), overdue: new Date(item.date) <= now }))

  // Keep only the earliest one for each course
  const nearest = new Map<ID, NextDeadline>()
  for (const { courseId, ...deadline } of candidates) {
    const current = nearest.get(courseId)
    // Overdue beats upcoming; within the same kind, the earliest date wins
    if (!current || (deadline.overdue && !current.overdue) || (deadline.overdue === current.overdue && deadline.date < current.date)) {
      nearest.set(courseId, deadline)
    }
  }
  return nearest
}

/**
 * One row per course for the "This week by course" card, sorted by risk.
 * Each course is measured against its OWN weekly target (never a combined total).
 * Hours done = completed study sessions this week (same rule as `selectWeeklyProgress`).
 */
export function selectCourseWeek(
  progress: StudyProgress[],
  sessions: StudySession[],
  assignments: Assignment[],
  projects: Project[],
  exams: Exam[],
  courses: CourseLookup,
  now: Date,
): CourseWeekItem[] {
  const nextDeadlines = selectNextDeadlines(assignments, projects, exams, now)

  return selectWeeklyProgress(progress, sessions, courses, now)
    .map(({ course, hoursDone, goalHours: hoursTarget }) => {
      const expectedHours = expectedHoursByNow(hoursTarget, now)
      const nextDeadline = nextDeadlines.get(course.id) ?? null
      // Overdue work counts as due "now" for the pace rule (never less than −1, so the urgency stays sane)
      const daysUntil = nextDeadline ? (nextDeadline.overdue ? Math.min(-1, nextDeadline.daysUntil) : nextDeadline.daysUntil) : null
      return {
        course,
        hoursDone,
        hoursTarget,
        expectedHours,
        actualPercent: hoursTarget > 0 ? clampPercent((hoursDone / hoursTarget) * 100) : 0,
        expectedPercent: hoursTarget > 0 ? clampPercent((expectedHours / hoursTarget) * 100) : 0,
        nextDeadline,
        status: getPaceStatus(hoursDone, expectedHours, daysUntil, now),
        riskScore: getRiskScore(hoursDone, expectedHours, hoursTarget, daysUntil),
      }
    })
    .sort(compareByRisk)
}

// ── Reminders ─────────────────────────────────────────────────────────

/** Newest notifications first. */
export function selectLatestNotifications(notifications: AppNotification[], limit = 5): AppNotification[] {
  return [...notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)
}
