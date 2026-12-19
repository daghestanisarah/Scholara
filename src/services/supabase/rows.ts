/**
 * Turns database rows into the app's types (supabase mode). The Supabase services return exactly
 * what the mock services return: absent optional fields, not nulls, and times as `toISOString()`
 * strings.
 */
import { parseDateOnly, teachingWeekNumber, teachingWeekOne } from '@/lib/academicCalendar'
import { isCreditSystem, type CourseInput } from '@/lib/courses'
import { isWeekStart } from '@/lib/weekStart'
import type { AcademicEventChanges, NewAcademicEvent } from '@/services/academicCalendarService'
import type { NewAssignmentInput } from '@/services/assignmentService'
import type { NewChatMessage } from '@/services/conversationService'
import type { NewExamInput } from '@/services/examService'
import type { NewProjectInput } from '@/services/projectService'
import type { StudySessionBatch, StudySessionBatchResult, StudySessionSnapshot } from '@/services/studySessionService'
import type { NewStudyTaskInput } from '@/services/studyTaskService'
import type {
  AcademicCalendar,
  AcademicEvent,
  AcademicYear,
  AppNotification,
  Assignment,
  AssistantChatMessage,
  AssignmentType,
  ChatContext,
  ClassMeeting,
  ClassMeetingType,
  Conversation,
  Course,
  CourseColor,
  CourseMaterial,
  Complexity,
  DateOnlyString,
  Exam,
  ExamType,
  GradeInput,
  ID,
  ISODateString,
  MaterialAnalysis,
  MaterialEstimateOverride,
  MaterialFileType,
  MaterialStudyPlan,
  MaterialSummary,
  MaterialType,
  NotificationSettings,
  NotificationType,
  Priority,
  Project,
  ProjectMilestone,
  RelatedItem,
  SemesterSetup,
  SessionDraft,
  SessionRepeat,
  Student,
  StudyPreferences,
  StudyProgress,
  StudySession,
  StudySessionStatus,
  StudyTask,
  StudyTimeOfDay,
  TaskStatus,
  UserChatMessage,
  Weekday,
  WeeklyStudyHours,
} from '@/types'
import type { Database, Json } from './database.types'

type Tables = Database['public']['Tables']
export type StudySessionRow = Tables['study_sessions']['Row']
export type SessionSeriesRow = Tables['session_series']['Row']
export type ProfileRow = Tables['profiles']['Row']
export type CourseRow = Tables['courses']['Row']
export type ClassMeetingRow = Tables['class_meetings']['Row']
export type PreferencesRow = Tables['preferences']['Row']
export type AssignmentRow = Tables['assignments']['Row']
export type ProjectRow = Tables['projects']['Row']
export type MilestoneRow = Tables['project_milestones']['Row']
export type ExamRow = Tables['exams']['Row']
export type MaterialRow = Tables['materials']['Row']
export type StudyTaskRow = Tables['study_tasks']['Row']
export type StudyProgressRow = Tables['study_progress']['Row']
export type AcademicCalendarRow = Tables['academic_calendars']['Row']
export type AcademicEventRow = Tables['academic_events']['Row']
export type NotificationRow = Tables['notifications']['Row']
export type ConversationRow = Tables['conversations']['Row']
export type MessageRow = Tables['messages']['Row']
export type AcademicEventUpdate = Tables['academic_events']['Update']
export type MessageInsert = Tables['messages']['Insert']
export type AssignmentInsert = Tables['assignments']['Insert']
export type ProjectInsert = Tables['projects']['Insert']
export type ExamInsert = Tables['exams']['Insert']
export type StudyTaskInsert = Tables['study_tasks']['Insert']
export type ProfileUpdate = Tables['profiles']['Update']
export type PreferencesUpdate = Tables['preferences']['Update']

/** A database time as the app writes it (`toISOString()`). */
export function isoTime(value: string): ISODateString {
  return new Date(value).toISOString()
}

