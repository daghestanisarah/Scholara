/** Overview selectors (D-032, D-033, D-036, D-037), with a fixed `now`. */
import { describe, expect, it } from 'vitest'
import { sampleCalendarEvents } from '@/data/mock/academicCalendar'
import { parseDateOnly } from '@/lib/academicCalendar'
import {
  buildOverviewSubtitle, selectFocusItems, selectStudyPlan, selectUnreadReminders, selectUpcomingDeadlines,
  selectSetupSteps, selectUpcomingExams, selectWeekTimeline,
} from '@/features/overview/overviewSelectors'
import type { AcademicEvent, AppNotification } from '@/types'
import { weekday } from '../../dates'
import { assignment, at, course, exam, project, session } from '../factories'

const now = new Date(2026, 11, 9, 9, 0) // Wed 9 Dec 2026, 09:00

const today1 = session({ id: 't1', start: at(2026, 12, 9, 10), end: at(2026, 12, 9, 11, 30) })
const today2 = session({ id: 't2', start: at(2026, 12, 9, 14), end: at(2026, 12, 9, 15) })
const tomorrow = session({ id: 'n1', start: at(2026, 12, 10, 9), end: at(2026, 12, 10, 10) })
const later = session({ id: 'n2', start: at(2026, 12, 12, 9), end: at(2026, 12, 12, 10) })
const yesterday = session({ id: 'y1', start: at(2026, 12, 8, 9), end: at(2026, 12, 8, 10), status: 'missed' })

describe('study plan', () => {
  it('shows only today while a session is left to do', () => {
    const plan = selectStudyPlan([later, tomorrow, today2, today1, yesterday], now)
    expect(plan.today.map((s) => s.id)).toEqual(['t1', 't2'])
    expect(plan.comingUp).toEqual([])
    // One done, one open: still nothing coming up
    expect(selectStudyPlan([later, tomorrow, today2, { ...today1, status: 'completed' }], now).comingUp).toEqual([])
  })
  it('shows what is coming up on a free day', () => {
    const plan = selectStudyPlan([later, tomorrow, yesterday], now)
    expect(plan.today).toEqual([])
    expect(plan.comingUp.map((s) => s.id)).toEqual(['n1', 'n2'])
  })
  it('tops up once all of today is done (at least one next session)', () => {
    const done = [today1, today2].map((s) => ({ ...s, status: 'completed' as const }))
    expect(selectStudyPlan([later, tomorrow, ...done], now).comingUp.map((s) => s.id)).toEqual(['n1'])
    const extra = [3, 4].map((h) => session({ id: `d${h}`, start: at(2026, 12, 9, 15 + h), end: at(2026, 12, 9, 16 + h), status: 'completed' }))
    expect(selectStudyPlan([later, tomorrow, ...done, ...extra], now).comingUp.map((s) => s.id)).toEqual(['n1'])
  })
  it('needs no top-up when today is full', () => {
    const extra = [3, 4, 5].map((h) => session({ id: `x${h}`, start: at(2026, 12, 9, 15 + h), end: at(2026, 12, 9, 16 + h) }))
    const plan = selectStudyPlan([today1, today2, ...extra, tomorrow], now)
    expect(plan.today).toHaveLength(4)
    expect(plan.comingUp).toEqual([])
  })
})

describe('subtitle', () => {
  const overdue = selectUpcomingDeadlines([assignment({ dueDate: at(2026, 12, 8, 23, 59) })], [], now)
  it('follows today’s progress', () => {
    expect(buildOverviewSubtitle([], [], now)).toBe('No study sessions planned today. Nothing overdue. You’re on top of things.')
    expect(buildOverviewSubtitle([today1, today2], [], now)).toBe(
      'Two study sessions today, about 2.5 hours. Nothing overdue. You’re on top of things.',
    )
    expect(buildOverviewSubtitle([{ ...today1, status: 'completed' }, today2], [], now)).toBe(
      '1 of 2 study sessions done, about 1 hour to go. Nothing overdue. You’re on top of things.',
    )
    expect(buildOverviewSubtitle([{ ...today1, status: 'completed' }], [], now)).toMatch(/^You finished today’s study session\./)
    expect(buildOverviewSubtitle([{ ...today1, status: 'completed' }, { ...today2, status: 'completed' }], [], now)).toMatch(
      /^You finished both study sessions today\./,
    )
  })
  it('only calls out overdue work', () => {
    expect(buildOverviewSubtitle([tomorrow], overdue, now)).toBe('No study sessions planned today. One thing needs your attention.')
  })
})

