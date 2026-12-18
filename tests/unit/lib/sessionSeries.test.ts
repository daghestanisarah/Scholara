import { describe, expect, it } from 'vitest'
import { toDateOnly } from '@/lib/academicCalendar'
import {
  defaultRule,
  defaultUntil,
  expandSeries,
  keptCompleted,
  maxUntil,
  nextSeriesId,
  ownChanges,
  scopeCount,
  scopeNotes,
  seriesConflictLines,
  seriesConflicts,
  seriesDeleteBatch,
  seriesDrafts,
  seriesEditBatch,
  seriesSummaryText,
  seriesText,
  type SeriesEdit,
} from '@/lib/sessionSeries'
import { planStudy } from '@/lib/studyPlan'
import type { AcademicEvent, RepeatRule, StudySession } from '@/types'
import { assignment, at, course, session } from '../factories'

/** Monday 4 January 2027, 18:00–19:30. */
const FIRST = { start: new Date(2027, 0, 4, 18), end: new Date(2027, 0, 4, 19, 30) }
const NOW = new Date(2027, 0, 1, 9)
const WEEKLY: RepeatRule = { interval: 1, weekdays: ['monday'], until: '2027-02-01', skipNoClassDays: true }
const days = (spans: { start: Date }[]) => spans.map((span) => toDateOnly(span.start))

const calendar = (extra: Partial<AcademicEvent>[] = []): AcademicEvent[] =>
  [
    { id: 'ce', title: 'Classes end', category: 'classes_end', start: '2027-04-29' },
    { id: 'se', title: 'Semester ends', category: 'semester_end', start: '2027-05-20' },
    ...extra,
  ].map((event) => ({ precision: 'exact', source: 'calendar_upload', ...event }) as AcademicEvent)

describe('defaults', () => {
  it('ends with classes, else the semester, else after 8 weeks; at most one semester', () => {
    expect(defaultUntil(FIRST.start, calendar())).toBe('2027-04-29')
    expect(defaultUntil(FIRST.start, calendar().filter((e) => e.category !== 'classes_end'))).toBe('2027-05-20')
    // No calendar: 8 weekly sessions (4 Jan … 22 Feb)
    expect(defaultUntil(FIRST.start, [])).toBe('2027-02-22')
    expect(maxUntil(FIRST.start, calendar())).toBe('2027-05-20')
    expect(maxUntil(FIRST.start, [])).toBe('2027-04-25')
    expect(defaultRule(FIRST.start, [])).toEqual({ interval: 1, weekdays: ['monday'], until: '2027-02-22', skipNoClassDays: true })
  })
})

describe('expansion', () => {
  it('repeats every week on the day, to the until date (inclusive), at the same time and length', () => {
    const { occurrences, skipped } = expandSeries(FIRST, WEEKLY, [])
    expect(days(occurrences)).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25', '2027-02-01'])
    expect(occurrences.every((o) => o.start.getHours() === 18 && o.end.getTime() - o.start.getTime() === 90 * 60_000)).toBe(true)
    expect(occurrences[0].slot).toBe('2027-01-04')
    expect(skipped).toEqual([])
  })

  it('every 2 weeks, counted from the first week, on several days', () => {
    const rule: RepeatRule = { ...WEEKLY, interval: 2, weekdays: ['thursday', 'monday'], until: '2027-02-04' }
    expect(days(expandSeries(FIRST, rule, []).occurrences)).toEqual(['2027-01-04', '2027-01-07', '2027-01-18', '2027-01-21', '2027-02-01', '2027-02-04'])
  })

  it('starts on the first chosen weekday on or after the first day', () => {
    const rule: RepeatRule = { ...WEEKLY, weekdays: ['wednesday'], until: '2027-01-20' }
    expect(days(expandSeries(FIRST, rule, []).occurrences)).toEqual(['2027-01-06', '2027-01-13', '2027-01-20'])
  })

  it('skips holidays and breaks (and says which), unless asked not to', () => {
    const events = calendar([{ id: 'b', title: 'Spring break', category: 'break', start: '2027-01-11', end: '2027-01-17' }])
    const { occurrences, skipped } = expandSeries(FIRST, WEEKLY, events)
    expect(days(occurrences)).toEqual(['2027-01-04', '2027-01-18', '2027-01-25', '2027-02-01'])
    expect(skipped.map((s) => [toDateOnly(s.day), s.title])).toEqual([['2027-01-11', 'Spring break']])
    expect(seriesSummaryText(occurrences, skipped)).toBe('4 sessions, Mon 4 Jan to Mon 1 Feb · 1 skipped (Spring break)')
    expect(expandSeries(FIRST, { ...WEEKLY, skipNoClassDays: false }, events).occurrences).toHaveLength(5)
  })

  it('describes the rule', () => {
    expect(seriesText(WEEKLY)).toBe('Every Monday until 1 Feb')
    expect(seriesText({ ...WEEKLY, weekdays: ['thursday', 'monday'] })).toBe('Every week on Mon and Thu until 1 Feb')
    expect(seriesText({ ...WEEKLY, interval: 2 })).toBe('Every 2 weeks on Monday until 1 Feb')
    expect(seriesSummaryText([], [])).toMatch(/^No sessions/)
  })
})