/** The link columns a session or notification has, one per related type (D-056). */
export interface RelatedColumns {
  assignment_id: ID | null
  project_id: ID | null
  exam_id: ID | null
  material_id: ID | null
  task_id: ID | null
}

export function relatedItem(row: RelatedColumns): RelatedItem | undefined {
  if (row.assignment_id) return { type: 'assignment', id: row.assignment_id }
  if (row.project_id) return { type: 'project', id: row.project_id }
  if (row.exam_id) return { type: 'exam', id: row.exam_id }
  if (row.material_id) return { type: 'material', id: row.material_id }
  if (row.task_id) return { type: 'task', id: row.task_id }
  return undefined
}

export function relatedColumns(item: RelatedItem | undefined): RelatedColumns {
  return {
    assignment_id: item?.type === 'assignment' ? item.id : null,
    project_id: item?.type === 'project' ? item.id : null,
    exam_id: item?.type === 'exam' ? item.id : null,
    material_id: item?.type === 'material' ? item.id : null,
    task_id: item?.type === 'task' ? item.id : null,
  }
}

/**
 * A session's status, worked out when it is read (D-054): only completion is stored. Without it, a
 * session is missed once it has ended and planned before, like the mock data and
 * `statusWhenNotCompleted` in lib/sessions.
 */
export function sessionStatus(row: Pick<StudySessionRow, 'ends_at' | 'completed_at'>, now: Date): StudySessionStatus {
  if (row.completed_at) return 'completed'
  return new Date(row.ends_at) < now ? 'missed' : 'planned'
}

/** A study session, with its series' rule when it repeats. */
export function toStudySession(row: StudySessionRow, series: SessionSeriesRow | undefined, now: Date): StudySession {
  const session: StudySession = {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    type: row.type as StudySession['type'],
    start: isoTime(row.starts_at),
    end: isoTime(row.ends_at),
    status: sessionStatus(row, now),
    isAutoGenerated: row.is_auto_generated,
  }
  const related = relatedItem(row)
  if (related) session.relatedTo = related
  if (row.notes !== null) session.notes = row.notes
  if (row.reason !== null) session.reason = row.reason
  if (row.series_id !== null && row.series_slot !== null && series) {
    session.repeat = {
      seriesId: row.series_id,
      slot: row.series_slot as DateOnlyString,
      rule: {
        interval: series.interval_weeks === 2 ? 2 : 1,
        weekdays: series.weekdays as Weekday[],
        until: series.until_date,
        skipNoClassDays: series.skip_no_class_days,
      },
    }
  }
  if (row.detached) session.detached = true
  return session
}

// ── Student, preferences and notification settings (part 2) ──────────────

/** "3" → 3, "postgraduate" stays, null (not set) → undefined. */
export function toAcademicYear(value: string | null): AcademicYear | undefined {
  if (value === null) return undefined
  return value === 'postgraduate' ? value : (Number(value) as AcademicYear)
}

/**
 * The signed-in student from their profile and preferences rows. `currentWeek` (at least 1) is worked
 * out from the semester calendar's start of classes (D-062), else from `teaching_week_one`; `pendingEmail` is a new email waiting for its confirmation link.
 */
export function toStudent(
  profile: ProfileRow,
  preferences: PreferencesRow,
  extra: { courseIds: ID[]; semesterDates?: Pick<AcademicEventRow, 'category' | 'start_date'>[]; pendingEmail?: string | null; now: Date },
): Student {
  const semesterDates = (extra.semesterDates ?? []).map((row) => ({
    category: row.category as AcademicEvent['category'],
    start: row.start_date,
  }))
  const weekOne = teachingWeekOne(semesterDates) ?? parseDateOnly(profile.teaching_week_one)
  const student: Student = {
    id: profile.user_id,
    firstName: profile.first_name,
    lastName: profile.last_name,
    email: profile.email,
    studentNumber: profile.student_number,
    university: profile.university,
    faculty: profile.faculty,
    major: profile.major,
    semester: profile.semester,
    timeZone: profile.time_zone,
    creditSystem: isCreditSystem(profile.credit_system) ? profile.credit_system : 'credit_hours',
    currentWeek: Math.max(1, teachingWeekNumber(extra.now, weekOne)),
    enrolledCourseIds: extra.courseIds,
    preferences: toStudyPreferences(preferences),
    setup: {
      preferencesChecked: preferences.preferences_checked,
      planAccepted: preferences.plan_accepted,
      checklistHidden: preferences.checklist_hidden,
    },
  }
  const academicYear = toAcademicYear(profile.academic_year)
  if (academicYear !== undefined) student.academicYear = academicYear
  if (profile.preferred_name) student.preferredName = profile.preferred_name
  if (profile.avatar_url) student.avatarUrl = profile.avatar_url
  if (extra.pendingEmail && extra.pendingEmail.toLowerCase() !== profile.email.toLowerCase()) student.pendingEmail = extra.pendingEmail
  return student
}

