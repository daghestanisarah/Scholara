/**
 * Reads the demo student's mock data (src/data/mock) as it is at "now". The mock dates are relative
 * to the time the modules load, so the caller freezes Date before loading this module (see snapshot.ts
 * and the unit test).
 */
import { mockAcademicCalendar } from '@/data/mock/academicCalendar'
import { mockAssignments } from '@/data/mock/assignments'
import { mockConversations } from '@/data/mock/conversations'
import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import { mockCourses } from '@/data/mock/courses'
import { mockExams } from '@/data/mock/exams'
import { mockNotifications } from '@/data/mock/notifications'
import { mockNotificationSettings } from '@/data/mock/notificationSettings'
import { mockProjects } from '@/data/mock/projects'
import { mockStudent } from '@/data/mock/student'
import { mockStudyProgress } from '@/data/mock/studyProgress'
import { mockSessionSeeds, type SessionSeed } from '@/data/mock/studySessions'
import { mockStudyTasks } from '@/data/mock/studyTasks'
import type {
  AcademicCalendar,
  AppNotification,
  Assignment,
  Conversation,
  Course,
  CourseMaterial,
  Exam,
  NotificationSettings,
  Project,
  Student,
  StudyProgress,
  StudyTask,
} from '@/types'

export interface MockSnapshot {
  student: Student
  notificationSettings: NotificationSettings
  courses: Course[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  materials: CourseMaterial[]
  studyTasks: StudyTask[]
  sessions: SessionSeed[]
  studyProgress: StudyProgress[]
  notifications: AppNotification[]
  conversations: Conversation[]
  academicCalendar: AcademicCalendar | null
}

export function readMockSnapshot(): MockSnapshot {
  // A JSON round trip, so the snapshot is the same whether it is read here or sent from another process
  return JSON.parse(
    JSON.stringify({
      student: mockStudent,
      notificationSettings: mockNotificationSettings,
      courses: mockCourses,
      assignments: mockAssignments,
      projects: mockProjects,
      exams: mockExams,
      materials: mockCourseMaterials,
      studyTasks: mockStudyTasks,
      sessions: mockSessionSeeds,
      studyProgress: mockStudyProgress,
      notifications: mockNotifications,
      conversations: mockConversations,
      academicCalendar: mockAcademicCalendar.current,
    } satisfies MockSnapshot),
  ) as MockSnapshot
}
