/**
 * "Plan for me" (phase 3, D-043–D-045): suggests study sessions from fixed rules (not AI).
 * Pure functions: no React, no services; `now` is passed in, so the same data always gives the
 * same plan.
 *
 * - Demand: what each target still needs. A target is an exam window (an exact exam, else the
 *   calendar's period with its earliest date, D-037) or an open assignment or project.
 * - Supply: the student's study days and preferred times, minus classes and existing sessions
 *   (15 min gap around each), up to the daily target. Longer days (up to +50%) only when the
 *   student allows them for this plan (`PlanOptions`).
 * - Fixes: when something doesn't fit, the plan runs again with each extra time, study day or
 *   longer days, and offers the ones that would help, with how much they cover.
 * - Placement: earliest deadline first; each target's sessions are spread evenly over its days;
 *   an exam's "Final review" is its last session.
 */
import type {
  AcademicEvent,
  Assignment,
  Complexity,
  Course,
  CourseMaterial,
  Exam,
  ExamCoverage,
  ExamType,
  ID,
  PlanFix,
  PlanHorizon,
  PlanOptions,
  PlanShortfall,
  PlanSummary,
  PlanTarget,
  Project,
  RelatedItem,
  StudyPlan,
  StudyPreferences,
  StudySession,
  StudySessionType,
  StudyTimeOfDay,
  SuggestedSession,
  Weekday,
} from '@/types'
import { isOpenTask } from './academics'
import { dayMonth, earliestDate, examWindow, isVague, teachingWeekNumber, toDateOnly } from './academicCalendar'
import { addDays, atMinutes, calendarDaysBetween, formatShortDate, formatTime, minutesOfDay, startOfDay, startOfWeek, weekdayIndex } from './dates'
import { effectiveEstimate, formatEstimate, sessionSplit } from './materialEstimate'
import { STUDY_TIME_PLURAL, STUDY_TIME_RANGES, STUDY_TIMES, WEEKDAY_LABEL, WEEKDAYS } from './studyTimes'
import { orderedWeekdays } from './weekStart'
import { classesOnDay } from './timetable'

// ── Rules (D-044) ─────────────────────────────────────────────────────

/** How much of a material's time is needed again: never studied / studied once / fully covered. */
export const REVIEW_FACTOR = { never: 1, once: 0.5, covered: 0.25 } as const
export type StudyState = keyof typeof REVIEW_FACTOR

/** Shortest suggested session (and shortest review of a covered material). */
export const MIN_SUGGESTION_MINUTES = 30
/** Free time kept before and after every class and session. */
export const GAP_MINUTES = 15
/** With "Allow longer days", a day may go this far past the daily target ("Longer day"). */
export const STRETCH_FACTOR = 1.5
/** A shortfall is amber only when the deadline is this close (days). */
export const URGENT_DAYS = 2
/** Weeks offered when the student edits an exam's coverage. */
export const MAX_TEACHING_WEEK = 16

/** Hours when an assignment or project has no estimate (D-044). */
export const DEFAULT_TASK_HOURS: Record<'assignment' | 'project', Record<Complexity, number>> = {
  assignment: { low: 2, medium: 4, high: 6 },
  project: { low: 6, medium: 12, high: 20 },
}

const STEP = 15
const DAY_MINUTES = 24 * 60

function round15(minutes: number): number {
  return Math.round(minutes / STEP) * STEP
}

/** "about 2 h", "about 45 min" */
function aboutText(minutes: number): string {
  return `about ${formatEstimate(minutes).short.slice(1)}`
}

// ── Exam coverage ─────────────────────────────────────────────────────

/** A midterm covers weeks 1 to the week before it; a final covers every week. */
export function defaultCoverage(type: Extract<ExamType, 'midterm' | 'final'>, examWeek: number): ExamCoverage {
  return type === 'midterm' ? { fromWeek: 1, toWeek: Math.max(1, examWeek - 1) } : { fromWeek: 1 }
}

/** The weeks an exam covers: the student's choice, else the default. */
export function examCoverage(
  exam: Pick<Exam, 'type' | 'date' | 'coverage'>,
  weekOne: Date,
): { coverage: ExamCoverage; isDefault: boolean } {
  if (exam.coverage) return { coverage: exam.coverage, isDefault: false }
  const type = exam.type === 'midterm' ? 'midterm' : 'final'
  return { coverage: defaultCoverage(type, teachingWeekNumber(new Date(exam.date), weekOne)), isDefault: true }
}

/** Materials without a week count only when the coverage runs to the last week (finals by default). */
export function coversMaterial(coverage: ExamCoverage, material: Pick<CourseMaterial, 'week'>): boolean {
  if (material.week === undefined) return coverage.toWeek === undefined
  return material.week >= coverage.fromWeek && (coverage.toWeek === undefined || material.week <= coverage.toWeek)
}

