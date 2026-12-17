/**
 * Courses in Supabase (part 3, D-059): the Supabase course service, called as the app calls it
 * (the app's client, public key, signed in), must read like the mock and keep the same rules:
 * Moodle courses only change colour, class times and weekly target and can't be deleted (D-030), deleting a
 * student's course cascades (D-055), and `save_course` only ever reaches the caller's own rows.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mockCourses } from '@/data/mock/courses'
import { mockStudent } from '@/data/mock/student'
import { MOODLE_COURSE_LOCKED, MOODLE_COURSE_UNDELETABLE, type CourseInput } from '@/lib/courses'
import { getCourseDeletionImpact as mockImpact } from '@/services/courseService'
import { supabase } from '@/services/supabase/client'
import { supabaseCourseService as courses } from '@/services/supabase/courseService'
import { supabaseStudyProgressService as progress } from '@/services/supabase/studyProgressService'
import { courseToSaveArgs } from '@/services/supabase/rows'
import type { Course } from '@/types'
import { DEMO_PASSWORD as SEED_PASSWORD } from '../../scripts/seed/buildSeedSql'
import { anonClient, browserEnv, createStudent, deleteStudents, psql, type TestStudent } from './support/stack'

let owner: TestStudent | undefined
let other: TestStudent | undefined

beforeAll(async () => {
  for (const [name, value] of Object.entries(browserEnv())) vi.stubEnv(name, value)
  ;[owner, other] = await Promise.all([createStudent('Courses'), createStudent('Other')])
})

afterAll(async () => {
  await supabase().auth.signOut({ scope: 'local' })
  await deleteStudents(owner, other)
  vi.unstubAllEnvs()
})

async function signInAs(email: string, password: string) {
  await supabase().auth.signOut({ scope: 'local' })
  const { error } = await supabase().auth.signInWithPassword({ email, password })
  if (error) throw error
}

const withoutId = ({ id: _id, ...course }: Course) => course
const input = (changes: Partial<CourseInput> = {}): CourseInput => ({
  code: 'CS101',
  title: 'Intro to Programming',
  instructor: '',
  credits: 3,
  color: 'sky',
  description: '',
  meetings: [
    { day: 'sunday', startTime: '08:00', endTime: '09:30', type: 'lecture', location: 'B12' },
    { day: 'tuesday', startTime: '14:00', endTime: '16:00', type: 'lab', location: '' },
  ],
  ...changes,
})

describe('the demo student (seed)', () => {
  beforeAll(() => signInAs(mockStudent.email, SEED_PASSWORD))

  it('has the mock courses, in order, with their class times', async () => {
    expect((await courses.getCourses()).map(withoutId)).toEqual(mockCourses.map(withoutId))
  })

  it('an old mock link finds no course', async () => {
    expect(await courses.getCourseById('course-cs301')).toBeUndefined()
  })

  it('deleting CS301 would remove what the mock says (counted, nothing deleted)', async () => {
    const cs301 = (await courses.getCourses()).find((course) => course.code === 'CS301')!
    expect(await courses.getCourseDeletionImpact(cs301.id)).toEqual(await mockImpact('course-cs301'))
  })

  it('a Moodle course takes a new colour, class times and weekly target, nothing else, and stays', async () => {
    const cs301 = (await courses.getCourses()).find((course) => course.code === 'CS301')!
    const { id, moodleCourseId: _moodle, ...details } = cs301
    const studied = (await progress.getStudyProgressByCourse(id))!
    try {
      const saved = await courses.updateCourse(id, { ...details, color: 'rose', meetings: details.meetings.slice(0, 1), weeklyGoalHours: 8 })
      expect(await progress.getStudyProgressByCourse(id)).toEqual({ ...studied, weeklyGoalHours: 8 }) // the rest stays
      expect(saved).toMatchObject({ color: 'rose', meetings: details.meetings.slice(0, 1), moodleCourseId: cs301.moodleCourseId })
      await expect(courses.updateCourse(id, { ...details, title: 'Renamed' })).rejects.toThrow(MOODLE_COURSE_LOCKED)
      await expect(courses.deleteCourse(id)).rejects.toThrow(MOODLE_COURSE_UNDELETABLE)

      // The database refuses the same, whatever the browser sends (D-030)
      const renamed = await supabase().rpc('save_course', { ...courseToSaveArgs({ ...details, title: 'Renamed' }), p_id: id })
      expect(renamed.error?.code).toBe('42501')
      const deleted = await supabase().from('courses').delete().eq('id', id).select('id')
      expect(deleted.error?.code).toBe('42501')
      expect((await courses.getCourseById(id))?.title).toBe(cs301.title)
    } finally {
      const { id: _id, moodleCourseId: _m, ...original } = cs301
      await courses.updateCourse(id, { ...original, weeklyGoalHours: studied.weeklyGoalHours })
    }
    expect(await courses.getCourseById(id)).toEqual(cs301)
  })
})

describe('a new student manages their courses', () => {
  beforeAll(async () => {
    if (!owner) throw new Error('no test student')
    await signInAs(owner.email, owner.password)
  })

  it('starts with none, adds one, edits it (class times replaced in order) and deletes it', async () => {
    expect(await courses.getCourses()).toEqual([])
    const added = await courses.createCourse(input({ code: ' CS101 ' }))
    expect(added).toEqual({ id: expect.stringMatching(/^[0-9a-f-]{36}$/), ...input() })
    expect(await courses.getCourses()).toEqual([added])

    const meetings: CourseInput['meetings'] = [{ day: 'thursday', startTime: '10:00', endTime: '11:00', type: 'tutorial', location: 'C1' }]
    const edited = await courses.updateCourse(added.id, input({ title: 'Programming I', credits: 4, meetings }))
    expect(edited).toEqual({ ...added, title: 'Programming I', credits: 4, meetings })
    expect(psql(`select count(*) from public.class_meetings where course_id = '${added.id}'`)).toBe('1')

    await courses.deleteCourse(added.id)
    expect(await courses.getCourses()).toEqual([])
    expect(psql(`select count(*) from public.class_meetings where course_id = '${added.id}'`)).toBe('0')
  })

  it('saves the weekly target with the course, reads it back and changes it (D-064)', async () => {
    const course = await courses.createCourse(input({ code: 'CS110', weeklyGoalHours: 4.5 }))
    const goal = async () => (await progress.getStudyProgressByCourse(course.id))?.weeklyGoalHours
    expect(await goal()).toBe(4.5)
    await courses.updateCourse(course.id, input({ code: 'CS110', weeklyGoalHours: 6 }))
    expect(await goal()).toBe(6)
    await courses.updateCourse(course.id, input({ code: 'CS110', title: 'No target in the input' }))
    expect(await goal()).toBe(6)
    expect(psql(`select user_id from public.study_progress where course_id = '${course.id}'`)).toBe(owner!.id)

    // A target the database refuses leaves the whole course as it was
    for (const weeklyGoalHours of [0, 20.5, 4.25]) {
      const refused = await supabase().rpc('save_course', {
        ...courseToSaveArgs(input({ code: 'CS110', title: 'Half saved', meetings: [], weeklyGoalHours })), p_id: course.id,
      })
      expect(refused.error?.code).toBe('22023')
    }
    expect(await courses.getCourseById(course.id)).toMatchObject({ title: 'No target in the input', meetings: input().meetings })
    expect(await goal()).toBe(6)

    await courses.deleteCourse(course.id)
    expect(await goal()).toBeUndefined()
  })

  it('a course saved without a target has none', async () => {
    const course = await courses.createCourse(input({ code: 'CS120' }))
    expect(await progress.getStudyProgressByCourse(course.id)).toBeUndefined()
    await courses.deleteCourse(course.id)
  })

  it('refuses invalid input before it reaches the database', async () => {
    await expect(courses.createCourse(input({ credits: 13 }))).rejects.toThrow('Credits are a whole number from 0 to 12')
  })

  it('deleting a course takes its items with it, after counting them', async () => {
    const course = await courses.createCourse(input({ code: 'CS200' }))
    const { error } = await supabase()
      .from('assignments')
      .insert([
        { course_id: course.id, title: 'Lab 1', type: 'lab', due_date: '2026-12-20T10:00:00Z' },
        { course_id: course.id, title: 'Lab 2', type: 'lab', due_date: '2026-12-27T10:00:00Z' },
      ])
    if (error) throw error
    expect(await courses.getCourseDeletionImpact(course.id)).toMatchObject({ assignments: 2, exams: 0, conversations: 0 })
    await courses.deleteCourse(course.id)
    expect(psql(`select count(*) from public.assignments where course_id = '${course.id}'`)).toBe('0')
  })

  it("another student can't see, change or delete it; the anonymous key can't call save_course", async () => {
    const course = await courses.createCourse(input({ code: 'CS300', weeklyGoalHours: 5 }))
    await signInAs(other!.email, other!.password)
    try {
      expect(await courses.getCourseById(course.id)).toBeUndefined()
      const changed = await supabase().rpc('save_course', { ...courseToSaveArgs(input({ title: 'Mine now', weeklyGoalHours: 10 })), p_id: course.id })
      expect(changed.error?.code).toBe('P0002') // row-level security: no such course for them
      const deleted = await supabase().from('courses').delete().eq('id', course.id).select('id')
      expect(deleted.data).toEqual([])
      expect(await progress.getStudyProgressByCourse(course.id)).toBeUndefined()
      const taken = await supabase().from('study_progress').update({ weekly_goal_hours: 10 }).eq('course_id', course.id).select('course_id')
      expect(taken.data).toEqual([])
      const anon = await anonClient().rpc('save_course', courseToSaveArgs(input()))
      expect(anon.error).not.toBeNull()
    } finally {
      await signInAs(owner!.email, owner!.password)
    }
    expect(await courses.getCourseById(course.id)).toEqual(course)
    expect((await progress.getStudyProgressByCourse(course.id))?.weeklyGoalHours).toBe(5)
    // A course saved with save_course belongs to its caller
    expect(psql(`select user_id from public.courses where id = '${course.id}'`)).toBe(owner!.id)
  })
})