export function toStudyPreferences(row: PreferencesRow): StudyPreferences {
  return {
    dailyStudyHours: Number(row.daily_study_hours),
    preferredStudyTimes: row.preferred_study_times as StudyTimeOfDay[],
    maxSessionMinutes: row.max_session_minutes,
    studyDays: row.study_days as Weekday[],
    weekStart: isWeekStart(row.week_start) ? row.week_start : 'monday',
  }
}

export function studyPreferencesToRow(preferences: StudyPreferences): PreferencesUpdate {
  return {
    daily_study_hours: preferences.dailyStudyHours,
    preferred_study_times: [...preferences.preferredStudyTimes],
    max_session_minutes: preferences.maxSessionMinutes,
    study_days: [...preferences.studyDays],
    week_start: preferences.weekStart,
  }
}

/** Only the steps given change; the others keep their stored value. */
export function semesterSetupToRow(setup: SemesterSetup): PreferencesUpdate {
  const row: PreferencesUpdate = {}
  if (setup.preferencesChecked !== undefined) row.preferences_checked = setup.preferencesChecked
  if (setup.planAccepted !== undefined) row.plan_accepted = setup.planAccepted
  if (setup.checklistHidden !== undefined) row.checklist_hidden = setup.checklistHidden
  return row
}

const NOTIFICATION_TYPES = [
  'deadline_reminder',
  'overdue',
  'exam_reminder',
  'new_material',
  'grade_posted',
  'schedule_update',
  'study_tip',
] as const satisfies readonly NotificationType[]

const DEFAULT_LEAD_DAYS: Record<Complexity, number> = { low: 2, medium: 4, high: 7 }

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

/**
 * The notification settings stored in `preferences`. A type missing from the stored object counts
 * as on (a type added later starts on); overdue alerts are always on (D-026).
 */
export function toNotificationSettings(
  row: Pick<PreferencesRow, 'notification_types' | 'reminder_lead_days' | 'email_reminders'>,
): NotificationSettings {
  const types = record(row.notification_types)
  const lead = record(row.reminder_lead_days)
  const enabledTypes = Object.fromEntries(
    NOTIFICATION_TYPES.map((type) => [type, type === 'overdue' || types[type] !== false]),
  ) as Record<NotificationType, boolean>
  const reminderLeadDays = Object.fromEntries(
    (Object.keys(DEFAULT_LEAD_DAYS) as Complexity[]).map((level) => [
      level,
      typeof lead[level] === 'number' ? lead[level] : DEFAULT_LEAD_DAYS[level],
    ]),
  ) as Record<Complexity, number>
  return { enabledTypes, reminderLeadDays, emailEnabled: row.email_reminders }
}

export function notificationSettingsToRow(patch: Partial<NotificationSettings>): PreferencesUpdate {
  const row: PreferencesUpdate = {}
  if (patch.enabledTypes) row.notification_types = { ...patch.enabledTypes, overdue: true }
  if (patch.reminderLeadDays) row.reminder_lead_days = { ...patch.reminderLeadDays }
  if (patch.emailEnabled !== undefined) row.email_reminders = patch.emailEnabled
  return row
}

// ── Courses (part 3) ─────────────────────────────────────────────────────

