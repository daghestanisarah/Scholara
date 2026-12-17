import { mockAcademicCalendar } from '@/data/mock/academicCalendar'
import { mockAssignments } from '@/data/mock/assignments'
import { mockConversations } from '@/data/mock/conversations'
import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import { mockCourses } from '@/data/mock/courses'
import { mockExams } from '@/data/mock/exams'
import { mockNotifications } from '@/data/mock/notifications'
import { mockProjects } from '@/data/mock/projects'
import { mockStudyProgress } from '@/data/mock/studyProgress'
import { mockStudySessions } from '@/data/mock/studySessions'
import { mockStudyTasks } from '@/data/mock/studyTasks'
import { mockUploadedFiles } from '@/data/mock/uploadedFiles'
import {
  changesMoodleDetails,
  cleanCourseInput,
  courseInputProblem,
  isMoodleCourse,
  MOODLE_COURSE_LOCKED,
  MOODLE_COURSE_UNDELETABLE,
  withWeeklyGoal,
  type CourseDeletionImpact,
  type CourseInput,
} from '@/lib/courses'
import type { Course, ID, RelatedItem } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { mockResponse, nextMockId } from './mockApi'
import { supabaseCourseService } from './supabase/courseService'

export type { CourseDeletionImpact, CourseInput } from '@/lib/courses'

/** The course functions; each data source implements all of them (D-053). */
export interface CourseService {
  /** The student's courses, in the order they were added (Moodle's first, as synced). */
  getCourses(): Promise<Course[]>
  getCourseById(courseId: ID): Promise<Course | undefined>
  /** Adds a course the student takes (D-059). */
  createCourse(input: CourseInput): Promise<Course>
  /**
   * Saves a course's details, class times (they replace the stored ones) and weekly target (D-064). A
   * Moodle course only takes its colour, class times and target; other changes are refused (D-030).
   */
  updateCourse(courseId: ID, input: CourseInput): Promise<Course>
  /** Deletes a course the student added, with everything that belongs to it (D-055). Refuses Moodle courses. */
  deleteCourse(courseId: ID): Promise<void>
  /** What `deleteCourse` would take with it, for the confirmation. */
  getCourseDeletionImpact(courseId: ID): Promise<CourseDeletionImpact>
}

function findCourse(courseId: ID): Course | Error {
  return mockCourses.find((course) => course.id === courseId) ?? new Error(`Course ${courseId} not found`)
}

function mockImpact(courseId: ID): CourseDeletionImpact {
  const inCourse = (item: { courseId?: ID }) => item.courseId === courseId
  return {
    assignments: mockAssignments.filter(inCourse).length,
    projects: mockProjects.filter(inCourse).length,
    exams: mockExams.filter(inCourse).length,
    materials: mockCourseMaterials.filter(inCourse).length,
    studyTasks: mockStudyTasks.filter(inCourse).length,
    studySessions: mockStudySessions.filter(inCourse).length,
    calendarDates: mockAcademicCalendar.current?.events.filter(inCourse).length ?? 0,
    notifications: mockNotifications.filter(inCourse).length,
    conversations: mockConversations.filter(
      (conversation) =>
        conversation.context?.courseId === courseId ||
        conversation.messages.some((message) => message.role === 'user' && message.context?.courseId === courseId),
    ).length,
  }
}

/** Mock: the weekly target is kept in the course's progress record, where the pace reads it (D-064). */
function saveWeeklyGoal(courseId: ID, hours: number | undefined) {
  if (hours === undefined) return
  const index = mockStudyProgress.findIndex((progress) => progress.courseId === courseId)
  if (index < 0) mockStudyProgress.push(withWeeklyGoal(undefined, courseId, hours))
  else mockStudyProgress[index] = withWeeklyGoal(mockStudyProgress[index], courseId, hours)
}

/** Removes every item matching `remove` from a mock array, in place; returns the removed ones. */
function removeWhere<T>(items: T[], remove: (item: T) => boolean): T[] {
  const removed = items.filter(remove)
  const kept = items.filter((item) => !remove(item))
  items.splice(0, items.length, ...kept)
  return removed
}

