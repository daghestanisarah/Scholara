import { describe, expect, it } from 'vitest'
import { mockAssignments } from '@/data/mock/assignments'
import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import { mockCourses } from '@/data/mock/courses'
import { mockExams } from '@/data/mock/exams'
import { mockProjects } from '@/data/mock/projects'
import { mockStudent } from '@/data/mock/student'
import { mockStudySessions } from '@/data/mock/studySessions'
import { teachingWeekOne, toDateOnly } from '@/lib/academicCalendar'
import { GAP_MINUTES, planStudy } from '@/lib/studyPlan'
import { classesBetween } from '@/lib/timetable'
import type { PlanHorizon, PlanOptions } from '@/types'
import { NOW } from '../../now'

/** The plan "Plan for me" makes for the mock student (the numbers PROGRESS.md quotes). */
function mockPlan(horizon: PlanHorizon, options?: PlanOptions) {
  const weekOne = teachingWeekOne([], { currentWeek: mockStudent.currentWeek, now: NOW })
  if (!weekOne) throw new Error('no week one')
  return planStudy({
    now: NOW, horizon, preferences: mockStudent.preferences, weekOne, courses: mockCourses, exams: mockExams, events: [],
    assignments: mockAssignments, projects: mockProjects, materials: mockCourseMaterials, sessions: mockStudySessions, options,
  })
}

const MINUTE = 60_000

describe('plan for the mock data', () => {
  it('sums up each horizon', () => {
    expect(mockPlan('week').summary.text).toBe('5 assignments, about 16.5 h')
    expect(mockPlan('two_weeks').summary.text).toBe('4 exams, 7 assignments, 2 projects, about 55.5 h')
    expect(mockPlan('until_exams').summary.text).toBe('5 exams, 7 assignments, 3 projects, about 90.5 h')
    expect(mockPlan('until_exams').summary.undatedText).toBe(
      'CS301 and CS315 finals have no date yet: import your semester calendar to plan for them.',
    )
    expect(mockPlan('until_exams').shortfalls.map((s) => [s.targetKey, s.urgent])).toEqual([
      ['assignment:asg-math250-2', false],
      ['assignment:asg-cs340-2', false],
      ['exam:exam-cs315-mid', false],
      ['assignment:asg-cs301-3', false],
    ])
  })

  it('this week: a good set of suggestions, at most two shortfalls, each fix measured (D-045)', () => {
    // The light mock week (no Thursday session, one on Wednesday and Sunday) against a 4 h target
    const plan = mockPlan('week')
    expect(plan.suggestions).toHaveLength(10)
    expect(plan.suggestions.some((s) => s.longerDay)).toBe(false)
    expect(plan.summary.shortfallText).toBe('2 items need more time than fits (about 5.5 h).')
    expect(plan.shortfalls.map((s) => s.text)).toEqual([
      'MATH250 Homework 7: Eigenvalues and Eigenvectors: about 2.5 h short',
      'CS340 UML Class and Sequence Diagrams: about 3 h short',
    ])
    // Every day is a study day: never "Also study on …"
    expect(plan.fixes.map((fix) => [fix.label, fix.text])).toEqual([
      ['Allow longer days (up to 6 h)', 'This covers about 3 h'],
      ['Also use afternoons', 'This covers about 45 min'],
    ])

    const longer = mockPlan('week', plan.fixes[0].options)
    expect(longer.summary.shortfallText).toBe('1 item needs more time than fits (about 2.5 h).')
    expect(longer.suggestions).toHaveLength(17)
    expect(longer.suggestions.filter((s) => s.longerDay)).toHaveLength(11)
    expect(longer.fixes.map((fix) => [fix.label, fix.text])).toEqual([['Also use afternoons', 'This covers about 2.5 h']])

    const afternoons = mockPlan('week', longer.fixes[0].options)
    expect(afternoons.options).toEqual({ longerDays: true, extraTimes: ['afternoon'] })
    expect(afternoons.shortfalls).toEqual([])
    expect(afternoons.summary.shortfallText).toBeNull()
    expect(afternoons.fixes).toEqual([])
  })

  it('keeps every suggestion clear of classes and sessions, inside the preferred times and limits', () => {
    const plan = mockPlan('until_exams')
    const last = new Date(plan.suggestions.at(-1)?.end ?? NOW)
    const busy = [
      ...mockStudySessions.filter((s) => s.status !== 'missed').map((s) => ({ start: new Date(s.start), end: new Date(s.end) })),
      ...classesBetween(mockCourses, [], NOW, last),
    ]
    const placed = plan.suggestions.map((s) => ({ start: new Date(s.start), end: new Date(s.end) }))
    const gap = GAP_MINUTES * MINUTE
    for (const [index, span] of placed.entries()) {
      const minutes = (span.end.getTime() - span.start.getTime()) / MINUTE
      expect(minutes).toBeGreaterThanOrEqual(30)
      expect(minutes).toBeLessThanOrEqual(mockStudent.preferences.maxSessionMinutes)
      expect(span.start >= NOW).toBe(true)
      // Morning (08–12) or evening (17–21): inside the planner's default 07:00–22:00 view
      const from = span.start.getHours() * 60 + span.start.getMinutes()
      const to = from + minutes
      expect((from >= 480 && to <= 720) || (from >= 1020 && to <= 1260)).toBe(true)
      const others = [...busy, ...placed.filter((_, other) => other !== index)]
      for (const other of others) {
        const clear = span.end.getTime() + gap <= other.start.getTime() || other.end.getTime() + gap <= span.start.getTime()
        expect(clear).toBe(true)
      }
    }
    // No day goes past the daily target because of the suggestions (longer days are opt-in)
    const target = mockStudent.preferences.dailyStudyHours * 60
    const days = new Set(plan.suggestions.map((s) => toDateOnly(new Date(s.start))))
    for (const day of days) {
      const load = [...mockStudySessions.filter((s) => s.status !== 'missed'), ...plan.suggestions]
        .filter((s) => toDateOnly(new Date(s.start)) === day)
        .reduce((sum, s) => sum + (new Date(s.end).getTime() - new Date(s.start).getTime()) / MINUTE, 0)
      const saved = mockStudySessions
        .filter((s) => s.status !== 'missed' && toDateOnly(new Date(s.start)) === day)
        .reduce((sum, s) => sum + (new Date(s.end).getTime() - new Date(s.start).getTime()) / MINUTE, 0)
      expect(load).toBeLessThanOrEqual(Math.max(saved, target))
    }
  })
})
