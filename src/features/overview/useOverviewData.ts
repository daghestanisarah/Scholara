import { useCallback, useEffect, useState } from 'react'
import { getAssignments } from '@/services/assignmentService'
import { getCourses } from '@/services/courseService'
import { getExams } from '@/services/examService'
import { getNotifications } from '@/services/notificationService'
import { getProjects } from '@/services/projectService'
import { getCurrentStudent } from '@/services/studentService'
import { getStudyProgress } from '@/services/studyProgressService'
import { getStudySessions, updateStudySessionStatus } from '@/services/studySessionService'
import type {
  AppNotification,
  Assignment,
  Course,
  Exam,
  ID,
  Project,
  Student,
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
  notifications: AppNotification[]
}

/**
 * Loads everything the Overview needs through the service layer (in parallel)
 * and exposes the one write action on this page: changing a session's status.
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
      getNotifications(),
    ])
      .then(([student, courses, sessions, assignments, projects, exams, progress, notifications]) => {
        if (active) {
          setData({ student, courses, sessions, assignments, projects, exams, progress, notifications })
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

  return { data, error, setSessionStatus }
}
