/** The mock course service (D-059): add, edit, the Moodle rules and the delete cascade (D-055). */
import { describe, expect, it } from 'vitest'
import { mockAssignments } from '@/data/mock/assignments'
import { mockConversations } from '@/data/mock/conversations'
import { mockCourses } from '@/data/mock/courses'
import { mockExams } from '@/data/mock/exams'
import { mockNotifications } from '@/data/mock/notifications'
import { mockStudySessions } from '@/data/mock/studySessions'
import { MOODLE_COURSE_LOCKED, MOODLE_COURSE_UNDELETABLE, type CourseInput } from '@/lib/courses'
import {
  createCourse,
  deleteCourse,
  getCourseById,
  getCourseDeletionImpact,
  getCourses,
  updateCourse,
} from '@/services/courseService'
import { getStudyProgressByCourse } from '@/services/studyProgressService'
import { assignment, at, exam, session } from '../factories'

const input = (changes: Partial<CourseInput> = {}): CourseInput => ({
  code: 'CS101',
  title: 'Intro to Programming',
  instructor: '',
  credits: 3,
  color: 'sky',
  description: '',
  meetings: [{ day: 'sunday', startTime: '08:00', endTime: '09:30', type: 'lecture', location: 'B12' }],
  ...changes,
})

describe('mock course service', () => {
  it('adds a course with a new id and trimmed text', async () => {
    const before = mockCourses.length
    const course = await createCourse(input({ code: ' CS101 ' }))
    expect(course).toMatchObject({ id: 'course-own-1', code: 'CS101' })
    expect(course.moodleCourseId).toBeUndefined()
    expect(await getCourses()).toHaveLength(before + 1)
    expect(await getCourseById(course.id)).toEqual(course)
  })

  it('keeps the weekly target in the progress record, not on the course (D-064)', async () => {
    const course = await createCourse(input({ code: 'CS110', weeklyGoalHours: 4.5 }))
    expect(course).not.toHaveProperty('weeklyGoalHours')
    expect((await getStudyProgressByCourse(course.id))?.weeklyGoalHours).toBe(4.5)
    await updateCourse(course.id, input({ code: 'CS110', weeklyGoalHours: 7 }))
    await updateCourse(course.id, input({ code: 'CS110', title: 'Without a target in the input' }))
    expect((await getStudyProgressByCourse(course.id))?.weeklyGoalHours).toBe(7)
    await deleteCourse(course.id)
    expect(await getStudyProgressByCourse(course.id)).toBeUndefined()
  })

  it('a Moodle course takes a new target and keeps its progress', async () => {
    const [moodle] = await getCourses()
    const { id, moodleCourseId: _moodle, ...details } = moodle!
    const before = (await getStudyProgressByCourse(id))!
    await updateCourse(id, { ...details, weeklyGoalHours: 8 })
    expect(await getStudyProgressByCourse(id)).toEqual({ ...before, weeklyGoalHours: 8 })
    await updateCourse(id, { ...details, weeklyGoalHours: before.weeklyGoalHours })
  })

  it('refuses an invalid course', async () => {
    await expect(createCourse(input({ title: '' }))).rejects.toThrow()
  })

  it('edits every detail of a course the student added', async () => {
    const course = await createCourse(input({ code: 'CS102' }))
    const updated = await updateCourse(course.id, input({ code: 'CS102', title: 'Renamed', credits: 4, meetings: [] }))
    expect(updated).toMatchObject({ id: course.id, title: 'Renamed', credits: 4, meetings: [] })
  })

  it('lets a Moodle course change only its colour and class times (and its target)', async () => {
    const [moodle] = await getCourses()
    if (!moodle) throw new Error('no mock courses')
    const { id, moodleCourseId: _moodle, ...details } = moodle
    const recoloured = await updateCourse(id, { ...details, color: 'rose', meetings: [] })
    expect(recoloured).toMatchObject({ color: 'rose', meetings: [], moodleCourseId: moodle.moodleCourseId })
    await expect(updateCourse(id, { ...details, title: 'Renamed' })).rejects.toThrow(MOODLE_COURSE_LOCKED)
    await expect(deleteCourse(id)).rejects.toThrow(MOODLE_COURSE_UNDELETABLE)
  })

  it('deletes a course with everything that belongs to it, and says so first', async () => {
    const course = await createCourse(input({ code: 'CS103' }))
    const other = mockCourses[0]!.id
    mockAssignments.push(assignment({ id: 'own-a1', courseId: course.id, dueDate: at(2026, 12, 20) }))
    mockExams.push(exam({ id: 'own-e1', courseId: course.id, date: at(2026, 12, 22) }))
    mockStudySessions.push(
      session({ id: 'own-s1', courseId: course.id, start: at(2026, 12, 10, 9), end: at(2026, 12, 10, 10) }),
      // Another course's session that links to the deleted assignment keeps going, without the link
      session({ id: 'own-s2', courseId: other, start: at(2026, 12, 11, 9), end: at(2026, 12, 11, 10), relatedTo: { type: 'assignment', id: 'own-a1' } }),
    )
    const conversation = mockConversations[0]!
    conversation.context = { courseId: course.id }

    expect(await getCourseDeletionImpact(course.id)).toEqual({
      assignments: 1, projects: 0, exams: 1, materials: 0, studyTasks: 0, studySessions: 1, calendarDates: 0, notifications: 0, conversations: 1,
    })
    await deleteCourse(course.id)

    expect(await getCourseById(course.id)).toBeUndefined()
    expect(mockAssignments.some((item) => item.courseId === course.id)).toBe(false)
    expect(mockExams.some((item) => item.courseId === course.id)).toBe(false)
    expect(mockStudySessions.find((item) => item.id === 'own-s1')).toBeUndefined()
    expect(mockStudySessions.find((item) => item.id === 'own-s2')?.relatedTo).toBeUndefined()
    expect(mockNotifications.some((item) => item.courseId === course.id)).toBe(false)
    expect(mockConversations).toContain(conversation)
    expect(conversation.context).toBeUndefined()
  })
})
