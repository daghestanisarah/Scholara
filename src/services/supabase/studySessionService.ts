/**
 * Study sessions in Supabase (part 5, D-061). Only completion is stored; planned and missed are
 * worked out when a session is read (D-054). New sessions, deletes and every series change go
 * through `apply_session_batch`: one database function that runs as the student, applies everything
 * or nothing, and keeps one row per repeat rule (D-048).
 */
import { hasValidTimes, SESSION_TIMES_INVALID } from '@/lib/sessions'
import type { StudySessionBatch, StudySessionBatchResult, StudySessionChanges, StudySessionService } from '@/services/studySessionService'
import type { ID, StudySession } from '@/types'
import { isUuid, rowsOrThrow, supabase } from './client'
import type { Database } from './database.types'
import {
  relatedColumns,
  sessionBatchToArgs,
  toSessionBatchResult,
  toStudySession,
  toStudySessions,
  type SessionBatchRows,
  type SessionSeriesRow,
  type StudySessionRow,
} from './rows'

type SessionUpdate = Database['public']['Tables']['study_sessions']['Update']

/** The API returns at most 1000 rows per request (`max_rows`); a long history has more. */
const PAGE_ROWS = 1000

/** The sessions sorted by start (of one course, or all), each with its series' rule. */
async function readSessions(courseId?: ID): Promise<StudySession[]> {
  const readRows = async () => {
    const rows: StudySessionRow[] = []
    for (;;) {
      let query = supabase().from('study_sessions').select('*')
      if (courseId) query = query.eq('course_id', courseId)
      const page = rowsOrThrow(await query.order('starts_at').order('id').range(rows.length, rows.length + PAGE_ROWS - 1))
      rows.push(...page)
      if (page.length < PAGE_ROWS) return rows
    }
  }
  const [rows, series] = await Promise.all([readRows(), supabase().from('session_series').select('*').then(rowsOrThrow)])
  return toStudySessions(rows, series, new Date())
}

const notFound = (sessionId: ID) => new Error(`Study session ${sessionId} not found`)

/** A session's row and its series' rule. */
async function requireSession(sessionId: ID): Promise<{ row: StudySessionRow; series: SessionSeriesRow | undefined }> {
  if (!isUuid(sessionId)) throw notFound(sessionId)
  const { data: row, error } = await supabase().from('study_sessions').select('*').eq('id', sessionId).maybeSingle()
  if (error) throw error
  if (!row) throw notFound(sessionId)
  if (row.series_id === null) return { row, series: undefined }
  const rule = await supabase().from('session_series').select('*').eq('id', row.series_id).maybeSingle()
  if (rule.error) throw rule.error
  return { row, series: rule.data ?? undefined }
}

async function applyBatch(batch: StudySessionBatch): Promise<StudySessionBatchResult> {
  if (![...(batch.put ?? []), ...(batch.add ?? [])].every(hasValidTimes)) throw new Error(SESSION_TIMES_INVALID)
  const unknown = batch.remove?.find((id) => !isUuid(id))
  if (unknown !== undefined) throw notFound(unknown)
  const rows = rowsOrThrow(await supabase().rpc('apply_session_batch', sessionBatchToArgs(batch)))
  return toSessionBatchResult(batch, rows as unknown as SessionBatchRows, new Date())
}

async function updateSession(sessionId: ID, changes: StudySessionChanges): Promise<StudySession> {
  const { row, series } = await requireSession(sessionId)
  if (!hasValidTimes({ start: changes.start ?? row.starts_at, end: changes.end ?? row.ends_at })) throw new Error(SESSION_TIMES_INVALID)
  const update: SessionUpdate = {}
  if (changes.courseId !== undefined) update.course_id = changes.courseId
  if (changes.title !== undefined) update.title = changes.title
  if (changes.type !== undefined) update.type = changes.type
  if (changes.start !== undefined) update.starts_at = changes.start
  if (changes.end !== undefined) update.ends_at = changes.end
  // Planned and missed aren't stored: not completed is enough
  if (changes.status !== undefined) {
    update.completed_at = changes.status === 'completed' ? (row.completed_at ?? new Date().toISOString()) : null
  }
  // Optional fields: a key present with `undefined` clears the field
  if ('relatedTo' in changes) Object.assign(update, relatedColumns(changes.relatedTo))
  if ('notes' in changes) update.notes = changes.notes || null
  if ('detached' in changes) update.detached = changes.detached ?? false
  if (Object.keys(update).length === 0) return toStudySession(row, series, new Date())
  const saved = rowsOrThrow(await supabase().from('study_sessions').update(update).eq('id', sessionId).select('*').single())
  return toStudySession(saved, series, new Date())
}

// No method calls another through this object: that would keep all of it in mock builds (D-053)
export const supabaseStudySessionService: StudySessionService = {
  getStudySessions: () => readSessions(),

  async getStudySessionsByCourse(courseId) {
    return isUuid(courseId) ? readSessions(courseId) : []
  },

  updateStudySessionStatus(sessionId, status) {
    return updateSession(sessionId, { status })
  },

  async createStudySession(input) {
    const { added } = await applyBatch({ add: [input] })
    return added[0]
  },

  updateStudySession: updateSession,

  async deleteStudySession(sessionId) {
    await applyBatch({ remove: [sessionId] })
  },

  applyStudySessionBatch: applyBatch,

  // Unique even when two tabs start a series at the same time (the mock counts the loaded ones)
  newSeriesId: () => `series-${crypto.randomUUID()}`,
}
