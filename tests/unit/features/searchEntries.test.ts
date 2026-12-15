/** The top-bar search index (D-029) and its "Important dates" group (D-037). */
import { describe, expect, it } from 'vitest'
import { sampleCalendarEvents } from '@/data/mock/academicCalendar'
import { buildSearchIndex, countResults, searchGroups, type SearchData } from '@/features/search/searchEntries'
import type { AcademicEvent, RepeatRule, StudySession } from '@/types'
import { NOW } from '../../now'
import { addDays, dateOnly, monthName, shortDay, startOfDay, weekday } from '../../dates'
import { assignment, at, course, exam, session } from '../factories'

// Saturday 10:00 of the frozen week. The sample calendar takes its exam months from the mock exams,
// which are relative to NOW, so `now` must follow NOW too (not a fixed date)
const now = weekday(5)
now.setHours(10)
// The months of the first mock midterm (in 6 days) and final (in 24 days)
const finalsMonth = monthName(addDays(NOW, 24))
const events: AcademicEvent[] = sampleCalendarEvents(now).map((event, index) => ({ ...event, id: `cal-${index + 1}`, source: 'calendar_upload' }))
const byCategory = (category: AcademicEvent['category']) => events.find((event) => event.category === category)!

const empty: SearchData = { courses: [], assignments: [], projects: [], exams: [], materials: [], conversations: [], events: [], sessions: [] }
const titles = (index: ReturnType<typeof buildSearchIndex>, query: string, group: string) =>
  searchGroups(index, query)
    .find((g) => g.id === group)
    ?.options.map((option) => (option.kind === 'entry' ? option.entry.title : option.label))

describe('courses and assessments', () => {
  const data: SearchData = {
    ...empty,
    courses: [course({ id: 'c1', code: 'CS301', title: 'Algorithms' }), course({ id: 'c2', code: 'CS315', title: 'Databases', color: 'emerald' })],
    assignments: Array.from({ length: 7 }, (_, i) =>
      assignment({ id: `a${i}`, courseId: 'c2', title: `Database lab ${i + 1}`, dueDate: at(2026, 12, 14 + i, 23, 59) }),
    ),
    exams: [exam({ id: 'e1', courseId: 'c1', title: 'Algorithms midterm', date: at(2026, 12, 20, 9) })],
  }
  const index = buildSearchIndex(data, now)

  it('ranks the course with that code first', () => {
    expect(titles(index, 'cs315', 'courses')).toEqual(['Databases'])
    expect(titles(index, 'c', 'courses')).toEqual(['Algorithms', 'Databases'])
  })
  it('shows a few results per group and links to the rest', () => {
    const group = searchGroups(index, 'database lab').find((g) => g.id === 'assessments')!
    expect(group.total).toBe(7)
    const more = group.options.at(-1)!
    expect(more.kind).toBe('more')
    expect(more).toMatchObject({ label: 'See all 7 in Assignments', to: '/assignments?q=database%20lab' })
  })
  it('a 1-character query has no "See all" link', () => {
    expect(searchGroups(index, 'c').some((g) => g.options.some((option) => option.kind === 'more'))).toBe(false)
  })
  it('counts every match for screen readers', () => {
    const groups = searchGroups(index, 'algorithms')
    expect(countResults(groups)).toBe(groups.reduce((sum, g) => sum + g.total, 0))
    expect(groups.map((g) => g.id).slice(0, 2)).toEqual(['courses', 'assessments'])
  })
  it('without an index, only pages are searched', () => {
    expect(searchGroups(null, 'settings').map((g) => g.id)).toEqual(['pages'])
  })
})

describe('Important dates', () => {
  const index = buildSearchIndex({ ...empty, events }, now)

  it('has one entry per date, nearest first', () => {
    expect(index.dates).toHaveLength(events.length)
    expect(index.dates.slice(0, 2).map((entry) => entry.title)).toEqual(['Midterm exams', 'Public holiday (no classes)'])
  })
  it('shows the category and date, and links to the calendar', () => {
    const holiday = index.dates.find((entry) => entry.title.startsWith('Public holiday'))!
    expect(holiday.meta.map((part) => part.text)).toEqual(['Holiday', shortDay(weekday(3))])
    expect(holiday.to).toBe(`/calendar?event=${byCategory('holiday').id}`)
    const finals = index.dates.find((entry) => entry.title === 'Final exams')!
    expect(finals.meta.map((part) => part.text)).toEqual(['Final exams', `${finalsMonth} (dates TBA)`])
  })
  it('finds dates by title, category and date text', () => {
    expect(titles(index, 'holiday', 'dates')).toEqual(['Public holiday (no classes)'])
    expect(titles(index, 'final exams', 'dates')).toContain('Final exams')
    expect(titles(index, finalsMonth.toLowerCase(), 'dates')).toContain('Final exams')
  })
  it('comes before Pages & settings', () => {
    const ids = searchGroups(index, 'exams').map((g) => g.id)
    expect(ids.indexOf('dates')).toBeGreaterThanOrEqual(0)
    expect(ids.indexOf('dates')).toBeLessThan(ids.indexOf('pages'))
  })
  it('finds the Semester calendar page and its Settings section', () => {
    expect(titles(index, 'semester calendar', 'pages')?.filter((title) => title === 'Semester calendar')).toHaveLength(2)
  })
  it('has no dates group without a calendar', () => {
    expect(searchGroups(buildSearchIndex(empty, now), 'holiday').some((g) => g.id === 'dates')).toBe(false)
  })
})

