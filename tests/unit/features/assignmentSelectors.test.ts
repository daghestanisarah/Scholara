/** Assignments summary (D-032): "Due soon" counts 3 days, but only today/tomorrow make it amber. */
import { describe, expect, it } from 'vitest'
import { DUE_SOON_WITHIN_DAYS, selectSummary } from '@/features/assignments/assignmentSelectors'
import type { AssessmentListItem, AssessmentStatus } from '@/lib/assessments'
import { assignment } from '../factories'

const DUE = '2026-12-09T21:59:00.000Z'

/** Only `daysRemaining` and `status` matter to the summary. */
function item(key: string, daysRemaining: number, status: AssessmentStatus = 'not_started'): AssessmentListItem {
  return {
    key, ref: { type: 'assignment', id: key }, source: { kind: 'assignment', record: assignment({ id: key, dueDate: DUE }) },
    category: 'assignment', typeLabel: 'Lab', title: key, courseId: 'c1', course: undefined, date: DUE, daysRemaining, status,
    addedByStudent: false,
  }
}

describe('assignments summary', () => {
  it('counts items due within 3 days', () => {
    expect(DUE_SOON_WITHIN_DAYS).toBe(3)
    const summary = selectSummary([item('a', 0), item('b', 1), item('c', 3), item('d', 4), item('e', -2, 'overdue')])
    expect(summary).toEqual({ total: 5, dueSoon: 3, dueTodayOrTomorrow: 2, overdue: 1, completed: 0 })
  })

  it('is not "today or tomorrow" when everything soon is 2–3 days away (the tile stays neutral)', () => {
    const summary = selectSummary([item('a', 2), item('b', 3), item('c', 1, 'completed')])
    expect(summary.dueSoon).toBe(2)
    expect(summary.dueTodayOrTomorrow).toBe(0)
  })
})
