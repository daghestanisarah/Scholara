/**
 * Per-course weekly pace (D-032, D-033): hours done vs. each course's own weekly target, the next
 * deadline and the pace status. Used by the Overview, My Courses and Course Details, so they always agree.
 */
import { clampPercent, isOpenTask, toPercent } from '@/lib/academics'
import { compareByRisk, expectedHoursByNow, getPaceStatus, getRiskScore, paceSessionDay, paceStatusLabel, type PaceStatus } from '@/lib/coursePace'
import type { CourseLookup } from '@/lib/courses'
import { calendarDaysBetween, startOfWeek } from '@/lib/dates'
import { EXAM_TYPE_LABEL } from '@/lib/labels'
import { sessionHours } from '@/lib/sessions'
import type { Assignment, Course, Exam, ID, ISODateString, Project, StudyProgress, StudySession } from '@/types'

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
  /** Also list courses without a weekly target (My Courses, Course Details), with a goal of 0. */
  everyCourse = false,
): WeeklyProgressItem[] {
  const weekStart = startOfWeek(now)
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 7)

  const completedThisWeek = sessions.filter((session) => {
    const start = new Date(session.start)
    return session.status === 'completed' && start >= weekStart && start < weekEnd
  })

  const goals = progress.map((record) => ({ courseId: record.courseId, goalHours: record.weeklyGoalHours }))
  if (everyCourse) {
    // A course with no progress yet (just added, D-059) shows with no weekly goal
    const withProgress = new Set(progress.map((record) => record.courseId))
    for (const courseId of courses.keys()) if (!withProgress.has(courseId)) goals.push({ courseId, goalHours: 0 })
  }

  return goals.flatMap(({ courseId, goalHours }) => {
    const course = courses.get(courseId)
    if (!course || (goalHours <= 0 && !everyCourse)) return []
    const hoursDone = completedThisWeek
      .filter((session) => session.courseId === courseId)
      .reduce((total, session) => total + sessionHours(session), 0)
    return [{ course, hoursDone, goalHours, percent: toPercent(hoursDone, goalHours) }]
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
  /** 0 = no weekly target yet: pages say so instead of showing a bar and a status (D-064). */
  hoursTarget: number
  expectedHours: number
  /** Bar fill, 0–100: hoursDone / hoursTarget. */
  actualPercent: number
  /** Marker position, 0–100: expectedHours / hoursTarget. */
  expectedPercent: number
  nextDeadline: NextDeadline | null
  status: PaceStatus
  /** What the student reads for `status` right now ("Start tomorrow" from 20:00, see `paceStatusLabel`). */
  statusLabel: string
  /** "today", or "tomorrow" from 20:00: when a study session can still happen. */
  sessionDay: 'today' | 'tomorrow'
  riskScore: number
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
  /** Also list courses without a weekly target (My Courses, Course Details), with a goal of 0. */
  everyCourse = false,
): CourseWeekItem[] {
  const nextDeadlines = selectNextDeadlines(assignments, projects, exams, now)

  return selectWeeklyProgress(progress, sessions, courses, now, everyCourse)
    .map(({ course, hoursDone, goalHours: hoursTarget }) => {
      const expectedHours = expectedHoursByNow(hoursTarget, now)
      const nextDeadline = nextDeadlines.get(course.id) ?? null
      // Overdue work counts as due "now" for the pace rule (never less than −1, so the urgency stays sane)
      const daysUntil = nextDeadline ? (nextDeadline.overdue ? Math.min(-1, nextDeadline.daysUntil) : nextDeadline.daysUntil) : null
      const status = getPaceStatus(hoursDone, expectedHours, daysUntil, now)
      return {
        course,
        hoursDone,
        hoursTarget,
        expectedHours,
        actualPercent: hoursTarget > 0 ? clampPercent((hoursDone / hoursTarget) * 100) : 0,
        expectedPercent: hoursTarget > 0 ? clampPercent((expectedHours / hoursTarget) * 100) : 0,
        nextDeadline,
        status,
        statusLabel: paceStatusLabel(status, now),
        sessionDay: paceSessionDay(now),
        riskScore: getRiskScore(hoursDone, expectedHours, hoursTarget, daysUntil),
      }
    })
    .sort(compareByRisk)
}
