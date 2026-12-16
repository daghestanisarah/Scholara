/**
 * Pure functions that turn Overview data into what each card displays.
 * Nothing here invents values: everything is filtered, sorted or calculated
 * from the existing mock data (via the service layer).
 */
import { toDateOnly } from '@/lib/academicCalendar'
import { formatHours, isOpenTask, spellCount } from '@/lib/academics'
import { addDays, calendarDaysBetween, isSameDay, startOfDay, startOfWeek } from '@/lib/dates'
import { ASSIGNMENT_TYPE_LABEL } from '@/lib/labels'
import { effectiveEstimate } from '@/lib/materialEstimate'
import { sessionHours } from '@/lib/sessions'
import type {
  AcademicEvent,
  AppNotification,
  Assignment,
  Complexity,
  Course,
  CourseMaterial,
  Exam,
  ID,
  ISODateString,
  Priority,
  Project,
  SemesterSetup,
  StudySession,
  TaskStatus,
} from '@/types'

// ── "Set up your semester" checklist (D-046) ─────────────────────────

export type SetupStepKey = 'courses' | 'calendar' | 'materials' | 'preferences' | 'plan'

/** Which steps are done: courses, the calendar and the estimates follow from the data, the others are recorded. */
export function selectSetupSteps(input: {
  hasCalendar: boolean
  courses: Course[]
  materials: CourseMaterial[]
  setup: SemesterSetup | undefined
}): Record<SetupStepKey, boolean> {
  const estimated = new Set(input.materials.filter((material) => effectiveEstimate(material)).map((material) => material.courseId))
  return {
    courses: input.courses.length > 0,
    calendar: input.hasCalendar,
    materials: input.courses.length > 0 && input.courses.every((course) => estimated.has(course.id)),
    preferences: Boolean(input.setup?.preferencesChecked),
    plan: Boolean(input.setup?.planAccepted),
  }
}

// ── Today's study plan ────────────────────────────────────────────────

export interface StudyPlan {
  today: StudySession[]
  /** Next sessions after today, only when today has none or all of them are done. */
  comingUp: StudySession[]
}

/**
 * Today's sessions (all of them, up to `maxItems`). "Coming up" (the next sessions after today) only
 * when today has nothing left to do: up to `minItems` on a free day, at least one when all of today's
 * sessions are completed. A day with open sessions shows just those (keeps the Overview short).
 */
export function selectStudyPlan(sessions: StudySession[], now: Date, minItems = 3, maxItems = 4): StudyPlan {
  const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start))
  const today = sorted.filter((session) => isSameDay(session.start, now)).slice(0, maxItems)
  if (today.some((session) => session.status !== 'completed')) return { today, comingUp: [] }
  const tomorrowStart = startOfDay(now)
  tomorrowStart.setDate(tomorrowStart.getDate() + 1)
  const comingUp = sorted
    .filter((session) => new Date(session.start) >= tomorrowStart)
    .slice(0, Math.max(1, minItems - today.length))
  return { today, comingUp }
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

/** "about 1 hour", "about 2.5 hours" (rounded to one decimal). */
function aboutHours(hours: number): string {
  const rounded = Math.round(hours * 10) / 10
  return `about ${formatHours(rounded)} ${rounded === 1 ? 'hour' : 'hours'}`
}

/** The sessions part of the subtitle, following today's progress (D-033). */
function sessionsSentence(today: StudySession[]): string {
  const total = today.length
  if (total === 0) return 'No study sessions planned today.'
  const done = today.filter((session) => session.status === 'completed').length
  if (done === total) {
    if (total === 1) return 'You finished today’s study session.'
    if (total === 2) return 'You finished both study sessions today.'
    return `You finished all ${spellCount(total).toLowerCase()} study sessions today.`
  }
  if (done > 0) {
    const left = today.filter((session) => session.status !== 'completed').reduce((sum, session) => sum + sessionHours(session), 0)
    return `${done} of ${total} study sessions done, ${aboutHours(left)} to go.`
  }
  const hours = today.reduce((sum, session) => sum + sessionHours(session), 0)
  return `${spellCount(total)} study ${total === 1 ? 'session' : 'sessions'} today, ${aboutHours(hours)}.`
}

/**
 * The Overview's calm subtitle (D-032, D-033), e.g. "Two study sessions today, about 2.5 hours. Nothing
 * overdue. You’re on top of things." The first part follows today's progress ("1 of 2 study sessions
 * done, about 1 hour to go."). Only overdue work (the same rule as Assignments) is called out.
 * `deadlines` = all open items (`selectUpcomingDeadlines`).
 */
export function buildOverviewSubtitle(sessions: StudySession[], deadlines: DeadlineItem[], now: Date): string {
  const sessionsPart = sessionsSentence(sessions.filter((session) => isSameDay(session.start, now)))

  const overdue = deadlines.filter((item) => item.isOverdue).length
  const attentionPart =
    overdue === 0
      ? 'Nothing overdue. You’re on top of things.'
      : `${spellCount(overdue)} ${overdue === 1 ? 'thing needs' : 'things need'} your attention.`

  return `${sessionsPart} ${attentionPart}`
}

// ── Focus card ────────────────────────────────────────────────────────

export interface FocusItem {
  id: ID
  kind: 'assignment' | 'project'
  title: string
  courseId: ID
  dueDate: ISODateString
  /** Calendar days since it was due: 0 = earlier today, 1 = yesterday, … */
  daysOverdue: number
  /** The student's estimate in hours; 0 = not set. */
  estimatedHours: number
  /** Current (open) status, restored by Undo after "Mark as submitted". */
  status: TaskStatus
}

