/** Which courses have a pace: those with a weekly target (D-059, D-064). */
import { describe, expect, it } from 'vitest'
import { matchesFilter } from '@/features/courses/courseFilters'
import { buildCourseLookup } from '@/lib/courses'
import { selectCourseWeek } from '@/lib/courseWeek'
import type { StudyProgress } from '@/types'
import { course } from '../factories'

const now = new Date(2026, 11, 9, 9, 0)
const withGoal = course({ id: 'c1' })
const justAdded = course({ id: 'c2', code: 'CS101' })
const progress: StudyProgress = {
  courseId: 'c1', weeklyGoalHours: 6, totalHoursStudied: 0, topicsCompleted: 0, totalTopics: 0, currentGrade: 0,
  lastStudiedAt: '2026-12-01T00:00:00.000Z', weeklyHistory: [],
}

describe('selectCourseWeek', () => {
  const lookup = buildCourseLookup([withGoal, justAdded])

  it('shows only courses with a weekly goal by default (the Overview)', () => {
    expect(selectCourseWeek([progress], [], [], [], [], lookup, now).map((item) => item.course.id)).toEqual(['c1'])
    // A progress record without a target counts as none
    const noTarget = { ...progress, courseId: 'c2', weeklyGoalHours: 0 }
    expect(selectCourseWeek([progress, noTarget], [], [], [], [], lookup, now).map((item) => item.course.id)).toEqual(['c1'])
  })

  it('a course without a target is neither on track nor needing attention in the filters', () => {
    const item = selectCourseWeek([progress], [], [], [], [], lookup, now, true).find(({ course: { id } }) => id === 'c2')!
    expect([matchesFilter(item, 'all'), matchesFilter(item, 'on_track'), matchesFilter(item, 'attention')]).toEqual([true, false, false])
  })

  it('also lists a course with no progress yet when asked (My Courses), with no goal', () => {
    const items = selectCourseWeek([progress], [], [], [], [], lookup, now, true)
    expect(items.map((item) => item.course.id).sort()).toEqual(['c1', 'c2'])
    expect(items.find((item) => item.course.id === 'c2')).toMatchObject({ hoursTarget: 0, actualPercent: 0, status: 'on_track' })
  })
})
