import { useCallback, useEffect, useState } from 'react'
import {
  createAssignment,
  deleteAssignment,
  getAssignments,
  updateAssignment,
  updateAssignmentStatus,
  type NewAssignmentInput,
} from '@/services/assignmentService'
import { getCourses } from '@/services/courseService'
import { getAcademicCalendar } from '@/services/academicCalendarService'
import { createExam, deleteExam, getExams, setExamCoverage, updateExam, type NewExamInput } from '@/services/examService'
import {
  createProject,
  deleteProject,
  getProjects,
  updateProject,
  updateProjectStatus,
  type NewProjectInput,
} from '@/services/projectService'
import { getStudySessions } from '@/services/studySessionService'
import type { AcademicEvent, Assignment, Course, Exam, ExamCoverage, GradeInput, ID, Project, StudentTaskStatus, StudySession } from '@/types'

export interface AssignmentsData {
  courses: Course[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  sessions: StudySession[]
  /** The semester calendar's dates (for teaching-week numbers; empty until one is imported). */
  events: AcademicEvent[]
}

/** What the form sends for a new item: an assignment (incl. online quiz), a project or an exam. */
export type NewAssessmentInput =
  | ({ kind: 'assignment' } & NewAssignmentInput)
  | ({ kind: 'project' } & NewProjectInput)
  | ({ kind: 'exam' } & NewExamInput)

/** What the form sends for an edit: the same, and the grade (null = no grade, D-066). */
export type AssessmentChanges = NewAssessmentInput & { grade?: GradeInput | null }

/** Any assignment, project or exam. */
export interface AssessmentRef {
  type: 'assignment' | 'project' | 'exam'
  id: ID
}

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
    Promise.all([getCourses(), getAssignments(), getProjects(), getExams(), getStudySessions(), getAcademicCalendar()])
      .then(([courses, assignments, projects, exams, sessions, calendar]) => {
        if (active) setData({ courses, assignments, projects, exams, sessions, events: calendar?.events ?? [] })
      })
      .catch(() => {
        if (active) setError('Your assignments could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  /** Saves the new item, then adds the saved record (with its new ID) to the page. Throws if saving fails. */
  const addItem = useCallback(async (input: NewAssessmentInput): Promise<AssessmentRef> => {
    if (input.kind === 'assignment') {
      const { kind: _kind, ...fields } = input
      const saved = await createAssignment(fields)
      setData((current) => current && { ...current, assignments: [...current.assignments, saved] })
      return { type: 'assignment', id: saved.id }
    }
    if (input.kind === 'exam') {
      const { kind: _kind, ...fields } = input
      const saved = await createExam(fields)
      setData((current) => current && { ...current, exams: [...current.exams, saved] })
      return { type: 'exam', id: saved.id }
    }
    const { kind: _kind, ...fields } = input
    const saved = await createProject(fields)
    setData((current) => current && { ...current, projects: [...current.projects, saved] })
    return { type: 'project', id: saved.id }
  }, [])

  /**
   * Saves an item's new details and grade (its kind can't change), then shows the saved record.
   * Throws if saving fails, so the form can say so.
   */
  const editItem = useCallback(async (ref: AssessmentRef, input: AssessmentChanges): Promise<void> => {
    if (input.kind !== ref.type) throw new Error('The kind of an item can’t change')
    if (input.kind === 'assignment') {
      const { kind: _kind, ...fields } = input
      const saved = await updateAssignment(ref.id, fields)
      setData((current) => current && { ...current, assignments: replaceById(current.assignments, ref.id, () => saved) })
    } else if (input.kind === 'project') {
      const { kind: _kind, ...fields } = input
      const saved = await updateProject(ref.id, fields)
      setData((current) => current && { ...current, projects: replaceById(current.projects, ref.id, () => saved) })
    } else {
      const { kind: _kind, ...fields } = input
      const saved = await updateExam(ref.id, fields)
      setData((current) => current && { ...current, exams: replaceById(current.exams, ref.id, () => saved) })
    }
  }, [])

  /** Deletes an item. Its study sessions stay, unlinked (same as the service, D-030). Throws on failure. */
  const deleteItem = useCallback(async (ref: AssessmentRef): Promise<void> => {
    if (ref.type === 'assignment') await deleteAssignment(ref.id)
    else if (ref.type === 'project') await deleteProject(ref.id)
    else await deleteExam(ref.id)
    const keep = <T extends { id: ID }>(items: T[]) => items.filter((item) => item.id !== ref.id)
    setData(
      (current) =>
        current && {
          ...current,
          assignments: ref.type === 'assignment' ? keep(current.assignments) : current.assignments,
          projects: ref.type === 'project' ? keep(current.projects) : current.projects,
          exams: ref.type === 'exam' ? keep(current.exams) : current.exams,
          sessions: current.sessions.map((session) => {
            if (session.relatedTo?.type !== ref.type || session.relatedTo.id !== ref.id) return session
            const { relatedTo: _unlinked, ...rest } = session
            return rest
          }),
        },
    )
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

  /** Sets the weeks an exam covers for "Plan for me" (null = the default rule, D-044). Throws if saving fails. */
  const setCoverage = useCallback(async (examId: ID, coverage: ExamCoverage | null): Promise<void> => {
    const saved = await setExamCoverage(examId, coverage)
    setData((current) => current && { ...current, exams: replaceById(current.exams, examId, () => ({ ...saved })) })
  }, [])

  return { data, error, addItem, editItem, deleteItem, setTaskStatus, setCoverage }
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
