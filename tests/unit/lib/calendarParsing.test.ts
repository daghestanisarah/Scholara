import { describe, expect, it } from 'vitest'
import { categorize, extractFromText, parseIcs } from '@/lib/calendarParsing'
import type { ExtractedAcademicEvent } from '@/types'

// Parsing takes its reference date explicitly, so these cases use fixed dates (no NOW needed):
// Saturday 12 December 2026, teaching week 1 = Monday 28 September 2026.
const referenceDate = new Date(2026, 11, 12)
const weekOne = new Date(2026, 8, 28)
const context = { referenceDate, weekOne }
const one = (line: string) => extractFromText(line, context).events[0]
const pick = (event: ExtractedAcademicEvent | undefined) =>
  event && {
    title: event.title,
    category: event.category,
    start: event.start,
    end: event.end,
    precision: event.precision,
    confidence: event.confidence,
    warning: event.warning,
  }

describe('categorize', () => {
  it.each([
    ['Last day to withdraw from a course', 'withdrawal_deadline'],
    ['Add/drop period ends', 'add_drop'],
    ['Midterm examinations', 'midterm_period'],
    ['Mid-term exams', 'midterm_period'],
    ['Midterm exams begin', 'midterm_period'],
    ['Final examinations', 'final_period'],
    ['Finals week', 'final_period'],
    ['CS301 exam', 'exam_day'],
    ['Spring registration opens', 'registration'],
    ['Semester registration opens', 'registration'],
    ['First day of classes', 'classes_start'],
    ['Classes begin', 'classes_start'],
    ['Classes commence', 'classes_start'],
    ['Lectures open', 'classes_start'],
    ['First day of lectures', 'classes_start'],
    ['Last day of classes', 'classes_end'],
    ['Classes close', 'classes_end'],
    ['Teaching ends', 'classes_end'],
    ['Winter break', 'break'],
    ['Reading week', 'break'],
    ['National holiday, no classes', 'holiday'],
    ['Semester begins (orientation)', 'semester_start'],
    ['Fall Semester 2026 begins: 21 September 2026', 'semester_start'],
    ['Semester opens', 'semester_start'],
    ['Term commences', 'semester_start'],
    ['First day of the semester', 'semester_start'],
    ['End of semester', 'semester_end'],
    ['Fall semester closes', 'semester_end'],
    ['Last day of the term', 'semester_end'],
    ['Spring Term 2027 ends', 'semester_end'],
    ['Last day to withdraw', 'withdrawal_deadline'],
    ['Last day to withdraw from the semester', 'withdrawal_deadline'],
    ['Graduation ceremony', 'other'],
  ])('%s → %s', (text, category) => {
    expect(categorize(text)).toBe(category)
  })
})

