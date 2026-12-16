import { mockStudyTasks } from '@/data/mock/studyTasks'
import type { ID, Priority, StudyTask } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { courseIdSlug, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'
import { supabaseStudyTaskService } from './supabase/studyTaskService'

/** What the student fills in when adding a custom study task. */
export interface NewStudyTaskInput {
  courseId: ID
  title: string
  estimatedMinutes?: number
  priority?: Priority
}

/** The fields an edit can change. `undefined` estimate/priority = not set. */
export type StudyTaskChanges = NewStudyTaskInput

/** The custom study task functions; each data source implements all of them (D-053, part 5: D-061). */
export interface StudyTaskService {
  /** Custom study tasks, oldest first. */
  getStudyTasks(): Promise<StudyTask[]>
  createStudyTask(input: NewStudyTaskInput): Promise<StudyTask>
  /** Changes a custom study task (D-030). Leaving the estimate or priority out clears it. */
  updateStudyTask(taskId: ID, changes: StudyTaskChanges): Promise<StudyTask>
  /** Removes a custom study task. Its study sessions stay in the planner without the link (D-030). */
  deleteStudyTask(taskId: ID): Promise<void>
}

/** Mock: changes the in-memory data, so writes last until the page is reloaded. */
const mockStudyTaskService: StudyTaskService = {
  getStudyTasks() {
    return mockResponse(mockStudyTasks)
  },

  createStudyTask(input) {
    const task: StudyTask = {
      id: nextMockId(
        `task-${courseIdSlug(input.courseId)}`,
        mockStudyTasks.map((item) => item.id),
      ),
      ...input,
      createdAt: new Date().toISOString(),
    }
    mockStudyTasks.push(task)
    return mockResponse(task)
  },

  updateStudyTask(taskId, changes) {
    const task = mockStudyTasks.find((item) => item.id === taskId)
    if (!task) return Promise.reject(new Error(`Study task ${taskId} not found`))
    task.courseId = changes.courseId
    task.title = changes.title
    if (changes.estimatedMinutes) task.estimatedMinutes = changes.estimatedMinutes
    else delete task.estimatedMinutes
    if (changes.priority) task.priority = changes.priority
    else delete task.priority
    return mockResponse(task)
  },

  deleteStudyTask(taskId) {
    const index = mockStudyTasks.findIndex((item) => item.id === taskId)
    if (index === -1) return Promise.reject(new Error(`Study task ${taskId} not found`))
    mockStudyTasks.splice(index, 1)
    unlinkSessionsFrom({ type: 'task', id: taskId })
    return mockResponse(undefined)
  },
}

export const { getStudyTasks, createStudyTask, updateStudyTask, deleteStudyTask }: StudyTaskService = announceWrites(
  IS_SUPABASE ? supabaseStudyTaskService : mockStudyTaskService,
  ['createStudyTask', 'updateStudyTask', 'deleteStudyTask'],
)
