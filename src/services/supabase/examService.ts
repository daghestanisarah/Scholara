/**
 * Exams in Supabase (part 4, D-060). The coverage (D-044) is two columns the student may set on any
 * exam, Moodle ones too (the D-030 trigger allows exactly those). Row-level security and the trigger
 * guard every change; the checks here only give the mock's messages.
 */
import { coverageProblem, studentItemProblem } from '@/lib/studentItems'
import type { ExamService } from '@/services/examService'
import type { Exam, ID } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import { examInputToRow, toExam } from './rows'

const isGraded = (exam: Exam) => exam.grade !== undefined

async function requireExam(examId: ID): Promise<Exam> {
  if (isUuid(examId)) {
    const { data, error } = await supabase().from('exams').select('*').eq('id', examId).maybeSingle()
    if (error) throw error
    if (data) return toExam(data)
  }
  throw new Error(`Exam ${examId} not found`)
}

async function requireStudentExam(examId: ID): Promise<Exam> {
  const exam = await requireExam(examId)
  const problem = studentItemProblem(exam, 'Exam', isGraded)
  if (problem) throw problem
  return exam
}

export const supabaseExamService: ExamService = {
  async getExams() {
    const rows = rowsOrThrow(await supabase().from('exams').select('*').order('created_at').order('id'))
    return rows.map(toExam)
  },

  async getExamsByCourse(courseId) {
    if (!isUuid(courseId)) return []
    const rows = rowsOrThrow(await supabase().from('exams').select('*').eq('course_id', courseId).order('created_at').order('id'))
    return rows.map(toExam)
  },

  async createExam(input) {
    return toExam(rowsOrThrow(await supabase().from('exams').insert(examInputToRow(input)).select('*').single()))
  },

  async updateExam(examId, changes) {
    await requireStudentExam(examId)
    return toExam(rowsOrThrow(await supabase().from('exams').update(examInputToRow(changes)).eq('id', examId).select('*').single()))
  },

  async setExamCoverage(examId, coverage) {
    await requireExam(examId)
    const problem = coverageProblem(coverage)
    if (problem) throw problem
    const columns = { coverage_from_week: coverage?.fromWeek ?? null, coverage_to_week: coverage?.toWeek ?? null }
    return toExam(rowsOrThrow(await supabase().from('exams').update(columns).eq('id', examId).select('*').single()))
  },

  async deleteExam(examId) {
    await requireStudentExam(examId)
    rowsOrThrow(await supabase().from('exams').delete().eq('id', examId).select('id').single())
  },
}