/** Mock: the cascade the database does (D-055), on the in-memory data. */
function mockDeleteCourseData(courseId: ID) {
  const inCourse = (item: { courseId?: ID }) => item.courseId === courseId
  const gone: RelatedItem[] = [
    ...removeWhere(mockAssignments, inCourse).map(({ id }) => ({ type: 'assignment' as const, id })),
    ...removeWhere(mockProjects, inCourse).map(({ id }) => ({ type: 'project' as const, id })),
    ...removeWhere(mockExams, inCourse).map(({ id }) => ({ type: 'exam' as const, id })),
    ...removeWhere(mockCourseMaterials, inCourse).map(({ id }) => ({ type: 'material' as const, id })),
    ...removeWhere(mockStudyTasks, inCourse).map(({ id }) => ({ type: 'task' as const, id })),
  ]
  for (const item of gone) if (item.type === 'material') mockUploadedFiles.delete(item.id)
  removeWhere(mockStudySessions, inCourse)
  removeWhere(mockStudyProgress, inCourse)
  removeWhere(mockNotifications, inCourse)
  if (mockAcademicCalendar.current) removeWhere(mockAcademicCalendar.current.events, inCourse)
  // Links to the deleted items are cleared (other courses' sessions and notifications stay)
  const isGone = (ref?: RelatedItem) => ref !== undefined && gone.some((item) => item.type === ref.type && item.id === ref.id)
  for (const session of mockStudySessions) if (isGone(session.relatedTo)) delete session.relatedTo
  for (const notification of mockNotifications) if (isGone(notification.relatedTo)) delete notification.relatedTo
  // Conversations stay; they only lose this course as their context
  for (const conversation of mockConversations) {
    if (conversation.context?.courseId === courseId) delete conversation.context
    for (const message of conversation.messages) {
      if (message.role === 'user' && message.context?.courseId === courseId) delete message.context
    }
  }
}

/** Mock: in memory until reload. */
const mockCourseService: CourseService = {
  getCourses() {
    return mockResponse(mockCourses)
  },

  getCourseById(courseId) {
    return mockResponse(mockCourses.find((course) => course.id === courseId))
  },

  createCourse(input) {
    const problem = courseInputProblem(input)
    if (problem) return Promise.reject(problem)
    const { weeklyGoalHours, ...details } = cleanCourseInput(input)
    const course: Course = { id: nextMockId('course-own', mockCourses.map((existing) => existing.id)), ...details }
    mockCourses.push(course)
    saveWeeklyGoal(course.id, weeklyGoalHours)
    return mockResponse(course)
  },

  updateCourse(courseId, input) {
    const course = findCourse(courseId)
    if (course instanceof Error) return Promise.reject(course)
    const problem = courseInputProblem(input)
    if (problem) return Promise.reject(problem)
    if (isMoodleCourse(course) && changesMoodleDetails(course, input)) return Promise.reject(new Error(MOODLE_COURSE_LOCKED))
    const { weeklyGoalHours, ...details } = cleanCourseInput(input)
    Object.assign(course, details)
    saveWeeklyGoal(courseId, weeklyGoalHours)
    return mockResponse(course)
  },

  deleteCourse(courseId) {
    const course = findCourse(courseId)
    if (course instanceof Error) return Promise.reject(course)
    if (isMoodleCourse(course)) return Promise.reject(new Error(MOODLE_COURSE_UNDELETABLE))
    mockDeleteCourseData(courseId)
    mockCourses.splice(mockCourses.indexOf(course), 1)
    return mockResponse(undefined)
  },

  getCourseDeletionImpact(courseId) {
    const course = findCourse(courseId)
    if (course instanceof Error) return Promise.reject(course)
    return mockResponse(mockImpact(courseId))
  },
}

export const {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  getCourseDeletionImpact,
}: CourseService = announceWrites(IS_SUPABASE ? supabaseCourseService : mockCourseService, [
  'createCourse',
  'updateCourse',
  'deleteCourse',
])