describe('overlaps for a new series', () => {
  it('lists the days that overlap a class or another session', () => {
    const cs = course({}, [{ day: 'monday', startTime: '18:30', endTime: '19:30', location: 'Room 1', type: 'lecture' }])
    const other = session({ id: 'x', start: at(2027, 1, 19, 19), end: at(2027, 1, 19, 20) })
    const { occurrences } = expandSeries(FIRST, { ...WEEKLY, weekdays: ['monday', 'tuesday'] }, [])
    const conflicts = seriesConflicts(occurrences, { sessions: [other], courses: [cs], events: [] })
    expect(seriesConflictLines(conflicts)).toEqual([
      // 5 Mondays + 4 Tuesdays (until Mon 1 Feb)
      '5 of 9 sessions overlap a class: Mon 4 Jan, Mon 11 Jan, Mon 18 Jan, Mon 25 Jan and 1 more',
      '1 of 9 sessions overlaps another session: Tue 19 Jan',
    ])
    expect(seriesConflictLines(seriesConflicts(occurrences, { sessions: [], courses: [], events: [] }))).toEqual([])
  })
})

// ── Edits and deletes ──

/** The weekly Monday series as saved sessions s1…s5, with ids by slot. */
function savedSeries(rule: RepeatRule = WEEKLY): StudySession[] {
  const drafts = seriesDrafts({ courseId: 'c1', title: 'Heaps', type: 'reading' }, 'series-1', rule, expandSeries(FIRST, rule, []).occurrences)
  return drafts.map((draft, index) => ({ ...draft, id: `s${index + 1}`, status: 'planned', isAutoGenerated: false }))
}

function edit(over: Partial<SeriesEdit> = {}): SeriesEdit {
  return { courseId: 'c1', title: 'Heaps', type: 'reading', start: FIRST.start, end: FIRST.end, rule: WEEKLY, ...over }
}

const context = { now: NOW, events: [], newSeriesId: 'series-2' }

