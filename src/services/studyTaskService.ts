import { mockStudyTasks } from '@/data/mock/studyTasks'
import type { ID, Priority, StudyTask } from '@/types'
import { courseIdSlug, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'

/** Custom study tasks, oldest first. */
export function getStudyTasks(): Promise<StudyTask[]> {
  return mockResponse(mockStudyTasks)
}

/** What the student fills in when adding a custom study task. */
export interface NewStudyTaskInput {
  courseId: ID
  title: string
  estimatedMinutes?: number
  priority?: Priority
}

/**
 * Adds a custom study task.
 * Mock: changes the in-memory data, so it lasts until the page is reloaded.
 * Later: a POST request to the backend.
 */
export function createStudyTask(input: NewStudyTaskInput): Promise<StudyTask> {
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
}

/** The fields an edit can change. `undefined` estimate/priority = not set. */
export type StudyTaskChanges = NewStudyTaskInput

/**
 * Changes a custom study task (D-030). Leaving the estimate or priority out clears it.
 * Mock: changes the in-memory data. Later: a PATCH request.
 */
export function updateStudyTask(taskId: ID, changes: StudyTaskChanges): Promise<StudyTask> {
  const task = mockStudyTasks.find((item) => item.id === taskId)
  if (!task) return Promise.reject(new Error(`Study task ${taskId} not found`))
  task.courseId = changes.courseId
  task.title = changes.title
  if (changes.estimatedMinutes) task.estimatedMinutes = changes.estimatedMinutes
  else delete task.estimatedMinutes
  if (changes.priority) task.priority = changes.priority
  else delete task.priority
  return mockResponse(task)
}

/**
 * Removes a custom study task. Its study sessions stay in the planner without the link (D-030).
 * Mock: changes the in-memory data. Later: a DELETE request.
 */
export function deleteStudyTask(taskId: ID): Promise<void> {
  const index = mockStudyTasks.findIndex((item) => item.id === taskId)
  if (index === -1) return Promise.reject(new Error(`Study task ${taskId} not found`))
  mockStudyTasks.splice(index, 1)
  unlinkSessionsFrom({ type: 'task', id: taskId })
  return mockResponse(undefined)
}
