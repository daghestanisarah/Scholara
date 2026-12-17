import { useEffect, useState } from 'react'
import { withWeeklyGoal } from '@/lib/courses'
import { getAssignmentsByCourse } from '@/services/assignmentService'
import { getCourseById } from '@/services/courseService'
import { getMaterialsByCourse } from '@/services/courseMaterialService'
import { getExamsByCourse } from '@/services/examService'
import { getProjectsByCourse } from '@/services/projectService'
import { getStudyProgressByCourse } from '@/services/studyProgressService'
import { getStudySessionsByCourse } from '@/services/studySessionService'
import type { Assignment, Course, CourseMaterial, Exam, ID, Project, StudyProgress, StudySession } from '@/types'

export interface CourseDetailData {
  course: Course
  /** Undefined if the course has no weekly study target yet. */
  progress: StudyProgress | undefined
  sessions: StudySession[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  materials: CourseMaterial[]
}

type State =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: CourseDetailData }

/**
 * Loads one course and everything that belongs to it, through the
 * course-specific service functions (in parallel). Reloads when `courseId` changes.
 */
export function useCourseDetailData(courseId: ID): { state: State; replaceCourse: (course: Course, weeklyGoalHours?: number) => void } {
  // The result remembers which course it belongs to. If the URL points to a
  // different course than the stored result, that course is still loading.
  const [result, setResult] = useState<{ courseId: ID; state: State } | null>(null)

  useEffect(() => {
    let active = true // ignore results if the student navigated away meanwhile
    Promise.all([
      getCourseById(courseId),
      getStudyProgressByCourse(courseId),
      getStudySessionsByCourse(courseId),
      getAssignmentsByCourse(courseId),
      getProjectsByCourse(courseId),
      getExamsByCourse(courseId),
      getMaterialsByCourse(courseId),
    ])
      .then(([course, progress, sessions, assignments, projects, exams, materials]) => {
        if (!active) return
        setResult({
          courseId,
          state: course
            ? { status: 'ready', data: { course, progress, sessions, assignments, projects, exams, materials } }
            : { status: 'not_found' },
        })
      })
      .catch(() => {
        if (active) {
          setResult({ courseId, state: { status: 'error', message: 'This course could not be loaded. Please try again.' } })
        }
      })
    return () => {
      active = false
    }
  }, [courseId])

  /** Shows the course and its weekly target as just saved (Edit course); the rest doesn't change. */
  const replaceCourse = (course: Course, weeklyGoalHours?: number) =>
    setResult((current) => {
      if (current?.state.status !== 'ready' || current.courseId !== course.id) return current
      const { data } = current.state
      const progress = weeklyGoalHours === undefined ? data.progress : withWeeklyGoal(data.progress, course.id, weeklyGoalHours)
      return { ...current, state: { status: 'ready', data: { ...data, course, progress } } }
    })

  return { state: result?.courseId === courseId ? result.state : { status: 'loading' }, replaceCourse }
}
