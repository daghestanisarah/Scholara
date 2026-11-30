import { useCallback, useEffect, useState } from 'react'
import {
  createAssignment,
  getAssignments,
  updateAssignmentStatus,
  type NewAssignmentInput,
} from '@/services/assignmentService'
import { getCourses } from '@/services/courseService'
import { getExams } from '@/services/examService'
import { createProject, getProjects, updateProjectStatus, type NewProjectInput } from '@/services/projectService'
import { getStudySessions } from '@/services/studySessionService'
import type { Assignment, Course, Exam, ID, Project, StudentTaskStatus, StudySession } from '@/types'

export interface AssignmentsData {
  courses: Course[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  sessions: StudySession[]
}

/** A new item from the Add form: an assignment (incl. quiz) or a project. */
export type NewAssessmentInput =
  | ({ kind: 'assignment' } & NewAssignmentInput)
  | ({ kind: 'project' } & NewProjectInput)

/** An assignment or project whose status the student can change (exams have no status). */
export interface TaskRef {
  type: 'assignment' | 'project'
  id: ID
}

/**
 * Loads everything the Assignments page needs through the service layer (in parallel)
 * and exposes its two write actions: adding an item and changing an item's status.
 */
export function useAssignmentsData() {
  const [data, setData] = useState<AssignmentsData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([getCourses(), getAssignments(), getProjects(), getExams(), getStudySessions()])
      .then(([courses, assignments, projects, exams, sessions]) => {
        if (active) setData({ courses, assignments, projects, exams, sessions })
      })
      .catch(() => {
        if (active) setError('Your assignments could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  /** Saves the new item, then adds the saved record (with its new ID) to the page. Throws if saving fails. */
  const addItem = useCallback(async (input: NewAssessmentInput): Promise<TaskRef> => {
    if (input.kind === 'assignment') {
      const { kind: _kind, ...fields } = input
      const saved = await createAssignment(fields)
      setData((current) => current && { ...current, assignments: [...current.assignments, saved] })
      return { type: 'assignment', id: saved.id }
    }
    const { kind: _kind, ...fields } = input
    const saved = await createProject(fields)
    setData((current) => current && { ...current, projects: [...current.projects, saved] })
    return { type: 'project', id: saved.id }
  }, [])

  /** Changes an assignment's or project's status (optimistic, reverts if saving fails). */
  const setTaskStatus = useCallback(async (ref: TaskRef, status: StudentTaskStatus) => {
    if (ref.type === 'assignment') {
      const replace = (update: (item: Assignment) => Assignment) =>
        setData((current) => current && { ...current, assignments: replaceById(current.assignments, ref.id, update) })
      await saveStatusOptimistically(ref.id, status, replace, updateAssignmentStatus)
    } else {
      const replace = (update: (item: Project) => Project) =>
        setData((current) => current && { ...current, projects: replaceById(current.projects, ref.id, update) })
      await saveStatusOptimistically(ref.id, status, replace, updateProjectStatus)
    }
  }, [])

  return { data, error, addItem, setTaskStatus }
}

function replaceById<T extends { id: ID }>(items: T[], id: ID, update: (item: T) => T): T[] {
  return items.map((item) => (item.id === id ? update(item) : item))
}

/**
 * Shows the new status at once, then saves it. On success the saved record replaces
 * the local one (it may have extra fields, e.g. `submittedAt`); on failure the old record comes back.
 */
async function saveStatusOptimistically<T extends Assignment | Project>(
  id: ID,
  status: StudentTaskStatus,
  replace: (update: (item: T) => T) => void,
  save: (id: ID, status: StudentTaskStatus) => Promise<T>,
): Promise<void> {
  let previous: T | undefined
  replace((item) => {
    previous ??= item
    return { ...item, status }
  })
  try {
    const saved = await save(id, status)
    replace(() => saved)
  } catch {
    const original = previous
    if (original) replace(() => original)
  }
}