/** "10:00:00" (Postgres `time`) → "10:00", like the mock data. */
export function toTimeString(value: string): string {
  return value.slice(0, 5)
}

export function toCourse(row: CourseRow, meetings: ClassMeetingRow[]): Course {
  const course: Course = {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    instructor: row.instructor,
    credits: Number(row.credits),
    color: row.color as CourseColor,
    meetings: [...meetings]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(
        (meeting): ClassMeeting => ({
          day: meeting.day as Weekday,
          startTime: toTimeString(meeting.start_time),
          endTime: toTimeString(meeting.end_time),
          location: meeting.location,
          type: meeting.type as ClassMeetingType,
        }),
      ),
  }
  return course
}

/** The `save_course` arguments for a course and its class times. */
export function courseToSaveArgs(input: CourseInput): { p_course: Json; p_meetings: Json } {
  return {
    p_course: {
      code: input.code,
      title: input.title,
      description: input.description,
      instructor: input.instructor,
      credits: input.credits,
      color: input.color,
      weekly_goal_hours: input.weeklyGoalHours ?? null, // null = leave the target as it is (D-064)
    },
    p_meetings: input.meetings.map((meeting) => ({
      day: meeting.day,
      start_time: meeting.startTime,
      end_time: meeting.endTime,
      location: meeting.location,
      type: meeting.type,
    })),
  }
}

// ── Assignments, projects, exams and progress (part 4) ─────────────────────

export function toAssignment(row: AssignmentRow): Assignment {
  const assignment: Assignment = {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    description: row.description,
    type: row.type as AssignmentType,
    assignedDate: isoTime(row.assigned_date),
    dueDate: isoTime(row.due_date),
    status: row.status as TaskStatus,
    complexity: row.complexity as Complexity,
    priority: row.priority as Priority,
    estimatedHours: row.estimated_hours,
    weight: row.weight,
    maxGrade: row.max_grade,
  }
  if (row.grade !== null) assignment.grade = row.grade
  if (row.submitted_at !== null) assignment.submittedAt = isoTime(row.submitted_at)
  return assignment
}

/**
 * The columns an edit of an assignment sets (like the mock: an empty estimate or weight is 0 =
 * "not set"). The priority isn't one of them: an edit keeps it.
 */
export function assignmentInputToRow(input: NewAssignmentInput) {
  return {
    course_id: input.courseId,
    title: input.title,
    description: input.description,
    type: input.type,
    due_date: input.dueDate,
    complexity: input.complexity,
    estimated_hours: input.estimatedHours ?? 0,
    weight: input.weight ?? 0,
  } satisfies AssignmentInsert
}

/** The columns a new assignment gets: the edit's columns, and a priority that follows complexity. */
export function newAssignmentRow(input: NewAssignmentInput) {
  return { ...assignmentInputToRow(input), priority: input.complexity } satisfies AssignmentInsert
}

/** The columns an edit's grade sets: absent = leave it, null = clear it ("out of" stays). */
export function gradeToRow(grade: GradeInput | null | undefined): { grade?: number | null; max_grade?: number } {
  if (grade === undefined) return {}
  return grade ? { grade: grade.grade, max_grade: grade.maxGrade } : { grade: null }
}

/** The same for an assignment or project, whose status follows the grade (D-066). */
export function taskGradeToRow(grade: GradeInput | null | undefined, status: TaskStatus) {
  if (grade) return { ...gradeToRow(grade), status: 'graded' }
  return grade === null && status === 'graded' ? { ...gradeToRow(null), status: 'submitted' } : {}
}

export function toProject(row: ProjectRow, milestones: MilestoneRow[]): Project {
  const project: Project = {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    description: row.description,
    startDate: isoTime(row.start_date),
    dueDate: isoTime(row.due_date),
    status: row.status as TaskStatus,
    complexity: row.complexity as Complexity,
    priority: row.priority as Priority,
    weight: row.weight,
    estimatedHours: row.estimated_hours,
    teamMembers: row.team_members,
    milestones: [...milestones]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((milestone): ProjectMilestone => ({
        id: milestone.id,
        title: milestone.title,
        dueDate: isoTime(milestone.due_date),
        completed: milestone.completed,
      })),
    maxGrade: row.max_grade,
  }
  if (row.grade !== null) project.grade = row.grade
  return project
}

