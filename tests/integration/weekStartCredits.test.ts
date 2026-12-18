/**
 * The week start and credit system in the database (D-069, migration
 * 20261219090000_week_start_credits.sql): sign-up takes the browser's week start (anything else →
 * Monday), only the three week starts and credit systems are stored, credits are half steps 0–30
 * for every system, switching systems keeps the numbers, and row-level security still applies.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { parseDateOnly, teachingWeekNumber } from '@/lib/academicCalendar'
import { resetTimeZone } from '@/lib/timeZone'
import { resetWeekStart } from '@/lib/weekStart'
import { supabase } from '@/services/supabase/client'
import { supabaseCourseService as courses } from '@/services/supabase/courseService'
import { supabaseStudentService as studentService } from '@/services/supabase/studentService'
import type { CourseInput } from '@/lib/courses'
import { browserEnv, createStudent, deleteStudents, psql, type TestStudent } from './support/stack'

let saturday: TestStudent | undefined
let friday: TestStudent | undefined
let plain: TestStudent | undefined

beforeAll(async () => {
  for (const [name, value] of Object.entries(browserEnv())) vi.stubEnv(name, value)
  ;[saturday, friday, plain] = await Promise.all([
    createStudent('Saturday', 'Asia/Amman', { week_start: 'saturday' }),
    createStudent('Friday', 'Asia/Amman', { week_start: 'friday' }),
    createStudent('Plain'),
  ])
}, 60_000)

afterAll(async () => {
  await supabase().auth.signOut({ scope: 'local' })
  await deleteStudents(saturday, friday, plain)
  resetTimeZone()
  resetWeekStart()
  vi.unstubAllEnvs()
})

async function signInAs(student: TestStudent) {
  await supabase().auth.signOut({ scope: 'local' })
  const { error } = await supabase().auth.signInWithPassword({ email: student.email, password: student.password })
  if (error) throw error
}

const input = (credits: number): CourseInput => ({
  code: `C${Math.round(credits * 10)}`,
  title: 'Credits',
  instructor: '',
  credits,
  color: 'sky',
  description: '',
  meetings: [],
})

describe('week start', () => {
  it('sign-up takes the browser’s week start; anything else (or nothing) becomes Monday', async () => {
    const start = async (student?: TestStudent) => (await student!.db.from('preferences').select('week_start').single()).data?.week_start
    expect(await start(saturday)).toBe('saturday')
    expect(await start(friday)).toBe('monday')
    expect(await start(plain)).toBe('monday')
  })

  it('only Saturday, Sunday or Monday are stored (23514), and another student’s can’t be changed', async () => {
    const db = plain!.db
    expect((await db.from('preferences').update({ week_start: 'sunday' }).eq('user_id', plain!.id).select('week_start').single()).data)
      .toEqual({ week_start: 'sunday' })
    const { error } = await db.from('preferences').update({ week_start: 'friday' }).eq('user_id', plain!.id).select().single()
    expect(error?.code).toBe('23514')
    const other = await db.from('preferences').update({ week_start: 'monday' }).eq('user_id', saturday!.id).select()
    expect(other.data).toEqual([])
    expect(psql(`select week_start from public.preferences where user_id = '${saturday!.id}'`)).toBe('saturday')
  })

  it('the service saves it with the study preferences, and the current week counts from the student’s week start', async () => {
    await signInAs(saturday!)
    const student = await studentService.getCurrentStudent()
    expect(student.preferences.weekStart).toBe('saturday')
    const saved = await studentService.updateStudyPreferences({ ...student.preferences, weekStart: 'sunday' })
    expect(saved.preferences.weekStart).toBe('sunday')
    // teaching_week_one is a Monday; with a Sunday start, week 1 is the week that contains it
    const weekOne = parseDateOnly(psql(`select teaching_week_one from public.profiles where user_id = '${saturday!.id}'`))
    expect(saved.currentWeek).toBe(Math.max(1, teachingWeekNumber(new Date(), weekOne)))
    await expect(studentService.updateStudyPreferences({ ...saved.preferences, weekStart: 'friday' as 'monday' })).rejects.toThrow(/Saturday, Sunday or Monday/)
  })
})

describe('credit system', () => {
  it('is credit hours by default; only the three systems are stored', async () => {
    const db = plain!.db
    expect((await db.from('profiles').select('credit_system').single()).data).toEqual({ credit_system: 'credit_hours' })
    expect((await db.from('profiles').update({ credit_system: 'ects' }).eq('user_id', plain!.id).select('credit_system').single()).data)
      .toEqual({ credit_system: 'ects' })
    const { error } = await db.from('profiles').update({ credit_system: 'quarter_hours' }).eq('user_id', plain!.id).select().single()
    expect(error?.code).toBe('23514')
  })

  it('credits are half steps from 0 to 30 for every system (save_course); switching systems keeps them', async () => {
    await signInAs(plain!)
    const ects = await courses.createCourse(input(7.5))
    expect(ects.credits).toBe(7.5)
    expect((await courses.createCourse(input(30))).credits).toBe(30)
    expect((await courses.createCourse(input(3))).credits).toBe(3)
    for (const bad of [30.5, 1.25, -1]) {
      await expect(courses.createCourse(input(bad)), String(bad)).rejects.toBeInstanceOf(Error)
    }
    const { error } = await plain!.db.rpc('save_course', {
      p_course: { code: 'RAW', title: 'Raw', credits: 2.25, color: 'sky' },
      p_meetings: [],
    })
    expect(error?.code).toBe('23514')

    const current = await studentService.getCurrentStudent()
    const switched = await studentService.updateStudentProfile({
      firstName: current.firstName, lastName: current.lastName, preferredName: '', email: current.email,
      studentNumber: '', university: '', faculty: '', major: '', academicYear: undefined, semester: '',
      timeZone: current.timeZone, creditSystem: 'none',
    })
    expect(switched.creditSystem).toBe('none')
    expect((await courses.getCourses()).find((course) => course.id === ects.id)?.credits).toBe(7.5)
  })

  it('the column is a number now, and the old whole numbers still fit', () => {
    expect(psql(`select data_type from information_schema.columns where table_name = 'courses' and column_name = 'credits'`)).toBe('numeric')
    expect(psql(`select pg_get_constraintdef(oid) from pg_constraint where conname = 'courses_credits_check'`)).toMatch(/30/)
  })
})