describe('extractFromText: date formats', () => {
  it('"Fall Semester 2026 begins: 21 September 2026" → Semester starts, titled from the line', () => {
    expect(pick(one('Fall Semester 2026 begins: 21 September 2026'))).toEqual({
      title: 'Fall Semester 2026 begins', category: 'semester_start', start: '2026-09-21', precision: 'day', confidence: 'high',
    })
  })
  it('day month year', () => {
    expect(pick(one('Classes start: 28 September 2026'))).toEqual({
      title: 'Classes start', category: 'classes_start', start: '2026-09-28', precision: 'day', confidence: 'high',
    })
  })
  it('weekday + ordinal', () => expect(one('Tuesday 15th December - Exam day').start).toBe('2026-12-15'))
  it('"Dec 15" infers the year', () => {
    expect(pick(one('Withdrawal deadline Dec 15'))).toEqual({
      title: 'Withdrawal deadline', category: 'withdrawal_deadline', start: '2026-12-15', precision: 'day', confidence: 'high',
    })
  })
  it('a month after the reference → next year', () => expect(one('Semester ends Jan 8').start).toBe('2027-01-08'))
  it('more than ~3 months back → next year', () => expect(one('Something Sep 1').start).toBe('2027-09-01'))
  it('within ~3 months back → this year', () => expect(one('Something Oct 1').start).toBe('2026-10-01'))
  it('dd/mm/yyyy', () => {
    expect(pick(one('Last day of classes 15/12/2026'))).toEqual({
      title: 'Last day of classes', category: 'classes_end', start: '2026-12-15', precision: 'day', confidence: 'high',
    })
  })
  it('ISO date', () => expect(one('Registration 2027-01-20').start).toBe('2027-01-20'))
  it('range within a month', () => {
    expect(pick(one('Final exams: 5–9 January'))).toEqual({
      title: 'Final exams', category: 'final_period', start: '2027-01-05', end: '2027-01-09', precision: 'range', confidence: 'high',
    })
  })
  it('range across months', () => {
    expect(pick(one('Winter break 28 Dec – 3 Jan'))).toEqual({
      title: 'Winter break', category: 'break', start: '2026-12-28', end: '2027-01-03', precision: 'range', confidence: 'high',
    })
  })
  it('"Jan 5-9, 2027"', () => {
    expect(pick(one('Finals Jan 5-9, 2027'))).toEqual({
      title: 'Finals', category: 'final_period', start: '2027-01-05', end: '2027-01-09', precision: 'range', confidence: 'high',
    })
  })
  it('"Dec 28 – Jan 3"', () => {
    expect(pick(one('Break: Dec 28 – Jan 3'))).toEqual({
      title: 'Break', category: 'break', start: '2026-12-28', end: '2027-01-03', precision: 'range', confidence: 'high',
    })
  })
  it('"Week 12" → week precision, medium confidence', () => {
    expect(pick(one('Spring registration opens: Week 12'))).toEqual({
      title: 'Spring registration opens', category: 'registration', start: '2026-12-14', end: '2026-12-20', precision: 'week', confidence: 'medium', warning: 'Only the teaching week is given',
    })
  })
  it('"Week N" counts from the text\'s own "Classes start" (its Monday), not the given week one', () => {
    const events = extractFromText('Classes start: Wednesday 7 October 2026\nReading week: Week 3', context).events
    expect(pick(events[1])).toMatchObject({ start: '2026-10-19', end: '2026-10-25', precision: 'week' })
  })
  it('"Semester starts" anchors week 1 when there is no "Classes start"; an exact classes start wins', () => {
    expect(extractFromText('Semester starts: 5 October 2026\nQuiz: Week 2', context).events[1].start).toBe('2026-10-12')
    expect(extractFromText('Semester starts: 5 October 2026\nClasses start: 12 October 2026\nQuiz: Week 2', context).events[2].start).toBe('2026-10-19')
  })
  it('without a start date in the text, the given week one is used', () => {
    expect(extractFromText('Classes start: November\nQuiz: Week 2', context).events[1].start).toBe('2026-10-05')
  })
  it('month only → month precision, medium confidence, warning', () => {
    expect(pick(one('Midterm exams: November'))).toEqual({
      title: 'Midterm exams', category: 'midterm_period', start: '2026-11-01', end: '2026-11-30', precision: 'month', confidence: 'medium', warning: 'Only the month is given',
    })
  })
  it('month only, next year', () => expect(one('Final exams: January').start).toBe('2027-01-01'))
  it('month with year', () => expect(one('Final exams: January 2027').end).toBe('2027-01-31'))
  it('an impossible date (31 Feb) falls back to the month', () => expect(one('Thing 31 Feb 2027').precision).toBe('month'))
  it('a line with only a date gets a default title', () => expect(one('15 December 2026').title).toBe('Important date'))
})

describe('extractFromText: whole texts', () => {
  it('skips lines without a date and says how many', () => {
    const result = extractFromText('Fall 2026 Academic Calendar\n\nClasses start: 28 September 2026\nSome junk line\nMidterm exams: November\n', context)
    expect(result.events).toHaveLength(2)
    expect(result.warnings).toEqual(['2 lines had no date and were skipped.'])
  })
  it('text without dates', () => {
    expect(extractFromText('nothing here', context).warnings[0]).toBe('No dates were found in this text.')
  })
})

describe('parseIcs', () => {
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0',
    'BEGIN:VEVENT', 'SUMMARY:Winter break', 'DTSTART;VALUE=DATE:20261228', 'DTEND;VALUE=DATE:20270104', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Last day to withdraw', 'DTSTART;VALUE=DATE:20261224', 'DTEND;VALUE=DATE:20261225', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Final exam', ' ination period', 'DTSTART:20270105T090000', 'DTEND:20270105T120000', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Weekly seminar', 'DTSTART:20261001T100000Z', 'RRULE:FREQ=WEEKLY', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Broken', 'DTSTART:garbage', 'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  const parsed = parseIcs(ics)

  it('reads every event with a readable date', () => expect(parsed.events).toHaveLength(4))
  it('all-day range: DTEND is exclusive', () => {
    expect(pick(parsed.events[0])).toEqual({
      title: 'Winter break', category: 'break', start: '2026-12-28', end: '2027-01-03', precision: 'range', confidence: 'high',
    })
  })
  it('one all-day date', () => {
    expect(pick(parsed.events[1])).toEqual({
      title: 'Last day to withdraw', category: 'withdrawal_deadline', start: '2026-12-24', precision: 'day', confidence: 'high',
    })
  })
  it('folded line + timed event', () => {
    expect(pick(parsed.events[2])).toEqual({
      title: 'Final examination period', category: 'final_period', start: '2027-01-05', precision: 'day', confidence: 'high',
    })
  })
  it('warns about repeating events and unreadable dates', () => {
    expect(parsed.warnings).toEqual(['1 repeating event was added once, on the first date.', '1 event without a readable date was skipped.'])
  })
  it('a calendar without events', () => {
    expect(parseIcs('BEGIN:VCALENDAR\nEND:VCALENDAR').warnings).toEqual(['No events were found in this calendar file.'])
  })
})