describe('Study sessions (D-051)', () => {
  /** `days` from `now`'s day at `hours`, as an ISO string. */
  const day = (days: number, hours: number, minutes = 0) => {
    const date = startOfDay(addDays(now, days))
    date.setHours(hours, minutes)
    return date.toISOString()
  }
  const timed = (days: number, hours: number, length = 90) => ({
    start: day(days, hours),
    end: new Date(new Date(day(days, hours)).getTime() + length * 60_000).toISOString(),
  })
  const rule: RepeatRule = { interval: 1, weekdays: ['monday'], until: dateOnly(addDays(now, 60)), skipNoClassDays: true }
  const weekly = (id: string, days: number, status: StudySession['status'] = 'planned'): StudySession =>
    session({ id, title: 'Weekly review', status, ...timed(days, 18), repeat: { seriesId: 'series-1', rule, slot: dateOnly(addDays(now, days)) } })

  const data: SearchData = {
    ...empty,
    courses: [course({ id: 'c1', code: 'CS301', title: 'Algorithms' }), course({ id: 'c2', code: 'CS315', title: 'Databases', color: 'emerald' })],
    assignments: [assignment({ id: 'a1', courseId: 'c2', title: 'Normalization lab', dueDate: at(2026, 12, 20, 23, 59) })],
    sessions: [
      session({ id: 'past-near', title: 'Graph practice', ...timed(-1, 10) }),
      session({ id: 'past-far', title: 'Graph basics', status: 'completed', ...timed(-10, 10) }),
      session({ id: 'too-old', title: 'Graph intro', ...timed(-20, 10) }),
      session({ id: 'soon', title: 'Graph proofs', ...timed(2, 19) }),
      session({ id: 'later', title: 'Graph exercises', ...timed(9, 19) }),
      session({ id: 'too-far', title: 'Graph revision', ...timed(40, 19) }),
      session({ id: 'lab', courseId: 'c2', title: 'Lab prep', relatedTo: { type: 'assignment', id: 'a1' }, ...timed(3, 15) }),
      weekly('w-past', -5, 'completed'),
      weekly('w-next', 2),
      weekly('w-after', 9),
    ],
  }
  const index = buildSearchIndex(data, now)

  it('lists upcoming sessions first (soonest), then past ones (most recent), within the window', () => {
    expect(titles(index, 'graph', 'sessions')).toEqual(['Graph proofs', 'Graph exercises', 'Graph practice', 'Graph basics'])
  })
  it('finds a session by its course and by the item it studies', () => {
    expect(titles(index, 'databases', 'sessions')).toEqual(['Lab prep'])
    expect(titles(index, 'normalization', 'sessions')).toEqual(['Lab prep'])
  })
  it('shows a series once, as its next occurrence, marked Repeats', () => {
    const rows = index.sessions.filter((entry) => entry.title === 'Weekly review')
    expect(rows).toHaveLength(1)
    expect(rows[0].to).toBe('/planner?session=w-next')
    expect(rows[0].meta.map((part) => part.text).at(-1)).toBe('Repeats')
  })
  it('shows the course, day and time, and status', () => {
    const proofs = index.sessions.find((entry) => entry.title === 'Graph proofs')!
    expect(proofs.meta.map((part) => part.text)).toEqual(['CS301', `${shortDay(addDays(now, 2))}, 19:00–20:30`, 'Planned'])
    expect(index.sessions.find((entry) => entry.title === 'Graph basics')!.meta[2].text).toBe('Completed')
  })
  it('comes after Assignments & exams and before Important dates', () => {
    const ids = searchGroups(buildSearchIndex({ ...data, events }, now), 'lab').map((g) => g.id)
    expect(ids.indexOf('sessions')).toBe(ids.indexOf('assessments') + 1)
    const withDates = searchGroups(buildSearchIndex({ ...data, events, sessions: [session({ title: 'Holiday plan', ...timed(1, 10) })] }, now), 'holiday').map((g) => g.id)
    expect(withDates.indexOf('sessions')).toBeLessThan(withDates.indexOf('dates'))
  })
})
