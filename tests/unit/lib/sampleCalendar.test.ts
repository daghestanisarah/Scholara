/** The demo's sample calendar for a brand-new account (D-062): no exams and week 1 is this week. */
import { expect, it } from 'vitest'
import { toDateOnly } from '@/lib/academicCalendar'
import { startOfWeek } from '@/lib/dates'
import { buildSampleCalendar } from '@/lib/sampleCalendar'
import { NOW } from '../../now'

it('without exams: midterms around week 8, finals around week 16, every date in order', () => {
  const weekOne = startOfWeek(NOW)
  const events = buildSampleCalendar({ now: NOW, weekOne, exams: [] })
  expect(events).toHaveLength(11)
  const start = (category: string) => events.find((event) => event.category === category)?.start
  expect(start('classes_start')).toBe(toDateOnly(weekOne))
  expect(start('midterm_period')).toBe('2027-01-01') // week 8 starts on 25 January
  expect(start('final_period')).toBe('2027-03-01') // week 16 starts on 22 March
  for (const event of events) expect((event.end ?? event.start) >= event.start, event.title).toBe(true)
  expect(start('semester_end')! > start('final_period')!).toBe(true)
})
