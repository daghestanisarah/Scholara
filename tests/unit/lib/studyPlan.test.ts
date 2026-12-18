import { describe, expect, it } from 'vitest'
import {
  coverageText,
  coversMaterial,
  defaultCoverage,
  examCoverage,
  finalReviewMinutes,
  freeSlots,
  horizonEnd,
  materialNeed,
  planFixes,
  planStudy,
  readyBy,
  spreadIndexes,
  studyDaysUntil,
  taskEstimateMinutes,
  type StudyPlanInput,
} from '@/lib/studyPlan'
import type { AcademicEvent, CourseMaterial, StudyPreferences, StudySession, SuggestedSession } from '@/types'
import { DEFAULT_HOUR_RANGE } from '@/features/planner/plannerTime'
import { STUDY_TIME_RANGES, STUDY_TIMES, studyTimeHours } from '@/lib/studyTimes'
import { assignment, at, course, exam, project, session } from '../factories'

/** Monday 7 December 2026, 08:00 (the tests pass `now`, so the frozen clock doesn't matter). */
const NOW = new Date(2026, 11, 7, 8)
/** Monday of teaching week 1: 28 Sep 2026, so 7 Dec is week 11 and 15 Dec is week 12. */
const WEEK_ONE = new Date(2026, 8, 28)
const ALL_DAYS: StudyPreferences['studyDays'] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const PREFS: StudyPreferences = { dailyStudyHours: 3, preferredStudyTimes: ['evening'], maxSessionMinutes: 90, studyDays: ALL_DAYS, weekStart: 'monday' }

function material(id: string, week: number | undefined, minutes: number, extra: Partial<CourseMaterial> = {}): CourseMaterial {
  return {
    id, kind: 'file', courseId: 'c1', title: `Material ${id}`, type: 'slides', fileName: `${id}.pdf`, fileType: 'pdf',
    fileSizeKb: 100, uploadedAt: at(2026, 10, 1), ...(week !== undefined && { week }),
    analysis: {
      difficulty: 5, complexity: 'medium', estimatedMinutes: minutes, reasons: [], confidence: 'medium',
      analyzedAt: at(2026, 10, 1), demo: true,
    },
    ...extra,
  } as CourseMaterial
}

function input(overrides: Partial<StudyPlanInput> = {}): StudyPlanInput {
  return {
    now: NOW, horizon: 'until_exams', preferences: PREFS, weekOne: WEEK_ONE, courses: [course()], exams: [], events: [],
    assignments: [], projects: [], materials: [], sessions: [], ...overrides,
  }
}

const minutes = (span: { start: string; end: string }) => (new Date(span.end).getTime() - new Date(span.start).getTime()) / 60_000
const dayOf = (suggestion: SuggestedSession) => new Date(suggestion.start).getDate()
const total = (suggestions: SuggestedSession[]) => suggestions.reduce((sum, s) => sum + minutes(s), 0)

describe('exam coverage', () => {
  it('defaults: a midterm covers weeks 1 to the week before it, a final every week', () => {
    expect(defaultCoverage('midterm', 12)).toEqual({ fromWeek: 1, toWeek: 11 })
    expect(defaultCoverage('final', 16)).toEqual({ fromWeek: 1 })
    expect(examCoverage(exam({ date: at(2026, 12, 15, 10) }), WEEK_ONE)).toEqual({ coverage: { fromWeek: 1, toWeek: 11 }, isDefault: true })
  })

  it("uses the student's override", () => {
    const override = exam({ date: at(2026, 12, 15, 10), coverage: { fromWeek: 6, toWeek: 11 } })
    expect(examCoverage(override, WEEK_ONE)).toEqual({ coverage: { fromWeek: 6, toWeek: 11 }, isDefault: false })
  })

  it('counts materials without a week only for coverage that runs to the end', () => {
    expect(coversMaterial({ fromWeek: 1, toWeek: 11 }, { week: 11 })).toBe(true)
    expect(coversMaterial({ fromWeek: 1, toWeek: 11 }, { week: 12 })).toBe(false)
    expect(coversMaterial({ fromWeek: 1, toWeek: 11 }, {})).toBe(false)
    expect(coversMaterial({ fromWeek: 1 }, {})).toBe(true)
  })

  it('describes the weeks', () => {
    expect(coverageText({ fromWeek: 1, toWeek: 11 })).toBe('Weeks 1–11')
    expect(coverageText({ fromWeek: 5, toWeek: 5 })).toBe('Week 5')
    expect(coverageText({ fromWeek: 1 })).toBe('All weeks')
    expect(coverageText({ fromWeek: 4 })).toBe('Week 4 onwards')
  })
})