describe('this / following / all', () => {
  it('"This session" changes only that one and marks it as changed', () => {
    const sessions = savedSeries()
    const batch = seriesEditBatch(sessions, sessions[1], 'this', edit({ title: 'Heaps (lab)', start: new Date(2027, 0, 12, 9), end: new Date(2027, 0, 12, 10) }), context)
    expect(batch.remove).toEqual([])
    expect(batch.add).toEqual([])
    expect(batch.put).toHaveLength(1)
    expect(batch.put[0]).toMatchObject({ id: 's2', title: 'Heaps (lab)', detached: true, repeat: { seriesId: 'series-1', slot: '2027-01-11' } })
  })

  it('"All" remakes the upcoming ones at the new time, but keeps one the student moved', () => {
    const sessions = savedSeries()
    // The student moved the 18 Jan one to Tuesday 08:00
    sessions[2] = { ...sessions[2], start: new Date(2027, 0, 19, 8).toISOString(), end: new Date(2027, 0, 19, 9).toISOString(), detached: true }
    expect(ownChanges(sessions, sessions[0], 'all').map((s) => s.id)).toEqual(['s3'])

    const batch = seriesEditBatch(sessions, sessions[0], 'all', edit({ title: 'Heaps review', start: new Date(2027, 0, 4, 20), end: new Date(2027, 0, 4, 21) }), context)
    expect(batch.remove.sort()).toEqual(['s1', 's2', 's4', 's5'])
    // Remade on every slot except the moved one's (no duplicate on Mon 18 Jan)
    expect(batch.add.map((draft) => draft.repeat?.slot)).toEqual(['2027-01-04', '2027-01-11', '2027-01-25', '2027-02-01'])
    expect(batch.add.every((draft) => new Date(draft.start).getHours() === 20 && draft.title === 'Heaps review')).toBe(true)
    // The moved one keeps its own day, time and title, and stays in the series
    const moved = batch.put.find((s) => s.id === 's3')
    expect(moved).toMatchObject({ title: 'Heaps', detached: true, repeat: { seriesId: 'series-1', slot: '2027-01-18' } })
    expect(moved?.start).toBe(new Date(2027, 0, 19, 8).toISOString())
  })

  it('"All" keeps completed and past ones at their time, with the new details', () => {
    const sessions = savedSeries()
    sessions[0] = { ...sessions[0], status: 'completed' }
    const batch = seriesEditBatch(sessions, sessions[2], 'all', edit({ title: 'New title' }), { ...context, now: new Date(2027, 0, 5) })
    expect(batch.remove).not.toContain('s1')
    expect(batch.put.find((s) => s.id === 's1')).toMatchObject({ title: 'New title', status: 'completed', start: sessions[0].start })
    expect(batch.add.map((d) => d.repeat?.slot)).toEqual(['2027-01-11', '2027-01-18', '2027-01-25', '2027-02-01'])
  })

  it('"This and following" starts a new series from that day; the earlier ones end the day before', () => {
    const sessions = savedSeries()
    const rule: RepeatRule = { ...WEEKLY, weekdays: ['wednesday'] }
    const batch = seriesEditBatch(sessions, sessions[2], 'following', edit({ rule, start: new Date(2027, 0, 20, 18), end: new Date(2027, 0, 20, 19, 30) }), context)
    expect(batch.remove.sort()).toEqual(['s3', 's4', 's5'])
    expect(batch.add.map((d) => [d.repeat?.seriesId, d.repeat?.slot])).toEqual([
      ['series-2', '2027-01-20'],
      ['series-2', '2027-01-27'],
    ])
    const earlier = batch.put.filter((s) => s.repeat?.seriesId === 'series-1')
    expect(earlier.map((s) => [s.id, s.repeat?.rule.until])).toEqual([
      ['s1', '2027-01-17'],
      ['s2', '2027-01-17'],
    ])
  })

  it('"This and following" after editing a later one on its own: that one keeps its details and joins the new series', () => {
    const sessions = savedSeries()
    sessions[3] = { ...sessions[3], title: 'Heaps: exam questions', detached: true }
    const monday11 = { start: new Date(2027, 0, 11, 18), end: new Date(2027, 0, 11, 19, 30) }
    const batch = seriesEditBatch(sessions, sessions[1], 'following', edit({ title: 'Heaps, part 2', ...monday11 }), context)
    expect(batch.remove.sort()).toEqual(['s2', 's3', 's5'])
    expect(batch.put.find((s) => s.id === 's4')).toMatchObject({ title: 'Heaps: exam questions', detached: true, repeat: { seriesId: 'series-2' } })
    expect(batch.add.map((d) => d.repeat?.slot)).toEqual(['2027-01-11', '2027-01-18', '2027-02-01'])
  })

  it('deletes this one, or the following (ending the earlier ones), or all; completed ones stay', () => {
    const sessions = savedSeries()
    expect(seriesDeleteBatch(sessions, sessions[2], 'this')).toEqual({ put: [], remove: ['s3'], add: [] })

    const following = seriesDeleteBatch(sessions, sessions[2], 'following')
    expect(following.remove).toEqual(['s3', 's4', 's5'])
    expect(following.put.map((s) => [s.id, s.repeat?.rule.until])).toEqual([
      ['s1', '2027-01-17'],
      ['s2', '2027-01-17'],
    ])

    sessions[0] = { ...sessions[0], status: 'completed' }
    const all = seriesDeleteBatch(sessions, sessions[2], 'all')
    expect(all.remove).toEqual(['s2', 's3', 's4', 's5'])
    expect(keptCompleted(sessions, sessions[2], 'all')).toBe(1)
  })

  it('deleting "This and following" after editing one includes the one the student changed', () => {
    const sessions = savedSeries()
    sessions[3] = { ...sessions[3], title: 'Changed', detached: true, start: new Date(2027, 0, 26, 9).toISOString(), end: new Date(2027, 0, 26, 10).toISOString() }
    expect(seriesDeleteBatch(sessions, sessions[2], 'following').remove).toEqual(['s3', 's4', 's5'])
    expect(ownChanges(sessions, sessions[2], 'following').map((s) => s.id)).toEqual(['s4'])
  })
})

