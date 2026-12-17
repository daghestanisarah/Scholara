/**
 * Exams in Supabase (part 4, D-060). The coverage (D-044) is two columns. Row-level security and
 * the table's grade rules (D-066) guard every change; the checks here only give the mock's messages.
 */
import { coverageProblem, gradeProblem } from '@/lib/studentItems'
import type { ExamService } from '@/services/examService'
import type { Exam, ID } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import { examInputToRow, gradeToRow, toExam } from './rows'

async function requireExam(examId: ID): Promise<Exam> {
  if (isUuid(examId)) {
    const { data, error } = await supabase().from('exams').select('*').eq('id', examId).maybeSingle()
    if (error) throw error
    if (data) return toExam(data)
  }
  throw new Error(`Exam ${examId} not found`)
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
    const problem = gradeProblem(changes.grade)
    if (problem) throw problem
    await requireExam(examId)
    return toExam(rowsOrThrow(await supabase().from('exams').update({ ...examInputToRow(changes), ...gradeToRow(changes.grade) }).eq('id', examId).select('*').single()))
  },

  async setExamCoverage(examId, coverage) {
    await requireExam(examId)
    const problem = coverageProblem(coverage)
    if (problem) throw problem
    const columns = { coverage_from_week: coverage?.fromWeek ?? null, coverage_to_week: coverage?.toWeek ?? null }
    return toExam(rowsOrThrow(await supabase().from('exams').update(columns).eq('id', examId).select('*').single()))
  },

  async deleteExam(examId) {
    await requireExam(examId)
    rowsOrThrow(await supabase().from('exams').delete().eq('id', examId).select('id').single())
  },
}
