/** The top-bar search index (D-029) and its "Important dates" group (D-037). */
import { describe, expect, it } from 'vitest'
import { sampleCalendarEvents } from '@/data/mock/academicCalendar'
import { buildSearchIndex, countResults, searchGroups, type SearchData } from '@/features/search/searchEntries'
import type { AcademicEvent } from '@/types'
import { NOW } from '../../now'
import { addDays, monthName, shortDay, weekday } from '../../dates'
import { assignment, at, course, exam } from '../factories'

// Saturday 10:00 of the frozen week. The sample calendar takes its exam months from the mock exams,
// which are relative to NOW, so `now` must follow NOW too (not a fixed date)
const now = weekday(5)
now.setHours(10)
// The months of the first mock midterm (in 6 days) and final (in 24 days)
const finalsMonth = monthName(addDays(NOW, 24))
const events: AcademicEvent[] = sampleCalendarEvents(now).map((event, index) => ({ ...event, id: `cal-${index + 1}`, source: 'calendar_upload' }))
const byCategory = (category: AcademicEvent['category']) => events.find((event) => event.category === category)!

const empty: SearchData = { courses: [], assignments: [], projects: [], exams: [], materials: [], conversations: [], events: [] }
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