/** The columns an edit of a project sets; like an assignment, an edit keeps the priority. */
export function projectInputToRow(input: NewProjectInput) {
  return {
    course_id: input.courseId,
    title: input.title,
    description: input.description,
    due_date: input.dueDate,
    complexity: input.complexity,
    estimated_hours: input.estimatedHours ?? 0,
    weight: input.weight ?? 0,
  } satisfies ProjectInsert
}

/** The columns a new project gets: the edit's columns, and a priority that follows complexity. */
export function newProjectRow(input: NewProjectInput) {
  return { ...projectInputToRow(input), priority: input.complexity } satisfies ProjectInsert
}

export function toExam(row: ExamRow): Exam {
  const exam: Exam = {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    type: row.type as ExamType,
    date: isoTime(row.starts_at),
    durationMinutes: row.duration_minutes,
    location: row.location,
    weight: row.weight,
    topics: row.topics,
    maxGrade: row.max_grade,
  }
  if (row.grade !== null) exam.grade = row.grade
  if (row.coverage_from_week !== null) {
    exam.coverage = { fromWeek: row.coverage_from_week }
    if (row.coverage_to_week !== null) exam.coverage.toWeek = row.coverage_to_week
  }
  return exam
}

export function examInputToRow(input: NewExamInput) {
  return {
    course_id: input.courseId,
    title: input.title,
    type: input.type,
    starts_at: input.date,
    duration_minutes: input.durationMinutes,
    location: input.location,
    topics: input.topics,
    weight: input.weight ?? 0,
  } satisfies ExamInsert
}

export function toStudyProgress(row: StudyProgressRow): StudyProgress {
  const progress: StudyProgress = {
    courseId: row.course_id,
    weeklyGoalHours: row.weekly_goal_hours,
    totalHoursStudied: row.total_hours_studied,
    topicsCompleted: row.topics_completed,
    totalTopics: row.total_topics,
    currentGrade: row.current_grade,
    weeklyHistory: (row.weekly_history as unknown as WeeklyStudyHours[]).map((week) => ({
      weekStart: isoTime(week.weekStart),
      hours: week.hours,
    })),
  }
  if (row.last_studied_at !== null) progress.lastStudiedAt = isoTime(row.last_studied_at)
  return progress
}

// ── Study sessions, tasks and materials (part 5) ───────────────────────────

/** The columns a new or rewritten session gets (completion is handled apart, D-054). */
function sessionToRow(session: SessionDraft | StudySession) {
  return {
    course_id: session.courseId,
    title: session.title,
    type: session.type,
    starts_at: session.start,
    ends_at: session.end,
    is_auto_generated: session.isAutoGenerated ?? false,
    notes: session.notes || null,
    reason: session.reason ?? null,
    series_id: session.repeat?.seriesId ?? null,
    series_slot: session.repeat?.slot ?? null,
    ...relatedColumns(session.relatedTo),
  }
}

function seriesToRow({ seriesId, rule }: SessionRepeat) {
  return {
    id: seriesId,
    interval_weeks: rule.interval,
    weekdays: [...rule.weekdays],
    until_date: rule.until,
    skip_no_class_days: rule.skipNoClassDays,
  }
}

/**
 * The `apply_session_batch` arguments for a batch (D-048, D-061). A rule is stored once per series
 * (the app's sessions each carry a copy), so every series in the batch is sent once.
 */