describe('demand', () => {
  it('applies the review factors to what is left', () => {
    expect(materialNeed(120, 0)).toEqual({ state: 'never', minutes: 120 })
    expect(materialNeed(120, 60)).toEqual({ state: 'once', minutes: 30 })
    expect(materialNeed(240, 60)).toEqual({ state: 'once', minutes: 90 })
    expect(materialNeed(240, 240)).toEqual({ state: 'covered', minutes: 60 })
    expect(materialNeed(60, 90)).toEqual({ state: 'covered', minutes: 30 }) // at least 30 min
  })

  it('sizes the final review by weight, with extra time for High material', () => {
    expect(finalReviewMinutes(10, false)).toBe(60)
    expect(finalReviewMinutes(20, false)).toBe(90)
    expect(finalReviewMinutes(35, false)).toBe(90)
    expect(finalReviewMinutes(40, false)).toBe(120)
    expect(finalReviewMinutes(undefined, false)).toBe(90)
    expect(finalReviewMinutes(40, true)).toBe(150)
  })

  it('defaults assignment and project time by complexity', () => {
    expect(taskEstimateMinutes('assignment', 0, 'low')).toBe(120)
    expect(taskEstimateMinutes('assignment', 0, 'high')).toBe(360)
    expect(taskEstimateMinutes('project', 0, 'medium')).toBe(720)
    expect(taskEstimateMinutes('project', 0, 'high')).toBe(1200)
    expect(taskEstimateMinutes('assignment', 5, 'low')).toBe(300)
  })

  it('sets the readiness deadline, with a 2 h fallback', () => {
    const due = new Date(2026, 11, 12, 23, 59)
    expect(readyBy('exam', new Date(2026, 11, 15, 10), NOW)).toEqual(new Date(2026, 11, 15))
    expect(readyBy('task', due, NOW, 'medium')).toEqual(new Date(2026, 11, 11, 23, 59))
    expect(readyBy('task', due, NOW, 'high')).toEqual(new Date(2026, 11, 10, 23, 59))
    expect(readyBy('task', new Date(2026, 11, 7, 20), NOW, 'medium')).toEqual(new Date(2026, 11, 7, 18))
    expect(readyBy('task', new Date(2026, 11, 7, 9), NOW, 'medium')).toBeNull()
  })

  it('subtracts completed linked time and plans only open milestones', () => {
    const due = at(2026, 12, 20, 23, 59)
    const done = session({ id: 'done', start: at(2026, 12, 1, 17), end: at(2026, 12, 1, 19), status: 'completed', relatedTo: { type: 'assignment', id: 'a1' } })
    const plan = planStudy(input({ assignments: [assignment({ dueDate: due, estimatedHours: 5 })], sessions: [done] }))
    expect(total(plan.suggestions)).toBe(180)

    const milestones = [true, true, false, false].map((completed, index) => ({ id: `m${index}`, title: `M${index}`, dueDate: due, completed }))
    const halfDone = planStudy(input({ projects: [project({ dueDate: due, estimatedHours: 10, complexity: 'medium', milestones })] }))
    expect(total(halfDone.suggestions)).toBe(300)
  })

  it('ignores quizzes, past, completed, submitted and graded items', () => {
    const plan = planStudy(
      input({
        assignments: [
          assignment({ id: 'quiz', type: 'quiz', dueDate: at(2026, 12, 12, 10) }),
          assignment({ id: 'past', dueDate: at(2026, 12, 6, 10) }),
          assignment({ id: 'sent', status: 'submitted', dueDate: at(2026, 12, 12, 10) }),
          assignment({ id: 'graded', status: 'graded', dueDate: at(2026, 12, 12, 10) }),
        ],
        projects: [project({ status: 'submitted', dueDate: at(2026, 12, 20) })],
        exams: [
          exam({ id: 'q', type: 'quiz', date: at(2026, 12, 12, 10) }),
          exam({ id: 'gone', type: 'midterm', date: at(2026, 12, 1, 10) }),
          exam({ id: 'fin', type: 'final', date: at(2026, 12, 20, 10), grade: 80 }),
        ],
      }),
    )
    expect(plan.suggestions).toEqual([])
    expect(plan.targets).toEqual([])
  })
})

