import { mockStudyTasks } from '@/data/mock/studyTasks'
import type { ID, Priority, StudyTask } from '@/types'
import { courseIdSlug, mockResponse, nextMockId } from './mockApi'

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

/**
 * Removes a custom study task. Mock: changes the in-memory data. Later: a DELETE request.
 * The UI only offers this for tasks that no session is linked to.
 */
export function deleteStudyTask(taskId: ID): Promise<void> {
  const index = mockStudyTasks.findIndex((item) => item.id === taskId)
  if (index === -1) return Promise.reject(new Error(`Study task ${taskId} not found`))
  mockStudyTasks.splice(index, 1)
  return mockResponse(undefined)
}