export function sessionBatchToArgs(batch: StudySessionBatch) {
  const put = batch.put ?? []
  const add = batch.add ?? []
  const series = new Map([...put, ...add].flatMap(({ repeat }) => (repeat ? [[repeat.seriesId, seriesToRow(repeat)] as const] : [])))
  return {
    p_series: [...series.values()],
    p_put: put.map((session) => ({
      ...sessionToRow(session),
      id: session.id,
      detached: session.detached ?? false,
      completed: session.status === 'completed',
      completed_at: session.completedAt ?? null,
    })),
    p_remove: batch.remove ?? [],
    p_add: add.map(sessionToRow),
  } satisfies { p_series: Json; p_put: Json; p_remove: ID[]; p_add: Json }
}

/** What `apply_session_batch` returns (see its migration). */
export interface SessionBatchRows {
  before: StudySessionRow[]
  series_before: SessionSeriesRow[]
  after: StudySessionRow[]
  added: StudySessionRow[]
  series: SessionSeriesRow[]
}

export function toStudySessions(rows: StudySessionRow[], series: SessionSeriesRow[], now: Date): StudySession[] {
  const rules = new Map(series.map((rule) => [rule.id, rule]))
  return rows.map((row) => toStudySession(row, row.series_id === null ? undefined : rules.get(row.series_id), now))
}

/** The saved batch as the planner uses it, with the batch that brings everything back (Undo). */
export function toSessionBatchResult(batch: StudySessionBatch, rows: SessionBatchRows, now: Date): StudySessionBatchResult {
  const before: StudySessionSnapshot[] = toStudySessions(rows.before, rows.series_before, now).map((session, index) => {
    const completedAt = rows.before[index].completed_at
    return completedAt === null ? session : { ...session, completedAt }
  })
  const existed = new Set(before.map((session) => session.id))
  const removedIds = new Set(batch.remove)
  const added = toStudySessions(rows.added, rows.series, now)
  const inserted = (batch.put ?? []).map((session) => session.id).filter((id) => !existed.has(id))
  return {
    added,
    put: toStudySessions(rows.after, rows.series, now),
    removed: before.filter((session) => removedIds.has(session.id)),
    undo: { put: before, remove: [...added.map((session) => session.id), ...inserted], add: [] },
  }
}

export function toStudyTask(row: StudyTaskRow): StudyTask {
  const task: StudyTask = { id: row.id, courseId: row.course_id, title: row.title, createdAt: isoTime(row.created_at) }
  if (row.estimated_minutes !== null) task.estimatedMinutes = row.estimated_minutes
  if (row.priority !== null) task.priority = row.priority as Priority
  return task
}

export function studyTaskInputToRow(input: NewStudyTaskInput) {
  return {
    course_id: input.courseId,
    title: input.title,
    estimated_minutes: input.estimatedMinutes || null,
    priority: input.priority ?? null,
  } satisfies StudyTaskInsert
}

/** A material; the JSON columns were written from the same types they are read as. */
export function toCourseMaterial(row: MaterialRow): CourseMaterial {
  const base = {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    type: row.type as MaterialType,
    uploadedAt: isoTime(row.uploaded_at),
    ...(row.week !== null && { week: row.week }),
    ...(row.summary !== null && { summary: row.summary as unknown as MaterialSummary }),
    ...(row.study_plan !== null && { studyPlan: row.study_plan as unknown as MaterialStudyPlan }),
    ...(row.analysis !== null && { analysis: row.analysis as unknown as MaterialAnalysis }),
    ...(row.estimate_override !== null && { estimateOverride: row.estimate_override as unknown as MaterialEstimateOverride }),
  }
  // The table's check makes sure the columns of the material's kind are filled in
  if (row.kind === 'link') return { ...base, kind: 'link', url: row.url ?? '' }
  if (row.kind === 'note') return { ...base, kind: 'note', body: row.body ?? '' }
  return {
    ...base,
    kind: 'file',
    fileName: row.file_name ?? '',
    fileType: row.file_type as MaterialFileType,
    fileSizeKb: row.file_size_kb ?? 0,
  }
}

// ── Semester calendar, notifications and conversations (part 6) ─────────────