describe('supply', () => {
  const monday = new Date(2026, 11, 7)
  const text = (slots: { start: Date; end: Date }[]) =>
    slots.map((slot) => `${slot.start.toTimeString().slice(0, 5)}–${slot.end.toTimeString().slice(0, 5)}`)

  it('keeps a 15 min gap around classes and sessions', () => {
    const busy = [{ start: new Date(2026, 11, 7, 18), end: new Date(2026, 11, 7, 19) }]
    expect(text(freeSlots(monday, ['evening'], busy))).toEqual(['17:00–17:45', '19:15–21:00'])
  })

  it('stays inside the preferred times and merges touching ranges', () => {
    expect(text(freeSlots(monday, ['afternoon', 'evening'], []))).toEqual(['12:00–21:00'])
    expect(text(freeSlots(monday, ['morning', 'night'], []))).toEqual(['08:00–12:00', '21:00–22:00'])
  })

  it("uses 08–12, 12–17, 17–21 and 21–22, all inside the planner's default 07:00–22:00 view (D-047)", () => {
    expect(STUDY_TIMES.map(studyTimeHours)).toEqual(['08:00–12:00', '12:00–17:00', '17:00–21:00', '21:00–22:00'])
    const hour = (time: string) => Number(time.slice(0, 2))
    for (const time of STUDY_TIMES) {
      expect(hour(STUDY_TIME_RANGES[time].start)).toBeGreaterThanOrEqual(DEFAULT_HOUR_RANGE.startHour)
      expect(hour(STUDY_TIME_RANGES[time].end)).toBeLessThanOrEqual(DEFAULT_HOUR_RANGE.endHour)
    }
  })

  it('starts after now and ends by the deadline, on 15-minute steps', () => {
    const slots = freeSlots(monday, ['evening'], [], { from: new Date(2026, 11, 7, 17, 5), until: new Date(2026, 11, 7, 20, 40) })
    expect(text(slots)).toEqual(['17:15–20:30'])
  })

  it('plans around classes, but holidays are study days without classes', () => {
    const withClass = course({}, [{ day: 'monday', startTime: '17:00', endTime: '18:00', location: 'Room 1', type: 'lecture' }])
    const due = at(2026, 12, 9, 12) // ready by Tue 8 Dec 12:00: only Monday evening is usable
    const plan = planStudy(input({ courses: [withClass], assignments: [assignment({ dueDate: due, estimatedHours: 1 })] }))
    expect(new Date(plan.suggestions[0].start).getHours() * 60 + new Date(plan.suggestions[0].start).getMinutes()).toBe(18 * 60 + 15)

    const holiday: AcademicEvent = { id: 'h', title: 'Holiday', category: 'holiday', start: '2026-12-07', precision: 'day', source: 'student' }
    const onHoliday = planStudy(input({ courses: [withClass], events: [holiday], assignments: [assignment({ dueDate: due, estimatedHours: 1 })] }))
    expect(new Date(onHoliday.suggestions[0].start).getHours()).toBe(17)
  })

  it("lists the student's study days and the horizon's end", () => {
    const days = studyDaysUntil(NOW, new Date(2026, 11, 14), ['monday', 'wednesday'])
    expect(days.map((day) => day.getDate())).toEqual([7, 9])
    expect(horizonEnd('week', new Date(2026, 11, 9, 9))).toEqual(new Date(2026, 11, 14))
    expect(horizonEnd('two_weeks', NOW)).toEqual(new Date(2026, 11, 21))
    expect(horizonEnd('until_exams', NOW)).toBeNull()
  })
})

