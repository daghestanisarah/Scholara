import { useEffect, useState } from 'react'
import { withWeeklyGoal } from '@/lib/courses'
import { getAssignments } from '@/services/assignmentService'
import { getCourses } from '@/services/courseService'
import { getExams } from '@/services/examService'
import { getProjects } from '@/services/projectService'
import { getStudyProgress } from '@/services/studyProgressService'
import { getStudySessions } from '@/services/studySessionService'
import type { Assignment, Course, Exam, Project, StudyProgress, StudySession } from '@/types'

export interface CoursesData {
  courses: Course[]
  sessions: StudySession[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  progress: StudyProgress[]
}

/** Loads everything the My Courses page needs through the service layer (in parallel). */
export function useCoursesData() {
  const [data, setData] = useState<CoursesData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true // ignore results if the page was left before they arrived
    Promise.all([getCourses(), getStudySessions(), getAssignments(), getProjects(), getExams(), getStudyProgress()])
      .then(([courses, sessions, assignments, projects, exams, progress]) => {
        if (active) setData({ courses, sessions, assignments, projects, exams, progress })
      })
      .catch(() => {
        if (active) setError('Your courses could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  /** Shows a course the student just added, with its weekly target (the rest of the data doesn't change). */
  const addCourse = (course: Course, weeklyGoalHours?: number) =>
    setData(
      (current) =>
        current && {
          ...current,
          courses: [...current.courses, course],
          progress: weeklyGoalHours === undefined ? current.progress : [...current.progress, withWeeklyGoal(undefined, course.id, weeklyGoalHours)],
        },
    )

  return { data, error, addCourse }
}