export function toAcademicEvent(row: AcademicEventRow): AcademicEvent {
  const event: AcademicEvent = {
    id: row.id,
    title: row.title,
    category: row.category as AcademicEvent['category'],
    start: row.start_date,
    precision: row.date_precision as AcademicEvent['precision'],
    source: row.source as AcademicEvent['source'],
  }
  if (row.end_date !== null) event.end = row.end_date
  if (row.course_id !== null) event.courseId = row.course_id
  if (row.note !== null) event.note = row.note
  if (row.confidence !== null) event.confidence = row.confidence as AcademicEvent['confidence']
  if (row.original_text !== null) event.originalText = row.original_text
  return event
}

export function toAcademicCalendar(row: AcademicCalendarRow, events: AcademicEvent[]): AcademicCalendar {
  const calendar: AcademicCalendar = { semester: row.semester, events }
  if (row.uploaded_at !== null) calendar.uploadedAt = isoTime(row.uploaded_at)
  if (row.file_name !== null) calendar.fileName = row.file_name
  if (row.edited_at !== null) calendar.editedAt = isoTime(row.edited_at)
  if (row.file_path !== null) calendar.hasFile = true
  return calendar
}

/** The columns the student can change. A date they edited is checked: it has no confidence any more. */
export function academicEventChangesToRow(changes: AcademicEventChanges) {
  return {
    title: changes.title,
    category: changes.category,
    start_date: changes.start,
    end_date: changes.end || null,
    date_precision: changes.precision,
    course_id: changes.courseId || null,
    note: changes.note || null,
    confidence: null,
  } satisfies AcademicEventUpdate
}

/** A new date for `save_academic_calendar` and `add_academic_event`. */
export function academicEventToJson(event: NewAcademicEvent) {
  return {
    ...academicEventChangesToRow(event),
    source: event.source,
    confidence: event.confidence ?? null,
    original_text: event.originalText ?? null,
  } satisfies Json
}

export function toNotification(row: NotificationRow): AppNotification {
  const notification: AppNotification = {
    id: row.id,
    type: row.type as NotificationType,
    title: row.title,
    message: row.message,
    createdAt: isoTime(row.created_at),
    read: row.read,
    priority: row.priority as Priority,
  }
  if (row.course_id !== null) notification.courseId = row.course_id
  const related = relatedItem(row)
  if (related) notification.relatedTo = related
  return notification
}

interface ChatContextColumns {
  context_course_id: ID | null
  context_material_id: ID | null
}

export function chatContextColumns(context: ChatContext | undefined): ChatContextColumns {
  return { context_course_id: context?.courseId ?? null, context_material_id: context?.materialId ?? null }
}

/** A deleted course clears the whole context, a deleted material leaves the course. */
function toChatContext(row: ChatContextColumns): ChatContext | undefined {
  if (row.context_course_id === null) return undefined
  return { courseId: row.context_course_id, ...(row.context_material_id !== null && { materialId: row.context_material_id }) }
}

export function toChatMessage(row: MessageRow): UserChatMessage | AssistantChatMessage {
  const base = { id: row.id, content: row.content, createdAt: isoTime(row.created_at) }
  // The table's check makes sure each role has its own columns filled in
  if (row.role === 'assistant') return { ...base, role: 'assistant', source: row.source as AssistantChatMessage['source'] }
  const context = toChatContext(row)
  return {
    ...base,
    role: 'user',
    action: row.action as UserChatMessage['action'],
    style: row.style as UserChatMessage['style'],
    ...(context && { context }),
  }
}

export function chatMessageToRow(conversationId: ID, message: NewChatMessage): MessageInsert {
  const base = { conversation_id: conversationId, role: message.role, content: message.content }
  return message.role === 'assistant'
    ? { ...base, source: message.source }
    : { ...base, action: message.action, style: message.style, ...chatContextColumns(message.context) }
}

/** `messages` oldest first. */
export function toConversation(row: ConversationRow, messages: MessageRow[]): Conversation {
  const context = toChatContext(row)
  return {
    id: row.id,
    title: row.title,
    createdAt: isoTime(row.created_at),
    updatedAt: isoTime(row.updated_at),
    ...(context && { context }),
    messages: messages.map(toChatMessage),
  }
}
