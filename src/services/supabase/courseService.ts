/**
 * Courses and their class times in Supabase (part 3, D-059). Saving goes through the database
 * function `save_course` (one step for the course and its class times); row-level security and the
 * D-030 guard apply to it as to every request. Deleting cascades in the database (D-055).
 */
import {
  changesMoodleDetails,
  cleanCourseInput,
  courseInputProblem,
  isMoodleCourse,
  MOODLE_COURSE_LOCKED,
  MOODLE_COURSE_UNDELETABLE,
  type CourseDeletionImpact,
} from '@/lib/courses'
import type { CourseService } from '@/services/courseService'
import type { Course, ID } from '@/types'
import { rowsOrThrow, supabase } from './client'
import { courseToSaveArgs, toCourse } from './rows'

const COURSE_WITH_MEETINGS = '*, class_meetings(*)'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function getCourseById(courseId: ID): Promise<Course | undefined> {
  if (!UUID.test(courseId)) return undefined // e.g. an old mock link: no such course
  const { data, error } = await supabase().from('courses').select(COURSE_WITH_MEETINGS).eq('id', courseId).maybeSingle()
  if (error) throw error
  return data ? toCourse(data, data.class_meetings) : undefined
}

async function requireCourse(courseId: ID): Promise<Course> {
  const course = await getCourseById(courseId)
  if (!course) throw new Error(`Course ${courseId} not found`)
  return course
}

/** Rows that belong to a course, counted without loading them. */
async function countWhere(table: 'assignments' | 'projects' | 'exams' | 'materials' | 'study_tasks' | 'study_sessions' | 'academic_events' | 'notifications', courseId: ID) {
  const { count, error } = await supabase().from(table).select('*', { count: 'exact', head: true }).eq('course_id', courseId)
  if (error) throw error
  return count ?? 0
}

async function conversationsWithContext(courseId: ID): Promise<number> {
  const client = supabase()
  const [conversations, messages] = await Promise.all([
    client.from('conversations').select('id').eq('context_course_id', courseId),
    client.from('messages').select('conversation_id').eq('context_course_id', courseId),
  ])
  const ids = new Set([
    ...rowsOrThrow(conversations).map((row) => row.id),
    ...rowsOrThrow(messages).map((row) => row.conversation_id),
  ])
  return ids.size
}

export const supabaseCourseService: CourseService = {
  async getCourses() {
    const rows = rowsOrThrow(
      await supabase().from('courses').select(COURSE_WITH_MEETINGS).order('created_at').order('id'),
    )
    return rows.map((row) => toCourse(row, row.class_meetings))
  },

  getCourseById,

  async createCourse(input) {
    const problem = courseInputProblem(input)
    if (problem) throw problem
    const id = rowsOrThrow(await supabase().rpc('save_course', courseToSaveArgs(cleanCourseInput(input))))
    return requireCourse(id)
  },

  async updateCourse(courseId, input) {
    const problem = courseInputProblem(input)
    if (problem) throw problem
    const course = await requireCourse(courseId)
    if (isMoodleCourse(course) && changesMoodleDetails(course, input)) throw new Error(MOODLE_COURSE_LOCKED)
    rowsOrThrow(await supabase().rpc('save_course', { ...courseToSaveArgs(cleanCourseInput(input)), p_id: courseId }))
    return requireCourse(courseId)
  },

  async deleteCourse(courseId) {
    const course = await requireCourse(courseId)
    if (isMoodleCourse(course)) throw new Error(MOODLE_COURSE_UNDELETABLE)
    const deleted = rowsOrThrow(await supabase().from('courses').delete().eq('id', courseId).select('id'))
    if (deleted.length !== 1) throw new Error(`Course ${courseId} could not be deleted`)
  },

  async getCourseDeletionImpact(courseId): Promise<CourseDeletionImpact> {
    await requireCourse(courseId)
    const [assignments, projects, exams, materials, studyTasks, studySessions, calendarDates, notifications, conversations] =
      await Promise.all([
        countWhere('assignments', courseId),
        countWhere('projects', courseId),
        countWhere('exams', courseId),
        countWhere('materials', courseId),
        countWhere('study_tasks', courseId),
        countWhere('study_sessions', courseId),
        countWhere('academic_events', courseId),
        countWhere('notifications', courseId),
        conversationsWithContext(courseId),
      ])
    return { assignments, projects, exams, materials, studyTasks, studySessions, calendarDates, notifications, conversations }
  },
}
