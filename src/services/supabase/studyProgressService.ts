/**
 * Study progress in Supabase (part 4, D-060): one row per course (D-056), read only. A course without
 * a row has no weekly goal yet. Listed in the order of the courses, like the mock.
 */
import type { StudyProgressService } from '@/services/studyProgressService'
import { isUuid, rowsOrThrow, supabase } from './client'
import { toStudyProgress } from './rows'

export const supabaseStudyProgressService: StudyProgressService = {
  async getStudyProgress() {
    const client = supabase()
    const [progress, courses] = await Promise.all([
      client.from('study_progress').select('*'),
      client.from('courses').select('id').order('created_at').order('id'),
    ])
    const order = new Map(rowsOrThrow(courses).map((course, index) => [course.id, index]))
    return rowsOrThrow(progress)
      .map(toStudyProgress)
      .sort((a, b) => (order.get(a.courseId) ?? 0) - (order.get(b.courseId) ?? 0))
  },

  async getStudyProgressByCourse(courseId) {
    if (!isUuid(courseId)) return undefined
    const { data, error } = await supabase().from('study_progress').select('*').eq('course_id', courseId).maybeSingle()
    if (error) throw error
    return data ? toStudyProgress(data) : undefined
  },
}