describe('deadlines, focus and exams', () => {
  const items = [
    assignment({ id: 'soon-low', dueDate: at(2026, 12, 11, 23, 59), priority: 'low' }),
    assignment({ id: 'soon-high', dueDate: at(2026, 12, 11, 23, 59), priority: 'high' }),
    assignment({ id: 'old', dueDate: at(2026, 12, 2, 23, 59) }),
    assignment({ id: 'done', dueDate: at(2026, 12, 1, 23, 59), status: 'submitted' }),
    assignment({ id: 'today', dueDate: at(2026, 12, 9, 8) }),
  ]
  const projects = [project({ id: 'proj', dueDate: at(2026, 12, 7, 23, 59) })]

  it('orders open deadlines: overdue first, then due date, then priority', () => {
    const deadlines = selectUpcomingDeadlines(items, projects, now)
    expect(deadlines.map((d) => d.id)).toEqual(['old', 'proj', 'today', 'soon-high', 'soon-low'])
    expect(deadlines.find((d) => d.id === 'soon-high')).toMatchObject({ daysRemaining: 2, isOverdue: false, kindLabel: 'Homework' })
    expect(deadlines.find((d) => d.id === 'proj')?.kindLabel).toBe('Project')
  })
  it('lists overdue work oldest first, with days overdue', () => {
    const focus = selectFocusItems(items, projects, now)
    expect(focus.map((item) => [item.id, item.daysOverdue])).toEqual([['old', 7], ['proj', 2], ['today', 0]])
  })
  it('lists exams that haven’t started, soonest first', () => {
    const exams = [
      exam({ id: 'later', date: at(2026, 12, 20, 9) }),
      exam({ id: 'past', date: at(2026, 12, 9, 8) }),
      exam({ id: 'soon', date: at(2026, 12, 10, 9) }),
    ]
    expect(selectUpcomingExams(exams, now).map(({ exam: e, daysRemaining }) => [e.id, daysRemaining])).toEqual([['soon', 1], ['later', 11]])
  })
})

describe('week timeline', () => {
  it('sums studied, planned and missed hours per day (Mon–Sun)', () => {
    const timeline = selectWeekTimeline(
      [{ ...today1, status: 'completed' }, today2, yesterday, later],
      [assignment({ id: 'due-fri', dueDate: at(2026, 12, 11, 23, 59) }), assignment({ id: 'gone', dueDate: at(2026, 12, 11, 12), status: 'graded' })],
      [],
      [exam({ id: 'exam-thu', date: at(2026, 12, 10, 9) })],
      now,
    )
    expect(timeline.days.map((day) => day.date.getDate())).toEqual([7, 8, 9, 10, 11, 12, 13])
    expect(timeline.days.map((day) => day.isToday)).toEqual([false, false, true, false, false, false, false])
    expect(timeline.days.map((day) => day.isPast)).toEqual([true, true, false, false, false, false, false])
    expect(timeline.days[2]).toMatchObject({ studiedHours: 1.5, plannedHours: 1, missedHours: 0, totalHours: 2.5 })
    expect(timeline.days[1]).toMatchObject({ missedHours: 1, missedCount: 1, totalHours: 1 })
    expect(timeline.days[3].deadlines.map((d) => d.id)).toEqual(['exam-thu'])
    expect(timeline.days[4].deadlines.map((d) => d.id)).toEqual(['due-fri'])
    expect(timeline).toMatchObject({ studiedHours: 1.5, totalHours: 4.5, maxDayHours: 2.5 })
  })

  // Follows NOW: the sample calendar's exam months come from the mock exams, which are relative to NOW
  const saturday = weekday(5)
  saturday.setHours(10)
  const events: AcademicEvent[] = sampleCalendarEvents(saturday).map((event, index) => ({ ...event, id: `cal-${index + 1}`, source: 'calendar_upload' }))
  const midterms = events.find((event) => event.category === 'midterm_period')!

  it('shows a semester date on its first day only', () => {
    const timeline = selectWeekTimeline([], [], [], [], saturday, events)
    expect(timeline.days.map((day) => day.dates.map((event) => event.title))).toEqual([[], [], [], ['Public holiday (no classes)'], [], [], []])
    const firstWeek = selectWeekTimeline([], [], [], [], parseDateOnly(midterms.start), events)
    expect(firstWeek.days.some((day) => day.dates.includes(midterms))).toBe(true)
    const nextWeek = selectWeekTimeline([], [], [], [], weekday(9), events)
    expect(nextWeek.days.some((day) => day.dates.some((event) => event.category === 'midterm_period'))).toBe(false)
  })
  it('has no dates without a calendar, and an empty week scales to 0', () => {
    const timeline = selectWeekTimeline([], [], [], [], saturday)
    expect(timeline.days.every((day) => day.dates.length === 0)).toBe(true)
    expect(timeline.maxDayHours).toBe(0)
  })
})

describe('reminders', () => {
  const note = (id: string, createdAt: string, overrides: Partial<AppNotification> = {}): AppNotification => ({
    id, createdAt, read: false, type: 'deadline_reminder', title: id, message: '', priority: 'medium', ...overrides,
  })
  it('shows the newest unread, without overdue alerts', () => {
    const list = [
      note('old', at(2026, 12, 1)),
      note('read', at(2026, 12, 8), { read: true }),
      note('overdue', at(2026, 12, 9), { type: 'overdue' }),
      note('new', at(2026, 12, 7)),
      note('mid', at(2026, 12, 5)),
      note('older', at(2026, 11, 30)),
    ]
    expect(selectUnreadReminders(list).map((n) => n.id)).toEqual(['new', 'mid', 'old'])
  })
})

describe('selectSetupSteps (D-046, courses since D-059)', () => {
  it('marks "Add your courses" done once there is a course', () => {
    const base = { hasCalendar: false, materials: [], setup: undefined }
    expect(selectSetupSteps({ ...base, courses: [] })).toMatchObject({ courses: false, materials: false })
    expect(selectSetupSteps({ ...base, courses: [course()] })).toMatchObject({ courses: true, materials: false })
  })
})
