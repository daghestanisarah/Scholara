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
    expect(mockPlan('two_weeks').summary.text).toBe('3 exams, 7 assignments, 2 projects, about 53 h')
    expect(mockPlan('until_exams').summary.text).toBe('5 exams, 7 assignments, 3 projects, about 88.5 h')
    expect(mockPlan('until_exams').summary.undatedText).toBe(
      'CS301 and CS315 finals have no date yet: import your semester calendar to plan for them.',
    )
    expect(mockPlan('until_exams').shortfalls.map((s) => [s.targetKey, s.urgent])).toEqual([
      ['assignment:asg-cs360-1', true],
      ['assignment:asg-cs301-2', true],
      ['assignment:asg-math250-2', false],
      ['assignment:asg-cs340-2', false],
      ['assignment:asg-cs315-3', false],
      ['exam:exam-cs315-mid', false],
      ['assignment:asg-cs360-2', false],
      ['assignment:asg-cs301-3', false],
      ['project:proj-cs315-1', false],
    ])
  })

  it('this week: one summary, longer days first, then afternoons (D-045)', () => {
    // The mock student already plans 1.5–3 h a day against a 3 h target, so the days are nearly full
    const plan = mockPlan('week')
    expect(plan.suggestions).toHaveLength(4)
    expect(plan.suggestions.some((s) => s.longerDay)).toBe(false)
    expect(plan.summary.shortfallText).toBe('5 items need more time than fits (about 14 h).')
    expect(plan.shortfalls.map((s) => s.text)).toEqual([
      'CS360 Wireshark Lab: TCP Handshake Analysis: about 30 min short',
      'CS301 Lab 6: Implementing a Min-Heap: about 1.5 h short',
      'MATH250 Homework 7: Eigenvalues and Eigenvectors: about 5 h short',
      'CS340 UML Class and Sequence Diagrams: about 4.5 h short',
      'CS315 Normalization Exercise (1NF to BCNF): about 2.5 h short',
    ])
    // Every day is a study day: never "Also study on …"; afternoons don't help while the target is full
    expect(plan.fixes.map((fix) => [fix.label, fix.text])).toEqual([['Allow longer days (up to 4.5 h)', 'This covers about 5.5 h']])

    const longer = mockPlan('week', plan.fixes[0].options)
    expect(longer.summary.shortfallText).toBe('4 items need more time than fits (about 8.5 h).')
    expect(longer.suggestions.filter((s) => s.longerDay)).toHaveLength(10)
    expect(longer.fixes.map((fix) => [fix.label, fix.text])).toEqual([['Also use afternoons', 'This covers about 2 h']])

    const afternoons = mockPlan('week', longer.fixes[0].options)
    expect(afternoons.options).toEqual({ longerDays: true, extraTimes: ['afternoon'] })
    expect(afternoons.summary.shortfallText).toBe('3 items need more time than fits (about 6.5 h).')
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
