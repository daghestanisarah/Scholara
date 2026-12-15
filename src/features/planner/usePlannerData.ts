import { useCallback, useEffect, useState } from 'react'
import { getAcademicCalendar } from '@/services/academicCalendarService'
import { getAssignments } from '@/services/assignmentService'
import { getCourseMaterials, setMaterialStudyPlan } from '@/services/courseMaterialService'
import { getCourses } from '@/services/courseService'
import { getExams } from '@/services/examService'
import { getProjects } from '@/services/projectService'
import {
  applyStudySessionBatch,
  createStudySession,
  deleteStudySession,
  getStudySessions,
  updateStudySession,
  type NewStudySessionInput,
  type StudySessionBatch,
  type StudySessionBatchResult,
  type StudySessionChanges,
} from '@/services/studySessionService'
import {
  createStudyTask,
  deleteStudyTask,
  getStudyTasks,
  updateStudyTask,
  type NewStudyTaskInput,
  type StudyTaskChanges,
} from '@/services/studyTaskService'
import type { AcademicEvent, Assignment, Course, CourseMaterial, Exam, ID, Project, StudySession, StudyTask } from '@/types'

export interface PlannerData {
  courses: Course[]
  sessions: StudySession[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  materials: CourseMaterial[]
  tasks: StudyTask[]
  /** The semester calendar's dates (empty until the student imports one, D-037). */
  events: AcademicEvent[]
}

/**
 * Loads everything the Study Planner needs through the service layer (in parallel)
 * and exposes its write actions. Session changes are shown at once and saved through
 * the services (the in-memory mock for now), so every page sees them; if saving fails
 * the previous version comes back and the error is re-thrown for the page to report.
 */
export function usePlannerData() {
  const [data, setData] = useState<PlannerData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([
      getCourses(),
      getStudySessions(),
      getAssignments(),
      getProjects(),
      getExams(),
      getCourseMaterials(),
      getStudyTasks(),
      getAcademicCalendar(),
    ])
      .then(([courses, sessions, assignments, projects, exams, materials, tasks, calendar]) => {
        if (active) setData({ courses, sessions, assignments, projects, exams, materials, tasks, events: calendar?.events ?? [] })
      })
      .catch(() => {
        if (active) setError('Your study plan could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  const setSessions = useCallback((update: (sessions: StudySession[]) => StudySession[]) => {
    setData((current) => current && { ...current, sessions: update(current.sessions) })
  }, [])

  /** Saves a new session, then adds the saved record (with its new ID). */
  const createSession = useCallback(
    async (input: NewStudySessionInput): Promise<StudySession> => {
      const saved = await createStudySession(input)
      setSessions((sessions) => [...sessions, saved])
      return saved
    },
    [setSessions],
  )

  /** Optimistic update: the calendar changes immediately (no jump back while saving). */
  const updateSession = useCallback(
    async (id: ID, changes: StudySessionChanges): Promise<void> => {
      let previous: StudySession | undefined
      setSessions((sessions) =>
        sessions.map((session) => {
          if (session.id !== id) return session
          previous ??= session
          return applyChanges(session, changes)
        }),
      )
      try {
        const saved = await updateStudySession(id, changes)
        setSessions((sessions) => sessions.map((session) => (session.id === id ? saved : session)))
      } catch (cause) {
        const original = previous
        if (original) setSessions((sessions) => sessions.map((session) => (session.id === id ? original : session)))
        throw cause
      }
    },
    [setSessions],
  )

  const deleteSession = useCallback(
    async (id: ID): Promise<void> => {
      await deleteStudySession(id)
      setSessions((sessions) => sessions.filter((session) => session.id !== id))
    },
    [setSessions],
  )

  /**
   * Saves several changes at once (a repeating session's edit or delete, any delete with Undo, and
   * every Undo of those, D-048). The result's `undo` batch brings everything back.
   */
  const applyBatch = useCallback(
    async (batch: StudySessionBatch): Promise<StudySessionBatchResult> => {
      const result = await applyStudySessionBatch(batch)
      const gone = new Set([...result.removed.map((session) => session.id), ...result.put.map((session) => session.id)])
      setSessions((sessions) =>
        [...sessions.filter((session) => !gone.has(session.id)), ...result.put, ...result.added].sort((a, b) => a.start.localeCompare(b.start)),
      )
      return result
    },
    [setSessions],
  )

  const addTask = useCallback(async (input: NewStudyTaskInput): Promise<StudyTask> => {
    const saved = await createStudyTask(input)
    setData((current) => current && { ...current, tasks: [...current.tasks, saved] })
    return saved
  }, [])

  const editTask = useCallback(async (id: ID, changes: StudyTaskChanges): Promise<StudyTask> => {
    const saved = await updateStudyTask(id, changes)
    setData((current) => current && { ...current, tasks: current.tasks.map((task) => (task.id === id ? saved : task)) })
    return saved
  }, [])

  /** Deletes a custom task; its sessions stay on the calendar without the link (same as the service, D-030). */
  const deleteTask = useCallback(async (id: ID): Promise<void> => {
    await deleteStudyTask(id)
    setData(
      (current) =>
        current && {
          ...current,
          tasks: current.tasks.filter((task) => task.id !== id),
          sessions: current.sessions.map((session) => {
            if (session.relatedTo?.type !== 'task' || session.relatedTo.id !== id) return session
            const { relatedTo: _unlinked, ...rest } = session
            return rest
          }),
        },
    )
  }, [])

  /** Takes a material off the "To Schedule" list (the material itself stays in Study Materials). */
  const removeMaterialFromPlan = useCallback(async (id: ID): Promise<void> => {
    const saved = await setMaterialStudyPlan(id, null)
    setData(
      (current) =>
        current && { ...current, materials: current.materials.map((material) => (material.id === id ? saved : material)) },
    )
  }, [])

  return { data, error, createSession, updateSession, deleteSession, applyBatch, addTask, editTask, deleteTask, removeMaterialFromPlan }
}

/** Same rule as the service: a key present with `undefined` removes an optional field. */
function applyChanges(session: StudySession, changes: StudySessionChanges): StudySession {
  const next: StudySession = { ...session }
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || (key === 'detached' && !value)) {
      if (key === 'relatedTo' || key === 'notes' || key === 'detached') delete next[key]
    } else {
      Object.assign(next, { [key]: value })
    }
  }
  return next
}
