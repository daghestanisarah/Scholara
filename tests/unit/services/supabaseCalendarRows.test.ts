/** Rows ↔ app types for part 6 (D-062): calendar dates, notifications, conversations, the current week. */
import { describe, expect, it } from 'vitest'
import {
  academicEventChangesToRow,
  academicEventToJson,
  chatMessageToRow,
  toAcademicEvent,
  toConversation,
  toNotification,
  toStudent,
  type AcademicEventRow,
  type ConversationRow,
  type MessageRow,
  type NotificationRow,
  type PreferencesRow,
  type ProfileRow,
} from '@/services/supabase/rows'

const eventRow: AcademicEventRow = {
  id: 'event-1', user_id: 'user-1', title: 'Holiday', category: 'holiday', start_date: '2026-12-10', end_date: null,
  date_precision: 'day', course_id: null, note: null, source: 'student', confidence: null, original_text: null,
}

describe('semester calendar dates', () => {
  it('leaves out what is empty', () => {
    expect(toAcademicEvent(eventRow)).toEqual({
      id: 'event-1', title: 'Holiday', category: 'holiday', start: '2026-12-10', precision: 'day', source: 'student',
    })
  })

  it('a new date keeps its confidence and original text; an edited one is checked', () => {
    const event = { title: 'Finals', category: 'final_period', start: '2027-01-01', end: '2027-01-31', precision: 'month' } as const
    expect(academicEventToJson({ ...event, source: 'calendar_upload', confidence: 'medium', originalText: 'Finals: January' })).toMatchObject({
      end_date: '2027-01-31', confidence: 'medium', original_text: 'Finals: January', course_id: null,
    })
    const changed = academicEventChangesToRow({ ...event, note: '' })
    expect(changed).toMatchObject({ confidence: null, note: null })
    expect(changed).not.toHaveProperty('source')
    expect(changed).not.toHaveProperty('original_text')
  })
})

describe('notifications', () => {
  it('link to one item', () => {
    const row: NotificationRow = {
      id: 'n-1', user_id: 'user-1', type: 'exam_reminder', title: 'Midterm', message: '', created_at: '2026-12-09T06:00:00+00:00', read: false,
      priority: 'high', course_id: 'course-1', assignment_id: null, project_id: null, exam_id: 'exam-1', material_id: null, task_id: null,
    }
    expect(toNotification(row)).toEqual({
      id: 'n-1', type: 'exam_reminder', title: 'Midterm', message: '', createdAt: '2026-12-09T06:00:00.000Z', read: false,
      priority: 'high', courseId: 'course-1', relatedTo: { type: 'exam', id: 'exam-1' },
    })
  })
})

describe('conversations', () => {
  const conversation: ConversationRow = {
    id: 'c-1', user_id: 'user-1', title: 'Heaps', created_at: '2026-12-09T06:00:00+00:00', updated_at: '2026-12-09T06:01:00+00:00',
    context_course_id: null, context_material_id: null,
  }
  const message = (changes: Partial<MessageRow>): MessageRow => ({
    id: 'm-1', user_id: 'user-1', conversation_id: 'c-1', role: 'user', content: 'Hi', created_at: '2026-12-09T06:00:30+00:00',
    action: 'chat', style: 'simple', context_course_id: null, context_material_id: null, source: null, ...changes,
  })

  it('each role has its own fields', () => {
    const { messages, ...rest } = toConversation(conversation, [message({}), message({ id: 'm-2', role: 'assistant', action: null, style: null, source: 'demo' })])
    expect(rest).not.toHaveProperty('context')
    expect(messages).toEqual([
      { id: 'm-1', role: 'user', content: 'Hi', createdAt: '2026-12-09T06:00:30.000Z', action: 'chat', style: 'simple' },
      { id: 'm-2', role: 'assistant', content: 'Hi', createdAt: '2026-12-09T06:00:30.000Z', source: 'demo' },
    ])
  })

  it('a deleted course clears the context, a deleted material leaves the course', () => {
    expect(toConversation({ ...conversation, context_course_id: 'course-1' }, []).context).toEqual({ courseId: 'course-1' })
    expect(toConversation({ ...conversation, context_material_id: 'mat-1' }, [])).not.toHaveProperty('context')
  })

  it('an assistant message is saved without the student’s fields', () => {
    expect(chatMessageToRow('c-1', { role: 'assistant', content: 'Hello', source: 'demo' })).toEqual({
      conversation_id: 'c-1', role: 'assistant', content: 'Hello', source: 'demo',
    })
  })
})

describe('the current week (D-062)', () => {
  const profile = { user_id: 'user-1', first_name: 'A', last_name: 'B', email: 'a@example.com', teaching_week_one: '2026-12-07' } as ProfileRow
  const preferences = { preferred_study_times: [], study_days: [] } as unknown as PreferencesRow
  const now = new Date('2026-12-09T09:00:00+03:00')
  const week = (dates: { category: string; start_date: string }[]) => toStudent(profile, preferences, { courseIds: [], semesterDates: dates, now }).currentWeek

  it('follows the calendar’s start of classes, then of the semester, then the profile', () => {
    expect(week([])).toBe(1)
    expect(week([{ category: 'semester_start', start_date: '2026-09-21' }])).toBe(12)
    expect(week([{ category: 'semester_start', start_date: '2026-09-21' }, { category: 'classes_start', start_date: '2026-09-28' }])).toBe(11)
  })

  it('is week 1 before classes start', () => {
    expect(week([{ category: 'classes_start', start_date: '2027-02-01' }])).toBe(1)
  })
})
