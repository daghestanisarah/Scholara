import { addDays, startOfWeek } from '@/lib/dates'
import { monthBounds, teachingWeekBounds, toDateOnly } from '@/lib/academicCalendar'
import { MONTH_ONLY_WARNING, WEEK_ONLY_WARNING } from '@/lib/calendarParsing'
import type { AcademicCalendar, ExtractedAcademicEvent } from '@/types'
import { mockExams } from './exams'
import { mockStudent } from './student'

/**
 * The student's saved academic calendar. The app starts WITHOUT one (D-037): the student uploads
 * it on /calendar/import. Mock: in memory, so it lasts until the page is reloaded.
 */
export const mockAcademicCalendar: { current: AcademicCalendar | null } = { current: null }

const longDate = (date: Date) =>
  date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const shortDate = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
const monthName = (date: Date) => date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

/**
 * FICTIONAL sample calendar for the demo extraction (PDF, Word and photos, D-038), built relative
 * to today like the other mock data so it always matches the student's current week:
 * - teaching week 1 = `currentWeek` weeks ago (week 11 now);
 * - the midterm period is the month of the first midterm (vague: month precision);
 * - the final exams period is vague too: the month of the finals, or the week if they span two months.
 *   Courses with an exact final override it (D-037); the others plan for its start.
 * No course-specific dates: those come from Moodle.
 */
export function sampleCalendarEvents(now = new Date()): ExtractedAcademicEvent[] {
  const weekOne = addDays(startOfWeek(now), -(mockStudent.currentWeek - 1) * 7)
  const weekDay = (week: number, dayIndex: number) => addDays(weekOne, (week - 1) * 7 + dayIndex)
  const examDates = (type: 'midterm' | 'final') =>
    mockExams
      .filter((exam) => exam.type === type)
      .map((exam) => new Date(exam.date))
      .sort((a, b) => a.getTime() - b.getTime())

  const midterms = examDates('midterm')
  const finals = examDates('final')
  const firstMidterm = midterms[0] ?? weekDay(8, 0)
  const firstFinal = finals[0] ?? weekDay(16, 0)
  const lastFinal = finals[finals.length - 1] ?? firstFinal

  const finalsWeek = startOfWeek(firstFinal)
  const breakStart = addDays(finalsWeek, -7)
  const classesEnd = addDays(breakStart, -3)
  const semesterEnd = addDays(startOfWeek(lastFinal), 11)
  const holiday = addDays(startOfWeek(now), 3)
  const registration = teachingWeekBounds(12, weekOne)
  const midtermMonth = monthBounds(firstMidterm.getFullYear(), firstMidterm.getMonth())

  const finalsInOneMonth = firstFinal.getMonth() === lastFinal.getMonth()
  const finalPeriod: ExtractedAcademicEvent = finalsInOneMonth
    ? {
        title: 'Final exams',
        category: 'final_period',
        ...monthBounds(firstFinal.getFullYear(), firstFinal.getMonth()),
        precision: 'month',
        confidence: 'medium',
        originalText: `Final examinations: ${monthName(firstFinal)} (timetable to be announced)`,
        warning: MONTH_ONLY_WARNING,
      }
    : {
        title: 'Final exams',
        category: 'final_period',
        ...teachingWeekBounds(Math.round((finalsWeek.getTime() - weekOne.getTime()) / (7 * 86_400_000)) + 1, weekOne),
        precision: 'week',
        confidence: 'medium',
        originalText: `Final examinations: week of ${shortDate(finalsWeek)} (timetable to be announced)`,
        warning: WEEK_ONLY_WARNING,
      }

  const day = (date: Date) => toDateOnly(date)

  return [
    {
      title: 'Semester starts',
      category: 'semester_start',
      start: day(addDays(weekOne, -7)),
      precision: 'day',
      confidence: 'high',
      originalText: `Fall semester begins (orientation week): ${longDate(addDays(weekOne, -7))}`,
    },
    {
      title: 'Classes start',
      category: 'classes_start',
      start: day(weekOne),
      precision: 'day',
      confidence: 'high',
      originalText: `First day of classes: ${longDate(weekOne)}`,
    },
    {
      title: 'Last day to add or drop a course',
      category: 'add_drop',
      start: day(weekDay(2, 4)),
      precision: 'day',
      confidence: 'high',
      originalText: `Add/drop period ends: ${longDate(weekDay(2, 4))}`,
    },
    {
      title: 'Midterm exams',
      category: 'midterm_period',
      ...midtermMonth,
      precision: 'month',
      confidence: 'medium',
      originalText: `Midterm examinations: ${monthName(firstMidterm)}`,
      warning: MONTH_ONLY_WARNING,
    },
    {
      title: 'Public holiday (no classes)',
      category: 'holiday',
      start: day(holiday),
      precision: 'day',
      confidence: 'high',
      originalText: `National holiday, no classes: ${longDate(holiday)}`,
    },
    {
      title: 'Registration for next semester',
      category: 'registration',
      ...registration,
      precision: 'week',
      confidence: 'medium',
      originalText: 'Spring registration opens: Week 12',
      warning: WEEK_ONLY_WARNING,
    },
    {
      title: 'Last day to withdraw from a course',
      category: 'withdrawal_deadline',
      start: day(weekDay(13, 3)),
      precision: 'day',
      confidence: 'high',
      originalText: `Withdrawal deadline (grade W): ${longDate(weekDay(13, 3))}`,
    },
    {
      title: 'Last day of classes',
      category: 'classes_end',
      start: day(classesEnd),
      precision: 'day',
      confidence: 'high',
      originalText: `Last day of classes: ${longDate(classesEnd)}`,
    },
    {
      title: 'Winter break',
      category: 'break',
      start: day(breakStart),
      end: day(addDays(breakStart, 6)),
      precision: 'range',
      confidence: 'high',
      originalText: `Winter break / reading week: ${shortDate(breakStart)} – ${shortDate(addDays(breakStart, 6))}`,
    },
    finalPeriod,
    {
      title: 'Semester ends',
      category: 'semester_end',
      start: day(semesterEnd),
      precision: 'day',
      confidence: 'high',
      originalText: `End of semester: ${longDate(semesterEnd)}`,
    },
  ]
}
