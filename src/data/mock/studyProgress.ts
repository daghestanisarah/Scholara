import type { StudyProgress, WeeklyStudyHours } from '@/types'
import { daysFromNow, weekDayAt } from './dateHelpers'

/** Builds the previous N weeks of history (oldest first) from a list of hours. */
function history(hours: number[]): WeeklyStudyHours[] {
  return hours.map((h, i) => ({
    weekStart: weekDayAt(-7 * (hours.length - i), '00:00'),
    hours: h,
  }))
}

/** Per-course progress. Current-week hours are derived from completed study sessions. */
export const mockStudyProgress: StudyProgress[] = [
  {
    courseId: 'course-cs301',
    weeklyGoalHours: 6,
    totalHoursStudied: 52,
    topicsCompleted: 9,
    totalTopics: 14,
    currentGrade: 86,
    lastStudiedAt: daysFromNow(-1, '20:30'),
    weeklyHistory: history([4, 5, 6.5, 5, 7, 6]),
  },
  {
    courseId: 'course-cs315',
    weeklyGoalHours: 5,
    totalHoursStudied: 41,
    topicsCompleted: 8,
    totalTopics: 12,
    currentGrade: 90,
    lastStudiedAt: daysFromNow(-2, '19:00'),
    weeklyHistory: history([3, 4, 4.5, 3.5, 5, 4]),
  },
  {
    courseId: 'course-cs340',
    weeklyGoalHours: 5,
    totalHoursStudied: 47,
    topicsCompleted: 7,
    totalTopics: 10,
    currentGrade: 84,
    lastStudiedAt: daysFromNow(-1, '18:00'),
    weeklyHistory: history([5, 4, 6, 7.5, 6, 5.5]),
  },
  {
    courseId: 'course-cs360',
    weeklyGoalHours: 4,
    totalHoursStudied: 28,
    topicsCompleted: 8,
    totalTopics: 13,
    currentGrade: 88,
    lastStudiedAt: daysFromNow(-3, '21:00'),
    weeklyHistory: history([3, 2.5, 3, 4, 2, 3]),
  },
  {
    courseId: 'course-math250',
    weeklyGoalHours: 5,
    totalHoursStudied: 33,
    topicsCompleted: 6,
    totalTopics: 11,
    currentGrade: 74,
    lastStudiedAt: daysFromNow(-2, '21:00'),
    weeklyHistory: history([4, 3, 3.5, 2.5, 4, 3]),
  },
]