/** "Weeks 1–11", "Week 5", "All weeks", "Week 4 onwards" */
export function coverageText(coverage: ExamCoverage): string {
  const { fromWeek, toWeek } = coverage
  if (toWeek === undefined) return fromWeek <= 1 ? 'All weeks' : `Week ${fromWeek} onwards`
  return fromWeek === toWeek ? `Week ${fromWeek}` : `Weeks ${fromWeek}–${toWeek}`
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1)
}

// ── Demand ────────────────────────────────────────────────────────────

/**
 * Time a material still needs for an exam: never studied → its estimate; studied (less than the
 * estimate) → half of what is left; fully covered → a quarter of the estimate, at least 30 min.
 */
export function materialNeed(estimateMinutes: number, completedMinutes: number): { state: StudyState; minutes: number } {
  if (completedMinutes <= 0) return { state: 'never', minutes: round15(estimateMinutes * REVIEW_FACTOR.never) }
  if (completedMinutes < estimateMinutes) {
    const minutes = round15((estimateMinutes - completedMinutes) * REVIEW_FACTOR.once)
    return { state: 'once', minutes: Math.max(MIN_SUGGESTION_MINUTES, minutes) }
  }
  return { state: 'covered', minutes: Math.max(MIN_SUGGESTION_MINUTES, round15(estimateMinutes * REVIEW_FACTOR.covered)) }
}

/** The last session before an exam: 1 / 1.5 / 2 h by weight (<20%, 20–35%, >35%), +30 min with High material. */
export function finalReviewMinutes(weight: number | undefined, hasHighMaterial: boolean): number {
  const base = weight === undefined || (weight >= 20 && weight <= 35) ? 90 : weight < 20 ? 60 : 120
  return base + (hasHighMaterial ? 30 : 0)
}

/** An assignment's or project's estimate in minutes, with a default by complexity when it has none. */
export function taskEstimateMinutes(kind: 'assignment' | 'project', estimatedHours: number, complexity: Complexity): number {
  return (estimatedHours > 0 ? estimatedHours : DEFAULT_TASK_HOURS[kind][complexity]) * 60
}

/**
 * When the work should be done: exams by the end of the day before; assignments and projects a day
 * before the due date (2 days for High). If that has passed: 2 h before the deadline. Null = too late.
 */
export function readyBy(kind: 'exam' | 'task', deadline: Date, now: Date, complexity?: Complexity): Date | null {
  const ideal = kind === 'exam' ? startOfDay(deadline) : addDays(deadline, complexity === 'high' ? -2 : -1)
  if (ideal > now) return ideal
  const fallback = new Date(deadline.getTime() - 2 * 3_600_000)
  return fallback > now ? fallback : null
}

// ── Supply ────────────────────────────────────────────────────────────

