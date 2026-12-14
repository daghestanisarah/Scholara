import { useCallback, useEffect, useState } from 'react'
import { setCurrentStudent } from '@/hooks/useCurrentStudent'
import { getAcademicCalendar } from '@/services/academicCalendarService'
import { getAssignments, updateAssignmentStatus } from '@/services/assignmentService'
import { getCourseMaterials } from '@/services/courseMaterialService'
import { getCourses } from '@/services/courseService'
import { getExams } from '@/services/examService'
import { getProjects, updateProjectStatus } from '@/services/projectService'
import { getCurrentStudent, updateSemesterSetup } from '@/services/studentService'
import { getStudyProgress } from '@/services/studyProgressService'
import { getStudySessions, updateStudySessionStatus } from '@/services/studySessionService'
import type {
  AcademicCalendar,
  Assignment,
  Course,
  CourseMaterial,
  Exam,
  ID,
  Project,
  SemesterSetup,
  Student,
  StudentTaskStatus,
  StudyProgress,
  StudySession,
  StudySessionStatus,
} from '@/types'

export interface OverviewData {
  student: Student
  courses: Course[]
  sessions: StudySession[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  progress: StudyProgress[]
  /** The semester calendar (D-037), null until the student imports one. */
  calendar: AcademicCalendar | null
  /** For the setup checklist's "materials estimated" step (D-046). */
  materials: CourseMaterial[]
}

/**
 * Loads everything the Overview needs through the service layer (in parallel) and exposes the
 * page's write actions: a session's status (Today's plan) and an assignment's or project's status
 * (the focus card's "Mark as submitted" and its Undo).
 */
export function useOverviewData() {
  const [data, setData] = useState<OverviewData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([
      getCurrentStudent(),
      getCourses(),
      getStudySessions(),
      getAssignments(),
      getProjects(),
      getExams(),
      getStudyProgress(),
      getAcademicCalendar(),
      getCourseMaterials(),
    ])
      .then(([student, courses, sessions, assignments, projects, exams, progress, calendar, materials]) => {
        if (active) {
          setData({ student, courses, sessions, assignments, projects, exams, progress, calendar, materials })
        }
      })
      .catch(() => {
        if (active) setError('Your overview could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  /** Optimistically updates the UI, then saves; reverts if saving fails. */
  const setSessionStatus = useCallback(async (sessionId: ID, status: StudySessionStatus) => {
    let previous: StudySessionStatus | undefined
    const apply = (next: StudySessionStatus) =>
      setData((current) =>
        current && {
          ...current,
          sessions: current.sessions.map((session) => {
            if (session.id !== sessionId) return session
            previous ??= session.status
            return { ...session, status: next }
          }),
        },
      )

    apply(status)
    try {
      await updateStudySessionStatus(sessionId, status)
    } catch {
      if (previous) apply(previous)
    }
  }, [])

  /**
   * Optimistically changes an assignment's or project's status, then saves. Resolves to false (and
   * reverts) if saving fails, so the caller can show an error instead of a success toast.
   */
  const setTaskStatus = useCallback(
    async (kind: 'assignment' | 'project', id: ID, status: StudentTaskStatus): Promise<boolean> => {
      let previous: StudentTaskStatus | undefined
      const key = kind === 'assignment' ? 'assignments' : 'projects'
      const apply = (next: StudentTaskStatus) =>
        setData((current) => {
          if (!current) return current
          const tasks = current[key] as (Assignment | Project)[]
          return {
            ...current,
            [key]: tasks.map((task) => {
              if (task.id !== id) return task
              if (task.status !== 'graded') previous ??= task.status
              return { ...task, status: next }
            }),
          }
        })

      apply(status)
      try {
        await (kind === 'assignment' ? updateAssignmentStatus(id, status) : updateProjectStatus(id, status))
        return true
      } catch {
        if (previous) apply(previous)
        return false
      }
    },
    [],
  )

  /** Saves a step of the setup checklist ("Looks good", "Hide"). Throws if saving fails. */
  const updateSetup = useCallback(async (changes: SemesterSetup): Promise<void> => {
    const saved = await updateSemesterSetup(changes)
    setData((current) => current && { ...current, student: saved })
    setCurrentStudent(saved)
  }, [])

  return { data, error, setSessionStatus, setTaskStatus, updateSetup }
}
