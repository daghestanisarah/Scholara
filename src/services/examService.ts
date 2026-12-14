import { mockExams } from '@/data/mock/exams'
import type { Exam, ExamCoverage, ExamType, ID, ISODateString } from '@/types'
import { courseIdSlug, findStudentItem, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'

export function getExams(): Promise<Exam[]> {
  return mockResponse(mockExams)
}

export function getExamsByCourse(courseId: ID): Promise<Exam[]> {
  return mockResponse(mockExams.filter((exam) => exam.courseId === courseId))
}

/** What the student fills in when adding or editing an exam themselves (D-030). */
export interface NewExamInput {
  courseId: ID
  title: string
  type: ExamType
  /** Start date-time. */
  date: ISODateString
  durationMinutes: number
  /** Empty = not known yet. */
  location: string
  topics: string[]
  /** % of the course grade; absent or 0 = not set. */
  weight?: number
}

export type ExamChanges = NewExamInput

const isGraded = (exam: Exam) => exam.grade !== undefined

/**
 * Adds an exam the student created (e.g. a quiz announced in class), marked `source: 'student'`.
 * Exams have no status, complexity or priority: whether they're done follows the date (D-021).
 * `maxGrade` is 100 and an empty weight is stored as 0 ("not set").
 * Mock: changes the in-memory data, so it lasts until the page is reloaded. Later: a POST request.
 */
export function createExam(input: NewExamInput): Promise<Exam> {
  const exam: Exam = {
    id: nextMockId(
      `exam-${courseIdSlug(input.courseId)}`,
      mockExams.map((item) => item.id),
    ),
    source: 'student',
    ...input,
    weight: input.weight ?? 0,
    maxGrade: 100,
  }
  mockExams.push(exam)
  return mockResponse(exam)
}

/** Changes the details of an exam the student added (D-030). Moodle and graded exams are refused. */
export function updateExam(examId: ID, changes: ExamChanges): Promise<Exam> {
  const exam = findStudentItem(mockExams, examId, 'Exam', isGraded)
  if (exam instanceof Error) return Promise.reject(exam)
  Object.assign(exam, changes, { weight: changes.weight ?? 0 })
  return mockResponse(exam)
}

/**
 * Sets the teaching weeks an exam covers (D-044); null = back to the default rule. Allowed for
 * every exam (Moodle ones too): it is the student's own planning input, not exam data.
 * Mock: in memory. Later: a PATCH request.
 */
export function setExamCoverage(examId: ID, coverage: ExamCoverage | null): Promise<Exam> {
  const exam = mockExams.find((item) => item.id === examId)
  if (!exam) return Promise.reject(new Error(`Exam ${examId} not found`))
  if (coverage && (coverage.fromWeek < 1 || (coverage.toWeek !== undefined && coverage.toWeek < coverage.fromWeek))) {
    return Promise.reject(new Error('The last week must not be before the first'))
  }
  if (coverage) exam.coverage = { ...coverage }
  else delete exam.coverage
  return mockResponse(exam)
}

/** Deletes an exam the student added (D-030). Its study sessions (e.g. exam prep) stay, unlinked. */
export function deleteExam(examId: ID): Promise<void> {
  const exam = findStudentItem(mockExams, examId, 'Exam', isGraded)
  if (exam instanceof Error) return Promise.reject(exam)
  mockExams.splice(mockExams.indexOf(exam), 1)
  unlinkSessionsFrom({ type: 'exam', id: examId })
  return mockResponse(undefined)
}