describe('placement', () => {
  it('spreads evenly: 4 sessions over 6 days land on days 0, 2, 3 and 5', () => {
    expect(spreadIndexes(4, 6)).toEqual([0, 2, 3, 5])
    expect(spreadIndexes(1, 5)).toEqual([2])
    expect(spreadIndexes(3, 3)).toEqual([0, 1, 2])
  })

  it('spreads a 6 h assignment over its 6 free days instead of bunching it', () => {
    // Ready by Sat 12 Dec 23:00 → Mon 7 … Sat 12 = 6 days; 6 h = 4 sessions of 1.5 h
    const plan = planStudy(input({ assignments: [assignment({ dueDate: at(2026, 12, 13, 23), estimatedHours: 6 })] }))
    expect(plan.suggestions.map(minutes)).toEqual([90, 90, 90, 90])
    expect(plan.suggestions.map(dayOf)).toEqual([7, 9, 10, 12])
    expect(plan.suggestions.map((s) => s.title)).toEqual([
      'Assignment, part 1 of 4',
      'Assignment, part 2 of 4',
      'Assignment, part 3 of 4',
      'Assignment, part 4 of 4',
    ])
  })

  it('never goes past the longest session, nor below 30 min', () => {
    const plan = planStudy(
      input({
        preferences: { ...PREFS, maxSessionMinutes: 60 },
        assignments: [assignment({ dueDate: at(2026, 12, 20, 23), estimatedHours: 5 })],
      }),
    )
    expect(plan.suggestions.every((s) => minutes(s) <= 60 && minutes(s) >= 30)).toBe(true)
    expect(total(plan.suggestions)).toBe(300)
  })

  it('counts sessions already planned that day toward the daily target', () => {
    const full = session({ id: 'full', start: at(2026, 12, 9, 17), end: at(2026, 12, 9, 20) })
    const plan = planStudy(input({ sessions: [full], assignments: [assignment({ dueDate: at(2026, 12, 13, 23), estimatedHours: 6 })] }))
    expect(plan.suggestions.map(dayOf)).not.toContain(9)
    expect(plan.suggestions.some((s) => s.longerDay)).toBe(false)
  })

  it('keeps to the daily target unless longer days are allowed, then stretches by up to 50% and flags it', () => {
    const tight = { ...PREFS, dailyStudyHours: 1 }
    // 3 h, ready by Tue 8 Dec 23:00 → Mon and Tue: 1 h a day by default, 1.5 h with longer days
    const data = input({ preferences: tight, assignments: [assignment({ dueDate: at(2026, 12, 9, 23), estimatedHours: 3 })] })
    const plan = planStudy(data)
    expect(total(plan.suggestions)).toBe(120)
    expect(plan.suggestions.some((s) => s.longerDay)).toBe(false)
    expect(plan.shortfalls.map((s) => s.minutes)).toEqual([60])

    const longer = planStudy({ ...data, options: { longerDays: true } })
    expect(total(longer.suggestions)).toBe(180)
    expect(new Set(longer.suggestions.map(dayOf))).toEqual(new Set([7, 8]))
    expect(longer.suggestions.every((s) => s.longerDay)).toBe(true)
    expect(longer.shortfalls).toEqual([])
    expect(longer.options).toEqual({ longerDays: true })

    // With 6 days the target is kept: shorter sessions instead of a longer day
    const roomy = planStudy({ ...data, options: { longerDays: true }, assignments: [assignment({ dueDate: at(2026, 12, 13, 23), estimatedHours: 3 })] })
    expect(total(roomy.suggestions)).toBe(180)
    expect(roomy.suggestions.some((s) => s.longerDay)).toBe(false)
  })

  it("doesn't study the same material twice a day when it can be avoided", () => {
    const plan = planStudy(
      input({
        exams: [exam({ id: 'mid', date: at(2026, 12, 15, 10) })],
        materials: [material('big', 3, 270)],
      }),
    )
    const big = plan.suggestions.filter((s) => s.relatedTo?.id === 'big')
    expect(big).toHaveLength(3)
    expect(new Set(big.map(dayOf)).size).toBe(3)
  })

  it('alternates courses within a day', () => {
    const other = course({ id: 'c2', code: 'CS315' })
    const sessions: StudySession[] = [
      session({ id: 'x', courseId: 'c1', start: at(2026, 12, 7, 9), end: at(2026, 12, 7, 10) }),
      session({ id: 'y', courseId: 'c2', start: at(2026, 12, 7, 11), end: at(2026, 12, 7, 12) }),
    ]
    // Morning + afternoon, ready by Tue 8 Dec 23:59: 10:15–10:45 is too short, so 08:00–08:45 or 12:15 onwards
    const plan = planStudy(
      input({
        courses: [course(), other],
        preferences: { ...PREFS, preferredStudyTimes: ['morning', 'afternoon'] },
        sessions,
        assignments: [assignment({ courseId: 'c1', dueDate: at(2026, 12, 8, 23, 59), estimatedHours: 1 })],
      }),
    )
    // 08:00–08:45 is next to the c1 session; 12:15 follows c2
    expect(new Date(plan.suggestions[0].start).getHours()).toBe(12)
  })

  it('puts the final review last, on the latest day before the exam', () => {
    const plan = planStudy(
      input({
        exams: [exam({ id: 'mid', date: at(2026, 12, 15, 10), weight: 25 })],
        materials: [material('w2', 2, 90), material('w10', 10, 120), material('w12', 12, 60), material('loose', undefined, 60)],
      }),
    )
    const review = plan.suggestions.filter((s) => s.isFinalReview)
    expect(review.map((s) => s.title)).toEqual(['CS301 midterm: final review'])
    expect(minutes(review[0])).toBe(90)
    expect(dayOf(review[0])).toBe(14)
    const rest = plan.suggestions.filter((s) => !s.isFinalReview)
    expect(rest.every((s) => s.start < review[0].start)).toBe(true)
    // Weeks 1–11 only: not week 12, not the material without a week
    expect(new Set(rest.map((s) => s.relatedTo?.id))).toEqual(new Set(['w2', 'w10']))
    expect(rest[0].reason).toBe('Midterm on Tue 15 Dec; covers weeks 1–11; about 1.5 h left')
    expect(rest[0].title).toBe('CS301 midterm prep: Material w2')
  })

  it('counts midterm prep as studied for the final: the final plans a review pass', () => {
    const plan = planStudy(
      input({
        exams: [exam({ id: 'mid', date: at(2026, 12, 15, 10) }), exam({ id: 'fin', type: 'final', date: at(2027, 1, 10, 9), weight: 40 })],
        materials: [material('w2', 2, 120)],
      }),
    )
    const forMaterial = (key: string) => plan.suggestions.filter((s) => s.targetKey === key && s.relatedTo?.id === 'w2')
    expect(total(forMaterial('exam:mid'))).toBe(120)
    // Fully covered before the final → a quarter of the estimate (at least 30 min)
    expect(total(forMaterial('exam:fin'))).toBe(30)
    expect(forMaterial('exam:fin')[0].reason).toBe('Final exam on Sun 10 Jan; covers all weeks; already covered, about 30 min to review')
  })

  it('follows a coverage override', () => {
    const materials = [material('w2', 2, 90), material('w10', 10, 120)]
    const plan = planStudy(input({ exams: [exam({ id: 'mid', date: at(2026, 12, 15, 10), coverage: { fromWeek: 6, toWeek: 11 } })], materials }))
    expect(plan.suggestions.filter((s) => !s.isFinalReview).map((s) => s.relatedTo?.id)).toEqual(['w10', 'w10'])
  })

  it('plans a vague exam period to finish before its earliest date', () => {
    const period: AcademicEvent = {
      id: 'finals', title: 'Final exams', category: 'final_period', start: '2027-01-04', end: '2027-01-31', precision: 'month', source: 'calendar_upload',
    }
    const plan = planStudy(input({ events: [period], materials: [material('w3', 3, 60)] }))
    expect(plan.targets.map((t) => [t.key, t.readyBy])).toEqual([['period:finals:c1', new Date(2027, 0, 4).toISOString()]])
    expect(plan.suggestions.every((s) => new Date(s.end) <= new Date(2027, 0, 4))).toBe(true)
    expect(plan.suggestions[0].reason).toBe('Final exams start ~4 Jan (dates TBA); covers all weeks; about 1 h left')
  })

  it('reports a shortfall, amber only when the deadline is within 2 days', () => {
    const tight = { ...PREFS, dailyStudyHours: 1 }
    const soon = planStudy(input({ preferences: tight, assignments: [assignment({ title: 'Report', dueDate: at(2026, 12, 9, 12), estimatedHours: 6 })] }))
    expect(soon.shortfalls).toHaveLength(1)
    expect(soon.shortfalls[0].urgent).toBe(true)
    expect(soon.shortfalls[0].text).toMatch(/^CS301 Report: about [\d.]+ h short$/)
    expect(soon.summary.shortfallText).toMatch(/^1 item needs more time than fits \(about [\d.]+ h\)\.$/)
    expect(total(soon.suggestions) + soon.shortfalls[0].minutes).toBe(360)

    const later = planStudy(
      input({ preferences: { ...tight, studyDays: ['monday'] }, assignments: [assignment({ dueDate: at(2026, 12, 18, 23), estimatedHours: 6 })] }),
    )
    expect(later.shortfalls[0].urgent).toBe(false)
  })

  it('plans the earliest deadline first, ties by course code then id', () => {
    const courses = [course({ id: 'c2', code: 'CS340' }), course()]
    const due = at(2026, 12, 10, 23)
    const plan = planStudy(
      input({
        courses,
        assignments: [
          assignment({ id: 'b', courseId: 'c2', dueDate: due, estimatedHours: 1 }),
          assignment({ id: 'z', courseId: 'c1', dueDate: due, estimatedHours: 1 }),
          assignment({ id: 'a', courseId: 'c1', dueDate: due, estimatedHours: 1 }),
          assignment({ id: 'early', courseId: 'c2', dueDate: at(2026, 12, 9, 23), estimatedHours: 1 }),
        ],
      }),
    )
    expect(plan.targets.map((t) => t.key)).toEqual(['assignment:early', 'assignment:a', 'assignment:z', 'assignment:b'])
  })

  it('is deterministic, with stable ids', () => {
    const data = input({
      exams: [exam({ id: 'mid', date: at(2026, 12, 15, 10) })],
      materials: [material('w2', 2, 200), material('w5', 5, 100)],
      assignments: [assignment({ dueDate: at(2026, 12, 12, 23), estimatedHours: 4 })],
    })
    const first = planStudy(data)
    expect(planStudy(data)).toEqual(first)
    const ids = first.suggestions.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('suggestion:exam:mid:1')
  })

  it('counts accepted suggestions on the next run (no duplicates)', () => {
    const data = input({
      exams: [exam({ id: 'mid', date: at(2026, 12, 15, 10) })],
      materials: [material('w2', 2, 200)],
      assignments: [assignment({ dueDate: at(2026, 12, 12, 23), estimatedHours: 4 })],
    })
    const accepted = planStudy(data).suggestions.map((s, index) =>
      session({ id: `acc${index}`, courseId: s.courseId, title: s.title, type: s.type, start: s.start, end: s.end, relatedTo: s.relatedTo, isAutoGenerated: true }),
    )
    expect(planStudy({ ...data, sessions: accepted }).suggestions).toEqual([])
  })

  it('keeps only the horizon and sums it up', () => {
    const data = input({
      now: new Date(2026, 11, 9, 9),
      exams: [exam({ id: 'mid', date: at(2026, 12, 22, 10) })],
      materials: [material('w2', 2, 600)],
      assignments: [assignment({ dueDate: at(2026, 12, 12, 23), estimatedHours: 2 }), assignment({ id: 'a2', dueDate: at(2026, 12, 30, 23), estimatedHours: 2 })],
    })
    const week = planStudy({ ...data, horizon: 'week' })
    expect(week.suggestions.every((s) => new Date(s.start) < new Date(2026, 11, 14))).toBe(true)
    expect(week.summary.text).toMatch(/^1 exam, 1 assignment, about [\d.]+ h$/)
    const all = planStudy(data)
    expect(all.summary.assignments).toBe(2)
    expect(all.suggestions.length).toBeGreaterThan(week.suggestions.length)
  })

  it('says which finals have no date yet', () => {
    const courses = [course(), course({ id: 'c2', code: 'CS315' })]
    expect(planStudy(input({ courses })).summary).toMatchObject({
      text: 'Nothing to prepare for in this period.',
      undatedText: 'CS301 and CS315 finals have no date yet: import your semester calendar to plan for them.',
    })
    const single = planStudy(input({ exams: [exam({ id: 'f', type: 'final', date: at(2027, 1, 10, 9) })], courses }))
    expect(single.summary.undatedText).toBe('The CS315 final has no date yet: import your semester calendar to plan for it.')
  })
})