export interface Span {
  start: Date
  end: Date
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

/**
 * Minutes on the clock from `day`'s midnight to `date` (negative = before the day), so they match
 * `atMinutes` also on a day with a daylight-saving change.
 */
function offsetMinutes(date: Date, day: Date): number {
  return calendarDaysBetween(day, date) * DAY_MINUTES + minutesOfDay(date)
}

/**
 * Free time on `day` inside the preferred times, minus `busy` (classes and sessions, each with a
 * 15 min gap), between `from` and `until`. Starts and ends on 15-minute steps.
 */
export function freeSlots(day: Date, times: StudyTimeOfDay[], busy: Span[], bounds: { from?: Date; until?: Date } = {}): Span[] {
  const ranges = times
    .map((time) => [toMinutes(STUDY_TIME_RANGES[time].start), toMinutes(STUDY_TIME_RANGES[time].end)] as [number, number])
    .sort((a, b) => a[0] - b[0])
  // Merge touching ranges (afternoon + evening = one block)
  const merged: [number, number][] = []
  for (const range of ranges) {
    const last = merged.at(-1)
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else merged.push([...range])
  }
  const lower = bounds.from ? Math.ceil(Math.max(0, offsetMinutes(bounds.from, day) + (bounds.from.getTime() % 60_000 !== 0 ? 1 : 0)) / STEP) * STEP : 0
  const upper = bounds.until ? Math.min(DAY_MINUTES, Math.floor(offsetMinutes(bounds.until, day) / STEP) * STEP) : DAY_MINUTES
  const blocked = busy
    .map((span) => [offsetMinutes(span.start, day) - GAP_MINUTES, offsetMinutes(span.end, day) + GAP_MINUTES] as [number, number])
    .filter(([start, end]) => end > 0 && start < DAY_MINUTES)
    .sort((a, b) => a[0] - b[0])

  const free: Span[] = []
  for (const [rangeStart, rangeEnd] of merged) {
    let cursor = Math.max(rangeStart, lower)
    const stop = Math.min(rangeEnd, upper)
    for (const [busyStart, busyEnd] of blocked) {
      if (busyEnd <= cursor) continue
      if (busyStart >= stop) break
      pushSlot(free, day, cursor, Math.min(busyStart, stop))
      cursor = Math.max(cursor, busyEnd)
    }
    pushSlot(free, day, cursor, stop)
  }
  return free
}

function pushSlot(free: Span[], day: Date, start: number, end: number) {
  const from = Math.ceil(start / STEP) * STEP
  const to = Math.floor(end / STEP) * STEP
  if (to - from >= STEP) free.push({ start: atMinutes(day, from), end: atMinutes(day, to) })
}

/** The student's study days from today to the day of `until` (not included when `until` is its midnight). */
export function studyDaysUntil(now: Date, until: Date, studyDays: StudyPreferences['studyDays']): Date[] {
  const last = startOfDay(new Date(until.getTime() - 1))
  const days: Date[] = []
  for (let day = startOfDay(now); day <= last; day = addDays(day, 1)) {
    if (studyDays.includes(WEEKDAYS[(weekdayIndex(day) + 6) % 7])) days.push(day)
  }
  return days
}

/** Where a horizon ends: the start of next week (D-069), 14 days from today, or no limit. */
export function horizonEnd(horizon: PlanHorizon, now: Date): Date | null {
  if (horizon === 'week') return addDays(startOfWeek(now), 7)
  if (horizon === 'two_weeks') return addDays(startOfDay(now), 14)
  return null
}

/**
 * Index of each of `count` items spread evenly over `dayCount` days (centred in equal parts):
 * 4 sessions over 6 days → days 0, 2, 3, 5.
 */
export function spreadIndexes(count: number, dayCount: number): number[] {
  return Array.from({ length: count }, (_, index) => Math.min(dayCount - 1, Math.floor(((index + 0.5) * dayCount) / count)))
}

// ── The generator ─────────────────────────────────────────────────────

export interface StudyPlanInput {
  now: Date
  horizon: PlanHorizon
  preferences: StudyPreferences
  /** First day of teaching week 1 (`teachingWeekOne`, with the student's current week as fallback). */
  weekOne: Date
  courses: Course[]
  exams: Exam[]
  events: AcademicEvent[]
  assignments: Assignment[]
  projects: Project[]
  materials: CourseMaterial[]
  sessions: StudySession[]
  /** For this plan only (the fixes the student chose). */
  options?: PlanOptions
}

interface Chunk {
  /** Spacing key: the material or task (no two on the same day when avoidable). */
  itemKey: string
  minutes: number
  type: StudySessionType
  relatedTo?: RelatedItem
  titleBase: string
  reason: string
  isFinalReview: boolean
}

interface Placed extends Chunk, Span {
  courseId: ID
  targetKey: string
}

interface TargetDraft {
  target: PlanTarget
  sortCode: string
  readyBy: Date
  deadline: Date
  /** Built when the target's turn comes, so earlier suggestions count as planned time. */
  chunks: () => { work: Chunk[]; review: Chunk[] }
}

function refKey(ref: RelatedItem): string {
  return `${ref.type}:${ref.id}`
}

function sameRef(a: RelatedItem | undefined, b: RelatedItem): boolean {
  return a?.type === b.type && a.id === b.id
}

function minutesOf(span: { start: Date | string; end: Date | string }): number {
  return Math.round((new Date(span.end).getTime() - new Date(span.start).getTime()) / 60_000)
}

/** Splits `minutes` into sessions no longer than the longest session (each at least 30 min). */
function splitChunks(minutes: number, maxSessionMinutes: number): number[] {
  const split = sessionSplit(minutes, Math.max(MIN_SUGGESTION_MINUTES, maxSessionMinutes))
  return Array.from({ length: split.count }, () => Math.max(MIN_SUGGESTION_MINUTES, split.sessionMinutes))
}

/** Suggests study sessions for the horizon (D-043), with the fixes that would help when time is short. Same input → same plan. */
export function planStudy(input: StudyPlanInput): StudyPlan {
  const plan = planOnce(input)
  const fixes = planFixes(input, plan)
  return fixes.length === 0 ? plan : { ...plan, fixes }
}

/** At most this many fixes are offered (one per kind). */
const MAX_FIXES = 2

function shortMinutes(plan: StudyPlan): number {
  return plan.shortfalls.reduce((sum, shortfall) => sum + shortfall.minutes, 0)
}

/**
 * What would cover some of the time short (D-045): each preferred time not used yet, each day that
 * isn't a study day, and longer days, each measured by planning again with it. The best of each kind,
 * the one covering most first, at most two. Never "Also study on …" when every day is a study day.
 */
export function planFixes(input: StudyPlanInput, plan: StudyPlan = planOnce(input)): PlanFix[] {
  const short = shortMinutes(plan)
  if (short === 0) return []
  const options = input.options ?? {}
  const { preferences } = input
  const times = new Set([...preferences.preferredStudyTimes, ...(options.extraTimes ?? [])])
  const days = new Set([...preferences.studyDays, ...(options.extraDays ?? [])])
  const candidates: Omit<PlanFix, 'minutes' | 'text'>[] = [
    ...STUDY_TIMES.filter((time) => !times.has(time)).map((time) => ({
      kind: 'times' as const,
      label: `Also use ${STUDY_TIME_PLURAL[time]}`,
      options: { ...options, extraTimes: [...(options.extraTimes ?? []), time] },
    })),
    ...orderedWeekdays().filter((day) => !days.has(day)).map((day) => ({
      kind: 'days' as const,
      label: `Also study on ${WEEKDAY_LABEL[day].long}s`,
      options: { ...options, extraDays: [...(options.extraDays ?? []), day] },
    })),
    ...(options.longerDays
      ? []
      : [
          {
            kind: 'longer_days' as const,
            label: `Allow longer days (up to ${formatEstimate(preferences.dailyStudyHours * 60 * STRETCH_FACTOR).short.slice(1)})`,
            options: { ...options, longerDays: true },
          },
        ]),
  ]
  const best = new Map<PlanFix['kind'], PlanFix>()
  for (const candidate of candidates) {
    const minutes = short - shortMinutes(planOnce({ ...input, options: candidate.options }))
    if (minutes < STEP) continue
    const current = best.get(candidate.kind)
    if (!current || minutes > current.minutes) best.set(candidate.kind, { ...candidate, minutes, text: `This covers ${aboutText(minutes)}` })
  }
  return [...best.values()].sort((a, b) => b.minutes - a.minutes).slice(0, MAX_FIXES)
}

function planOnce(input: StudyPlanInput): StudyPlan {
  const { now, preferences, weekOne, courses, events, sessions } = input
  const options = input.options ?? {}
  const studyTimes = [...new Set([...preferences.preferredStudyTimes, ...(options.extraTimes ?? [])])]
  const studyDays: Weekday[] = [...new Set([...preferences.studyDays, ...(options.extraDays ?? [])])]
  const courseCode = new Map(courses.map((course) => [course.id, course.code]))
  const code = (courseId: ID) => courseCode.get(courseId) ?? 'Course'
  const active = sessions.filter((session) => session.status !== 'missed')
  const placed: Placed[] = []
  const dailyTarget = Math.max(MIN_SUGGESTION_MINUTES, Math.round(preferences.dailyStudyHours * 60))
  const maxSession = preferences.maxSessionMinutes

  /** Completed time linked to `ref` (any date). */
  const completedFor = (ref: RelatedItem) =>
    sessions.filter((s) => s.status === 'completed' && sameRef(s.relatedTo, ref)).reduce((sum, s) => sum + minutesOf(s), 0)

  /**
   * Planned time still ahead that matches, ending after `after` (if given) and by `until`: saved
   * sessions and this run's suggestions. Subtracted from a target's need, so running again (after
   * accepting some suggestions) doesn't plan the same work twice.
   */
  const plannedFor = (match: (item: { relatedTo?: RelatedItem; title: string; courseId: ID }) => boolean, until: Date, after?: Date) => {
    const from = after && after > now ? after : now
    return [
      ...sessions.filter((s) => s.status === 'planned' && new Date(s.end) > from && new Date(s.end) <= until && match(s)),
      ...placed.filter((p) => p.end > from && p.end <= until && match({ relatedTo: p.relatedTo, title: p.titleBase, courseId: p.courseId })),
    ].reduce((sum, s) => sum + minutesOf(s), 0)
  }

  const drafts: TargetDraft[] = []
  const undated: string[] = []

  // Exams: each course's midterm and final (quizzes are not planned yet)
  for (const course of [...courses].sort((a, b) => a.code.localeCompare(b.code) || a.id.localeCompare(b.id))) {
    /** The midterm's day: for the final, material studied (or planned) before it counts as studied. */
    let earlier: Date | undefined
    for (const type of ['midterm', 'final'] as const) {
      const window = examWindow(course.id, type, events, input.exams)
      if (!window) {
        if (type === 'final') undated.push(course.code)
        continue
      }
      const deadline = window.kind === 'exact' ? new Date(window.exam.date) : earliestDate(window.event)
      const previous = earlier
      if (type === 'midterm') earlier = startOfDay(deadline)
      if (window.kind === 'exact' && window.exam.grade !== undefined) continue
      const ready = readyBy('exam', deadline, now)
      if (!ready) continue
      const exam = window.kind === 'exact' ? window.exam : null
      const { coverage } = exam
        ? examCoverage(exam, weekOne)
        : { coverage: defaultCoverage(type, teachingWeekNumber(deadline, weekOne)) }
      const label = `${course.code} ${type}`
      const when =
        window.kind === 'exact'
          ? `${type === 'midterm' ? 'Midterm' : 'Final exam'} on ${formatShortDate(deadline)}`
          : `${type === 'midterm' ? 'Midterms' : 'Final exams'} start ${isVague(window.event) ? `~${dayMonth(deadline)} (dates TBA)` : formatShortDate(deadline)}`
      const covers = `covers ${lowerFirst(coverageText(coverage))}`
      const key = window.kind === 'exact' ? `exam:${window.exam.id}` : `period:${window.event.id}:${course.id}`
      const reviewTitle = `${label}: final review`
      drafts.push({
        target: {
          key,
          kind: 'exam',
          courseId: course.id,
          label,
          deadline: deadline.toISOString(),
          readyBy: ready.toISOString(),
          ...(exam && { relatedTo: { type: 'exam', id: exam.id } }),
        },
        sortCode: course.code,
        readyBy: ready,
        deadline,
        chunks: () => {
          const covered = input.materials
            .filter((material) => material.courseId === course.id && coversMaterial(coverage, material))
            .map((material) => ({ material, estimate: effectiveEstimate(material) }))
            .filter((entry): entry is { material: CourseMaterial; estimate: NonNullable<typeof entry.estimate> } => entry.estimate !== null)
            .sort(
              (a, b) =>
                (a.material.week ?? 99) - (b.material.week ?? 99) ||
                a.material.title.localeCompare(b.material.title) ||
                a.material.id.localeCompare(b.material.id),
            )
          const work: Chunk[] = []
          for (const { material, estimate } of covered) {
            const ref: RelatedItem = { type: 'material', id: material.id }
            const matches = (item: { relatedTo?: RelatedItem }) => sameRef(item.relatedTo, ref)
            const studied = completedFor(ref) + (previous ? plannedFor(matches, previous) : 0)
            const need = materialNeed(estimate.estimatedMinutes, studied)
            const left = need.minutes - plannedFor(matches, ready, previous)
            if (left < STEP) continue
            const minutes = Math.max(MIN_SUGGESTION_MINUTES, round15(left))
            const status =
              need.state === 'never'
                ? `${aboutText(minutes)} left`
                : need.state === 'once'
                  ? `studied before, ${aboutText(minutes)} of review left`
                  : `already covered, ${aboutText(minutes)} to review`
            for (const length of splitChunks(minutes, maxSession)) {
              work.push({
                itemKey: refKey(ref),
                minutes: length,
                type: 'exam_prep',
                relatedTo: ref,
                titleBase: `${label} prep: ${material.title}`,
                reason: `${when}; ${covers}; ${status}`,
                isFinalReview: false,
              })
            }
          }
          const hasHigh = covered.some((entry) => entry.estimate.complexity === 'high')
          const reviewRef: RelatedItem | undefined = exam ? { type: 'exam', id: exam.id } : undefined
          const reviewPlanned = plannedFor(
            (item) => (reviewRef ? sameRef(item.relatedTo, reviewRef) : item.courseId === course.id && item.title.startsWith(reviewTitle)),
            ready,
            previous,
          )
          const reviewLeft = finalReviewMinutes(exam?.weight, hasHigh) - reviewPlanned
          const review: Chunk[] =
            reviewLeft < MIN_SUGGESTION_MINUTES
              ? []
              : splitChunks(round15(reviewLeft), maxSession).map((length) => ({
                  itemKey: `review:${key}`,
                  minutes: length,
                  type: 'exam_prep' as const,
                  ...(reviewRef && { relatedTo: reviewRef }),
                  titleBase: reviewTitle,
                  reason: `${when}; a last pass over ${lowerFirst(coverageText(coverage))}${hasHigh ? '; extra time for High-complexity material' : ''}`,
                  isFinalReview: true,
                }))
          return { work, review }
        },
      })
    }
  }

  // Open assignments (not quizzes) and projects
  const tasks = [
    ...input.assignments
      .filter((item) => isOpenTask(item.status) && item.type !== 'quiz')
      .map((item) => ({ kind: 'assignment' as const, item, milestones: null })),
    ...input.projects
      .filter((item) => isOpenTask(item.status))
      .map((item) => ({ kind: 'project' as const, item, milestones: item.milestones })),
  ]
  for (const { kind, item, milestones } of tasks) {
    const deadline = new Date(item.dueDate)
    const ready = readyBy('task', deadline, now, item.complexity)
    if (!ready) continue
    const ref: RelatedItem = { type: kind, id: item.id }
    const label = `${code(item.courseId)} ${item.title}`
    const early = ready.getTime() === addDays(deadline, item.complexity === 'high' ? -2 : -1).getTime()
    const aim = early ? (item.complexity === 'high' ? 'aiming to finish 2 days early (High complexity)' : 'aiming to finish a day early') : 'aiming to finish 2 h before'
    drafts.push({
      target: {
        key: `${kind}:${item.id}`,
        kind,
        courseId: item.courseId,
        label,
        deadline: deadline.toISOString(),
        readyBy: ready.toISOString(),
        relatedTo: ref,
      },
      sortCode: code(item.courseId),
      readyBy: ready,
      deadline,
      chunks: () => {
        const estimate = taskEstimateMinutes(kind, item.estimatedHours, item.complexity)
        const completed = completedFor(ref)
        const open = milestones?.filter((milestone) => !milestone.completed).length ?? 0
        const base =
          milestones && milestones.length > 0
            ? Math.min((estimate * open) / milestones.length, estimate - completed)
            : estimate - completed
        const left = base - plannedFor((other) => sameRef(other.relatedTo, ref), ready)
        if (left < STEP) return { work: [], review: [] }
        const minutes = Math.max(MIN_SUGGESTION_MINUTES, round15(left))
        const milestoneText = milestones && milestones.length > 0 ? `; ${open} of ${milestones.length} milestones open` : ''
        const reason = `Due ${formatShortDate(deadline)}, ${formatTime(deadline)}${milestoneText}; ${aboutText(minutes)} left; ${aim}`
        return {
          work: splitChunks(minutes, maxSession).map((length) => ({
            itemKey: refKey(ref),
            minutes: length,
            type: kind === 'assignment' ? 'assignment_work' : 'project_work',
            relatedTo: ref,
            titleBase: item.title,
            reason,
            isFinalReview: false,
          })),
          review: [],
        }
      },
    })
  }

  // Earliest deadline first; ties by course code, then id
  drafts.sort(
    (a, b) => a.readyBy.getTime() - b.readyBy.getTime() || a.sortCode.localeCompare(b.sortCode) || a.target.key.localeCompare(b.target.key),
  )

  // ── Placement ──
  // Minutes already on each day (saved sessions + this run's suggestions), kept as running totals
  const load = new Map<string, number>()
  const addLoad = (start: Date, minutes: number) => load.set(toDateOnly(start), (load.get(toDateOnly(start)) ?? 0) + minutes)
  for (const session of active) addLoad(new Date(session.start), minutesOf(session))
  const dayLoad = (day: Date) => load.get(toDateOnly(day)) ?? 0

  interface Neighbour extends Span {
    courseId: ID
    itemKey?: string
  }
  const activeItems: Neighbour[] = active.map((s) => ({
    start: new Date(s.start),
    end: new Date(s.end),
    courseId: s.courseId,
    itemKey: s.relatedTo && refKey(s.relatedTo),
  }))
  const dayItems = (day: Date): Neighbour[] => {
    const dayStart = startOfDay(day)
    const dayEnd = addDays(dayStart, 1)
    const saved = activeItems.filter((s) => s.start < dayEnd && s.end > dayStart)
    const suggested = placed.filter((p) => p.start < dayEnd && p.end > dayStart)
    return [...saved, ...suggested]
  }

  // Same material twice a day only when needed; past the daily target (up to +50%) only with longer days allowed
  const passes = [
    { repeat: false, cap: 1 },
    { repeat: true, cap: 1 },
  ]
  const stretchPasses = [
    { repeat: false, cap: STRETCH_FACTOR },
    { repeat: true, cap: STRETCH_FACTOR },
  ]

  const classCache = new Map<string, Span[]>()
  const classesOn = (day: Date): Span[] => {
    const key = toDateOnly(day)
    const cached = classCache.get(key)
    if (cached) return cached
    const classes = classesOnDay(courses, events, day)
    classCache.set(key, classes)
    return classes
  }

  /** Tries `chunk` on `day`; returns where it fits, preferring a course change from its neighbours. */
  const fitOnDay = (chunk: Chunk, courseId: ID, day: Date, until: Date, pass: { repeat: boolean; cap: number }, latest: boolean): Span | null => {
    if (dayLoad(day) + chunk.minutes > dailyTarget * pass.cap) return null
    const items = dayItems(day)
    if (!pass.repeat && items.some((item) => item.itemKey === chunk.itemKey)) return null
    const busy = [...classesOn(day), ...items]
    const slots = freeSlots(day, studyTimes, busy, { from: now, until })
    const candidates: Span[] = []
    for (const slot of slots) {
      if (minutesOf(slot) < chunk.minutes) continue
      candidates.push({ start: slot.start, end: new Date(slot.start.getTime() + chunk.minutes * 60_000) })
      candidates.push({ start: new Date(slot.end.getTime() - chunk.minutes * 60_000), end: slot.end })
    }
    if (candidates.length === 0) return null
    if (latest) candidates.reverse()
    // Alternate courses: fewest neighbours (the sessions just before and after) of the same course
    const sameCourse = (span: Span) => {
      const before = items.filter((item) => item.end <= span.start).sort((a, b) => b.end.getTime() - a.end.getTime())[0]
      const after = items.filter((item) => item.start >= span.end).sort((a, b) => a.start.getTime() - b.start.getTime())[0]
      return Number(before?.courseId === courseId) + Number(after?.courseId === courseId)
    }
    return candidates.reduce((best, span) => (sameCourse(span) < sameCourse(best) ? span : best))
  }

  /** Nearest days first: the ideal day, then one later, one earlier, two later… */
  const dayOrder = (days: Date[], ideal: number): Date[] => {
    const order = [days[ideal]]
    for (let step = 1; order.length < days.length; step++) {
      if (ideal + step < days.length) order.push(days[ideal + step])
      if (ideal - step >= 0) order.push(days[ideal - step])
    }
    return order
  }

  const tryPlace = (chunk: Chunk, draft: TargetDraft, days: Date[], ideal: number, until: Date, latest: boolean, stretch: boolean): boolean => {
    if (days.length === 0) return false
    for (const pass of stretch ? stretchPasses : passes) {
      for (const day of dayOrder(days, ideal)) {
        const span = fitOnDay(chunk, draft.target.courseId, day, until, pass, latest)
        if (span) {
          placed.push({ ...chunk, ...span, courseId: draft.target.courseId, targetKey: draft.target.key })
          addLoad(span.start, chunk.minutes)
          return true
        }
      }
    }
    return false
  }

  /**
   * Places `chunk`; if the whole doesn't fit, the largest piece that does (15-minute steps, both parts
   * at least 30 min), then the rest the same way, so a day's last free half hour or hour is used.
   * Returns what didn't fit.
   */
  const placeSplitting = (chunk: Chunk, draft: TargetDraft, days: Date[], ideal: number, until: Date, latest: boolean, stretch: boolean): Chunk[] => {
    if (tryPlace(chunk, draft, days, ideal, until, latest, stretch)) return []
    // No piece is bigger than the most room left on any of the days
    const cap = dailyTarget * (stretch ? STRETCH_FACTOR : 1)
    const room = Math.max(0, ...days.map((day) => cap - dayLoad(day)))
    const largest = Math.min(chunk.minutes - MIN_SUGGESTION_MINUTES, Math.floor(room / STEP) * STEP)
    for (let size = largest; size >= MIN_SUGGESTION_MINUTES; size -= STEP) {
      if (tryPlace({ ...chunk, minutes: size }, draft, days, ideal, until, latest, stretch)) {
        return placeSplitting({ ...chunk, minutes: chunk.minutes - size }, draft, days, ideal, until, latest, stretch)
      }
    }
    return [chunk]
  }

  /**
   * Within the daily target first (splitting if needed); a longer day only for what is left, and only
   * when the student allowed longer days. Returns the minutes that didn't fit.
   */
  const place = (chunk: Chunk, draft: TargetDraft, days: Date[], ideal: number, until: Date, latest: boolean): number =>
    placeSplitting(chunk, draft, days, ideal, until, latest, false)
      .flatMap((piece) => (options.longerDays ? placeSplitting(piece, draft, days, ideal, until, latest, true) : [piece]))
      .reduce((sum, piece) => sum + piece.minutes, 0)

  const short = new Map<string, number>()
  for (const draft of drafts) {
    const { work, review } = draft.chunks()
    let missing = 0
    // The final review first, on the latest day that has room…
    const reviewDays = studyDaysUntil(now, draft.readyBy, studyDays)
    for (const chunk of review) missing += place(chunk, draft, reviewDays, reviewDays.length - 1, draft.readyBy, true)
    // …then the rest spread evenly before it
    const firstReview = placed
      .filter((p) => p.targetKey === draft.target.key && p.isFinalReview)
      .reduce<Date>((earliest, p) => (p.start < earliest ? p.start : earliest), draft.readyBy)
    const days = studyDaysUntil(now, firstReview, studyDays)
    const ideals = spreadIndexes(work.length, days.length)
    work.forEach((chunk, index) => {
      missing += place(chunk, draft, days, ideals[index] ?? 0, firstReview, false)
    })
    if (missing > 0) short.set(draft.target.key, missing)
  }

  // ── Output ──
  const end = horizonEnd(input.horizon, now)
  const inHorizon = (date: Date) => end === null || date < end

  const longer = new Set(
    [...new Set(placed.map((p) => toDateOnly(p.start)))].filter((key) => (load.get(key) ?? 0) > dailyTarget),
  )
  const order = new Map(drafts.map((draft, index) => [draft.target.key, index]))
  const byTime = [...placed].sort(
    (a, b) => a.start.getTime() - b.start.getTime() || (order.get(a.targetKey) ?? 0) - (order.get(b.targetKey) ?? 0),
  )
  const groupSize = new Map<string, number>()
  for (const p of byTime) groupSize.set(`${p.targetKey}|${p.titleBase}`, (groupSize.get(`${p.targetKey}|${p.titleBase}`) ?? 0) + 1)
  const groupSeen = new Map<string, number>()
  const targetSeen = new Map<string, number>()
  const all: SuggestedSession[] = byTime.map((p) => {
    const group = `${p.targetKey}|${p.titleBase}`
    const part = (groupSeen.get(group) ?? 0) + 1
    groupSeen.set(group, part)
    const size = groupSize.get(group) ?? 1
    const index = (targetSeen.get(p.targetKey) ?? 0) + 1
    targetSeen.set(p.targetKey, index)
    return {
      id: `suggestion:${p.targetKey}:${index}`,
      targetKey: p.targetKey,
      courseId: p.courseId,
      title: size > 1 ? `${p.titleBase}, part ${part} of ${size}` : p.titleBase,
      type: p.type,
      start: p.start.toISOString(),
      end: p.end.toISOString(),
      ...(p.relatedTo && { relatedTo: p.relatedTo }),
      reason: p.reason,
      longerDay: longer.has(toDateOnly(p.start)),
      isFinalReview: p.isFinalReview,
    }
  })
  const suggestions = all.filter((suggestion) => inHorizon(new Date(suggestion.start)))

  const shortfalls: PlanShortfall[] = drafts
    .filter((draft) => short.has(draft.target.key) && inHorizon(draft.readyBy))
    .map((draft) => {
      const minutes = short.get(draft.target.key) ?? 0
      return {
        targetKey: draft.target.key,
        courseId: draft.target.courseId,
        minutes,
        text: `${draft.target.label}: ${aboutText(minutes)} short`,
        urgent: calendarDaysBetween(now, draft.deadline) <= URGENT_DAYS,
      }
    })

  const targets = drafts
    .map((draft) => draft.target)
    .filter((target) => suggestions.some((s) => s.targetKey === target.key) || shortfalls.some((s) => s.targetKey === target.key))

  return {
    horizon: input.horizon,
    targets,
    suggestions,
    shortfalls,
    summary: planSummary(targets, suggestions, shortfalls, undated, events.length > 0),
    options,
    fixes: [],
  }
}

// ── Summary ───────────────────────────────────────────────────────────

function countText(count: number, singular: string): string | null {
  return count > 0 ? `${count} ${count === 1 ? singular : `${singular}s`}` : null
}

/** "3 exams, 4 assignments, 1 project, about 26 h", the note about finals with no date, and the line about the time short. */
export function planSummary(
  targets: PlanTarget[],
  suggestions: SuggestedSession[],
  shortfalls: PlanShortfall[],
  undatedFinals: string[],
  hasCalendar: boolean,
): PlanSummary {
  const exams = targets.filter((target) => target.kind === 'exam').length
  const assignments = targets.filter((target) => target.kind === 'assignment').length
  const projects = targets.filter((target) => target.kind === 'project').length
  const minutes =
    suggestions.reduce((sum, suggestion) => sum + minutesOf(suggestion), 0) + shortfalls.reduce((sum, shortfall) => sum + shortfall.minutes, 0)
  const parts = [countText(exams, 'exam'), countText(assignments, 'assignment'), countText(projects, 'project')].filter(Boolean)
  const text = parts.length === 0 ? 'Nothing to prepare for in this period.' : `${parts.join(', ')}, ${aboutText(minutes)}`
  const action = hasCalendar ? 'add the exam to plan for it' : 'import your semester calendar to plan for it'
  const undatedText =
    undatedFinals.length === 0
      ? null
      : undatedFinals.length === 1
        ? `The ${undatedFinals[0]} final has no date yet: ${action}.`
        : `${undatedFinals.slice(0, -1).join(', ')} and ${undatedFinals.at(-1)} finals have no date yet: ${action.replace(/ it$/, ' them').replace('the exam', 'the exams')}.`
  const short = shortfalls.reduce((sum, shortfall) => sum + shortfall.minutes, 0)
  const shortfallText =
    shortfalls.length === 0
      ? null
      : `${shortfalls.length === 1 ? '1 item needs' : `${shortfalls.length} items need`} more time than fits (${aboutText(short)}).`
  return { exams, assignments, projects, minutes, text, undatedText, shortfallText }
}