describe('the scope dialog', () => {
  it('says how many sessions the student changed keep their own time (edits)', () => {
    const sessions = savedSeries()
    expect(scopeNotes(sessions, sessions[0], 'all', 'edit')).toEqual([])
    sessions[2] = { ...sessions[2], detached: true }
    expect(scopeNotes(sessions, sessions[0], 'all', 'edit')).toEqual(['1 session you changed yourself keeps its own time.'])
    sessions[4] = { ...sessions[4], detached: true }
    expect(scopeNotes(sessions, sessions[0], 'following', 'edit')).toEqual(['2 sessions you changed yourself keep their own time.'])
    // Not counted: the one being edited, and "This session"
    expect(scopeNotes(sessions, sessions[2], 'following', 'edit')).toEqual(['1 session you changed yourself keeps its own time.'])
    expect(scopeNotes(sessions, sessions[0], 'this', 'edit')).toEqual([])
  })
  it('says completed sessions stay (deletes), and counts each choice', () => {
    const sessions = savedSeries()
    sessions[0] = { ...sessions[0], status: 'completed' }
    expect(scopeNotes(sessions, sessions[2], 'all', 'delete')).toEqual(['1 completed session stays as your record.'])
    expect(scopeNotes(sessions, sessions[2], 'following', 'delete')).toEqual([])
    expect(scopeCount(sessions, sessions[2], 'following')).toBe(3)
    expect(scopeCount(sessions, sessions[2], 'all')).toBe(5)
  })
  it('numbers new series after the highest in use', () => {
    expect(nextSeriesId([])).toBe('series-1')
    const sessions = savedSeries()
    sessions[0] = { ...sessions[0], repeat: { ...sessions[0].repeat!, seriesId: 'series-7' } }
    expect(nextSeriesId(sessions)).toBe('series-8')
  })
})

describe('Plan for me with a repeating session', () => {
  it('counts the occurrences as existing time and, when linked, as planned work', () => {
    const now = new Date(2027, 0, 4, 8)
    const due = assignment({ dueDate: at(2027, 1, 16, 23), estimatedHours: 4 })
    const base = {
      now, horizon: 'until_exams' as const, weekOne: new Date(2026, 8, 28), courses: [course()], exams: [], events: [],
      projects: [], materials: [], assignments: [due],
      preferences: { dailyStudyHours: 3, preferredStudyTimes: ['evening' as const], maxSessionMinutes: 90, studyDays: ['monday' as const, 'tuesday' as const, 'wednesday' as const, 'thursday' as const, 'friday' as const, 'saturday' as const, 'sunday' as const], weekStart: 'monday' as const },
    }
    const rule: RepeatRule = { ...WEEKLY, weekdays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], until: '2027-01-16' }
    const linked = seriesDrafts({ courseId: 'c1', title: 'Homework', type: 'assignment_work', relatedTo: { type: 'assignment', id: 'a1' } }, 'series-1', rule, expandSeries({ start: new Date(2027, 0, 4, 19), end: new Date(2027, 0, 4, 20) }, rule, []).occurrences)
      .map((draft, index): StudySession => ({ ...draft, id: `r${index}`, status: 'planned', isAutoGenerated: false }))
    // 1 h a day linked to the homework already covers its 4 h before it is due (ready by Fri 15 Jan)
    expect(planStudy({ ...base, sessions: [] }).suggestions.length).toBeGreaterThan(0)
    expect(planStudy({ ...base, sessions: linked }).suggestions).toEqual([])
    // Not linked, the same series still takes the time: no suggestion overlaps it
    const own = linked.map(({ relatedTo: _r, ...rest }) => rest)
    const plan = planStudy({ ...base, sessions: own })
    for (const s of plan.suggestions) {
      expect(own.some((o) => new Date(o.start) < new Date(s.end) && new Date(o.end) > new Date(s.start))).toBe(false)
    }
  })
})
