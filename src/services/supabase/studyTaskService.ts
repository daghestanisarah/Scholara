/**
 * Custom study tasks in Supabase (part 5, D-061). A deleted task's sessions are unlinked by the
 * database (`on delete set null`, D-056).
 */
import type { StudyTaskService } from '@/services/studyTaskService'
import type { ID } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import { studyTaskInputToRow, toStudyTask } from './rows'

const notFound = (taskId: ID) => new Error(`Study task ${taskId} not found`)

export const supabaseStudyTaskService: StudyTaskService = {
  async getStudyTasks() {
    return rowsOrThrow(await supabase().from('study_tasks').select('*').order('created_at').order('id')).map(toStudyTask)
  },

  async createStudyTask(input) {
    return toStudyTask(rowsOrThrow(await supabase().from('study_tasks').insert(studyTaskInputToRow(input)).select('*').single()))
  },

  async updateStudyTask(taskId, changes) {
    if (!isUuid(taskId)) throw notFound(taskId)
    const { data, error } = await supabase()
      .from('study_tasks')
      .update(studyTaskInputToRow(changes))
      .eq('id', taskId)
      .select('*')
      .maybeSingle()
    if (error) throw error
    if (!data) throw notFound(taskId)
    return toStudyTask(data)
  },

  async deleteStudyTask(taskId) {
    if (!isUuid(taskId)) throw notFound(taskId)
    const { data, error } = await supabase().from('study_tasks').delete().eq('id', taskId).select('id').maybeSingle()
    if (error) throw error
    if (!data) throw notFound(taskId)
  },
}