/**
 * Overdue open assignments and projects, OLDEST first (D-033). Same rule as the subtitle and the
 * Assignments page: open (not submitted/graded) and past the due date.
 */
export function selectFocusItems(assignments: Assignment[], projects: Project[], now: Date): FocusItem[] {
  const toItem = (task: Assignment | Project, kind: FocusItem['kind']): FocusItem => ({
    id: task.id,
    kind,
    title: task.title,
    courseId: task.courseId,
    dueDate: task.dueDate,
    daysOverdue: Math.max(0, calendarDaysBetween(task.dueDate, now)),
    estimatedHours: task.estimatedHours,
    status: task.status,
  })
  const overdue = (task: Assignment | Project) => isOpenTask(task.status) && new Date(task.dueDate) < now
  return [
    ...assignments.filter(overdue).map((task) => toItem(task, 'assignment')),
    ...projects.filter(overdue).map((task) => toItem(task, 'project')),
  ].sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

// ── This week timeline ────────────────────────────────────────────────

export interface TimelineDeadline {
  id: ID
  kind: 'assignment' | 'project' | 'exam'
  title: string
  courseId: ID
  date: ISODateString
}

export interface TimelineDay {
  /** Midnight at the start of the day. */
  date: Date
  isToday: boolean
  isPast: boolean
  /** Hours of completed sessions. */
  studiedHours: number
  /** Hours of sessions still planned (not done yet). */
  plannedHours: number
  missedHours: number
  missedCount: number
  /** Hours scheduled that day: completed + planned + missed (the bar's outline, D-036). */
  totalHours: number
  /** Open assignments/projects due this day and exams on this day, earliest first. */
  deadlines: TimelineDeadline[]
  /**
   * Semester calendar dates (D-037) that START this day: a running period shows only on its first
   * day, so it doesn't repeat every day of the week.
   */
  dates: AcademicEvent[]
}

export interface WeekTimeline {
  days: TimelineDay[]
  /** Completed hours this week (same rule as the weekly progress and the planner). */
  studiedHours: number
  /** Hours of every session this week: completed, planned and missed (the planner's "Planned"). */
  totalHours: number
  /** The busiest day's scheduled hours incl. missed (`TimelineDay.totalHours`), for scaling the bars (0 when the week is empty). */
  maxDayHours: number
}

/**
 * The current Monday–Sunday week, one entry per day (D-033, D-036): studied, still-planned and missed
 * hours with their total, and the deadlines on that day. Sessions count on the day they start (same as the planner).
 */
export function selectWeekTimeline(
  sessions: StudySession[],
  assignments: Assignment[],
  projects: Project[],
  exams: Exam[],
  now: Date,
  events: AcademicEvent[] = [],
): WeekTimeline {
  const weekStart = startOfWeek(now)
  const today = startOfDay(now)
  const deadlines: TimelineDeadline[] = [
    ...assignments
      .filter((task) => isOpenTask(task.status))
      .map((task) => ({ id: task.id, kind: 'assignment' as const, title: task.title, courseId: task.courseId, date: task.dueDate })),
    ...projects
      .filter((task) => isOpenTask(task.status))
      .map((task) => ({ id: task.id, kind: 'project' as const, title: task.title, courseId: task.courseId, date: task.dueDate })),
    ...exams.map((exam) => ({ id: exam.id, kind: 'exam' as const, title: exam.title, courseId: exam.courseId, date: exam.date })),
  ].sort((a, b) => a.date.localeCompare(b.date))

  const hoursOf = (list: StudySession[]) => list.reduce((total, session) => total + sessionHours(session), 0)
  const days = Array.from({ length: 7 }, (_, index): TimelineDay => {
    const date = addDays(weekStart, index)
    const daySessions = sessions.filter((session) => isSameDay(session.start, date))
    const studiedHours = hoursOf(daySessions.filter((session) => session.status === 'completed'))
    const plannedHours = hoursOf(daySessions.filter((session) => session.status === 'planned'))
    const missedHours = hoursOf(daySessions.filter((session) => session.status === 'missed'))
    return {
      date,
      isToday: isSameDay(date, today),
      isPast: date < today,
      studiedHours,
      plannedHours,
      missedHours,
      missedCount: daySessions.filter((session) => session.status === 'missed').length,
      totalHours: studiedHours + plannedHours + missedHours,
      deadlines: deadlines.filter((deadline) => isSameDay(deadline.date, date)),
      dates: events.filter((event) => event.start === toDateOnly(date)),
    }
  })

  const sum = (hours: (day: TimelineDay) => number) => days.reduce((total, day) => total + hours(day), 0)
  return {
    days,
    studiedHours: sum((day) => day.studiedHours),
    totalHours: sum((day) => day.totalHours),
    maxDayHours: Math.max(0, ...days.map((day) => day.totalHours)),
  }
}

// ── Reminders ─────────────────────────────────────────────────────────

/**
 * The Overview's reminders (D-033): the newest UNREAD notifications, at most `limit`. Overdue alerts
 * are left out here, because the focus card already shows overdue work (one signal per fact); they
 * stay in the bell. `notifications` = what the student sees (enabled types).
 */
export function selectUnreadReminders(notifications: AppNotification[], limit = 3): AppNotification[] {
  return notifications
    .filter((notification) => !notification.read && notification.type !== 'overdue')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
}