describe('fixes when time is short (D-045)', () => {
  // 6 h due Wed 9 Dec 23:00 (ready by Tue): Mon + Tue evenings at 1 h a day = 2 h, 4 h short
  const short = (overrides: Partial<StudyPlanInput> = {}) =>
    input({
      preferences: { ...PREFS, dailyStudyHours: 1 },
      assignments: [assignment({ title: 'Report', dueDate: at(2026, 12, 9, 23), estimatedHours: 6 })],
      ...overrides,
    })

  it('offers nothing when everything fits', () => {
    const plan = planStudy(input({ assignments: [assignment({ dueDate: at(2026, 12, 13, 23), estimatedHours: 2 })] }))
    expect(plan.shortfalls).toEqual([])
    expect(plan.fixes).toEqual([])
    expect(plan.summary.shortfallText).toBeNull()
  })

  it('measures each fix by planning again, the one covering most first, at most two', () => {
    const data = short({ preferences: { ...PREFS, dailyStudyHours: 4, preferredStudyTimes: ['night'] } })
    // Night (21–22) only, Mon + Tue: 21:00–22:00 on Monday, then the 30 min left of that session on
    // Tuesday (the next one doesn't fit after the 15 min gap) = 1.5 h, 4.5 h short
    const plan = planStudy(data)
    expect(plan.shortfalls.map((s) => s.minutes)).toEqual([270])
    expect(plan.fixes.length).toBeLessThanOrEqual(2)
    // Every day is a study day and the 4 h target isn't reached, so only extra times help
    expect(plan.fixes.map((fix) => fix.kind)).toEqual(['times'])
    const [fix] = plan.fixes
    // Mornings and afternoons both cover all of it; a tie keeps the order of the day
    expect(fix).toMatchObject({ label: 'Also use mornings', minutes: 270, text: 'This covers about 4.5 h', options: { extraTimes: ['morning'] } })
    const again = planStudy({ ...data, options: fix.options })
    expect(again.shortfalls).toEqual([])
    expect(again.options).toEqual({ extraTimes: ['morning'] })
    expect(planFixes(data)).toEqual(plan.fixes)
  })

  it('offers longer days with the stretched target, and only until they are allowed', () => {
    const data = short({ preferences: { ...PREFS, dailyStudyHours: 3, preferredStudyTimes: ['evening'] }, assignments: [
      assignment({ title: 'Report', dueDate: at(2026, 12, 8, 23), estimatedHours: 6 }),
    ] })
    // Ready by Mon 23:00 → Monday only: 2 × 1.5 h in the evening (17–21, 15 min apart) = the 3 h target;
    // a longer day adds the last 30 min of the evening
    const plan = planStudy(data)
    expect(plan.shortfalls.map((s) => s.minutes)).toEqual([180])
    const longer = plan.fixes.find((fix) => fix.kind === 'longer_days')
    expect(longer).toMatchObject({ label: 'Allow longer days (up to 4.5 h)', minutes: 30, text: 'This covers about 30 min' })
    const after = planStudy({ ...data, options: { longerDays: true } })
    expect(after.fixes.some((fix) => fix.kind === 'longer_days')).toBe(false)
    expect(after.suggestions.every((s) => s.longerDay)).toBe(true)
  })

  it('never suggests a study day when every day is already one', () => {
    const plan = planStudy(short())
    expect(plan.shortfalls).not.toEqual([])
    expect(plan.fixes.some((fix) => fix.kind === 'days')).toBe(false)
  })

  it('suggests the study day that helps most when some days are not study days', () => {
    // Study days Mon + Fri only; due Thu 10 Dec 23:00 → only Monday counts
    const plan = planStudy(short({
      preferences: { ...PREFS, dailyStudyHours: 2, studyDays: ['monday', 'friday'] },
      assignments: [assignment({ title: 'Report', dueDate: at(2026, 12, 10, 23), estimatedHours: 4 })],
    }))
    const day = plan.fixes.find((fix) => fix.kind === 'days')
    // Tuesday and Wednesday each add 2 h; ties keep the weekday order
    expect(day).toMatchObject({ label: 'Also study on Tuesdays', minutes: 120, options: { extraDays: ['tuesday'] } })
  })

  it('counts the items and the time short, and lists each item on one line', () => {
    const plan = planStudy(short({
      assignments: [
        assignment({ id: 'a', title: 'Report', dueDate: at(2026, 12, 9, 23), estimatedHours: 6 }),
        assignment({ id: 'b', title: 'Essay', dueDate: at(2026, 12, 9, 23), estimatedHours: 2 }),
      ],
    }))
    expect(plan.shortfalls.map((s) => s.text)).toEqual([
      expect.stringMatching(/^CS301 (Essay|Report): about [\d.]+ (h|min) short$/),
      expect.stringMatching(/^CS301 (Essay|Report): about [\d.]+ (h|min) short$/),
    ])
    const minutesShort = plan.shortfalls.reduce((sum, s) => sum + s.minutes, 0)
    expect(minutesShort).toBe(6 * 60)
    expect(plan.summary.shortfallText).toBe('2 items need more time than fits (about 6 h).')
  })

  it('never suggests outside the hours of the study times', () => {
    const plan = planStudy(input({
      preferences: { ...PREFS, preferredStudyTimes: STUDY_TIMES, dailyStudyHours: 8 },
      assignments: [assignment({ dueDate: at(2026, 12, 13, 23), estimatedHours: 20 })],
      options: { longerDays: true },
    }))
    expect(plan.suggestions.length).toBeGreaterThan(0)
    for (const s of plan.suggestions) {
      const start = new Date(s.start)
      const end = new Date(s.end)
      expect(start.getHours()).toBeGreaterThanOrEqual(8)
      expect(end.getHours() * 60 + end.getMinutes()).toBeLessThanOrEqual(22 * 60)
    }
  })
})
