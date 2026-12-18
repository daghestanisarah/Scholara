import type { Student } from '@/types'
import { MOCK_TIME_ZONE } from './dateHelpers'

/**
 * FICTIONAL student profile. The person, university, email domain
 * (reserved example.edu) and student number are all invented.
 */
export const mockStudent: Student = {
  id: 'student-001',
  firstName: 'Lina',
  lastName: 'Haddad',
  email: 'lina.haddad@student.example.edu',
  studentNumber: 'NBU-2024-04817',
  university: 'Northbridge University',
  faculty: 'Faculty of Computing and Information Technology',
  major: 'Computer Science',
  academicYear: 3,
  semester: 'Fall 2026',
  timeZone: MOCK_TIME_ZONE,
  creditSystem: 'credit_hours',
  currentWeek: 11,
  enrolledCourseIds: [
    'course-cs301',
    'course-cs315',
    'course-cs340',
    'course-cs360',
    'course-math250',
  ],
  preferences: {
    // 4 h: with the light mock week, "Plan for me → This week" has room for its suggestions
    dailyStudyHours: 4,
    preferredStudyTimes: ['morning', 'evening'],
    maxSessionMinutes: 90,
    // Every day: the planner's mock schedule has sessions on six of the seven days, Saturday included
    studyDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    // The mock week (dateHelpers.weekDayAt) is built from Monday, like the seed
    weekStart: 'monday',
  },
}
