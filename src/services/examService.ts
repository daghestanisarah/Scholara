import { mockExams } from '@/data/mock/exams'
import { coverageProblem, gradeProblem } from '@/lib/studentItems'
import type { Exam, ExamCoverage, ExamType, GradeInput, ID, ISODateString } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { applyMockGrade, courseIdSlug, findMockItem, mockResponse, nextMockId } from './mockApi'
import { unlinkSessionsFrom } from './studySessionService'
import { supabaseExamService } from './supabase/examService'

/** What the student fills in when adding or editing an exam themselves. */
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

/** What an edit can change, with the grade. */
export type ExamChanges = NewExamInput & {
  /** null clears the grade; absent = leave it (D-066). */
  grade?: GradeInput | null
}

/** The exam functions; each data source implements all of them (D-053, part 4: D-060). */
export interface ExamService {
  getExams(): Promise<Exam[]>
  getExamsByCourse(courseId: ID): Promise<Exam[]>
  /**
   * Adds an exam the student created (e.g. a quiz announced in class).
   * Exams have no status, complexity or priority: whether they're done follows the date (D-021).
   * `maxGrade` is 100 and an empty weight is stored as 0 ("not set").
   */
  createExam(input: NewExamInput): Promise<Exam>
  /** Changes the details and the grade, also of a graded exam (D-066). */
  updateExam(examId: ID, changes: ExamChanges): Promise<Exam>
  /**
   * Sets the teaching weeks an exam covers (D-044); null = back to the default rule. It is the
   * student's own planning input, so it has its own function.
   */
  setExamCoverage(examId: ID, coverage: ExamCoverage | null): Promise<Exam>
  /** Deletes an exam. Its study sessions (e.g. exam prep) stay, unlinked. */
  deleteExam(examId: ID): Promise<void>
}

/** Mock: changes the in-memory data, so writes last until the page is reloaded. */
const mockExamService: ExamService = {
  getExams() {
    return mockResponse(mockExams)
  },

  getExamsByCourse(courseId) {
    return mockResponse(mockExams.filter((exam) => exam.courseId === courseId))
  },

  createExam(input) {
    const exam: Exam = {
      id: nextMockId(
        `exam-${courseIdSlug(input.courseId)}`,
        mockExams.map((item) => item.id),
      ),
      ...input,
      weight: input.weight ?? 0,
      maxGrade: 100,
    }
    mockExams.push(exam)
    return mockResponse(exam)
  },

  updateExam(examId, changes) {
    const exam = findMockItem(mockExams, examId, 'Exam')
    if (exam instanceof Error) return Promise.reject(exam)
    const { grade, ...details } = changes
    const problem = gradeProblem(grade)
    if (problem) return Promise.reject(problem)
    Object.assign(exam, details, { weight: changes.weight ?? 0 })
    applyMockGrade(exam, grade)
    return mockResponse(exam)
  },

  setExamCoverage(examId, coverage) {
    const exam = findMockItem(mockExams, examId, 'Exam')
    if (exam instanceof Error) return Promise.reject(exam)
    const problem = coverageProblem(coverage)
    if (problem) return Promise.reject(problem)
    if (coverage) exam.coverage = { ...coverage }
    else delete exam.coverage
    return mockResponse(exam)
  },

  deleteExam(examId) {
    const exam = findMockItem(mockExams, examId, 'Exam')
    if (exam instanceof Error) return Promise.reject(exam)
    mockExams.splice(mockExams.indexOf(exam), 1)
    unlinkSessionsFrom({ type: 'exam', id: examId })
    return mockResponse(undefined)
  },
}

export const { getExams, getExamsByCourse, createExam, updateExam, setExamCoverage, deleteExam }: ExamService = announceWrites(
  IS_SUPABASE ? supabaseExamService : mockExamService,
  ['createExam', 'updateExam', 'setExamCoverage', 'deleteExam'],
)
