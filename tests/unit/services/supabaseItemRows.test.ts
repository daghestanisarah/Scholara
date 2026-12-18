/** Part 4 rows (D-060): assignments, projects with milestones, exams with coverage, progress. */
import { describe, expect, it } from 'vitest'
import {
  assignmentInputToRow,
  examInputToRow,
  gradeToRow,
  newAssignmentRow,
  newProjectRow,
  projectInputToRow,
  taskGradeToRow,
  toAssignment,
  toExam,
  toProject,
  toStudyProgress,
  type AssignmentRow,
  type ExamRow,
  type MilestoneRow,
  type ProjectRow,
} from '@/services/supabase/rows'

const assignmentRow = (changes: Partial<AssignmentRow> = {}): AssignmentRow => ({
  id: 'a1', user_id: 'u1', course_id: 'c1', title: 'Lab 1', description: '', type: 'lab',
  assigned_date: '2026-12-01T08:00:00+00:00', due_date: '2026-12-20T21:59:00+00:00', status: 'not_started',
  complexity: 'high', priority: 'high', estimated_hours: 2.5, weight: 5, max_grade: 100, grade: null,
  submitted_at: null, created_at: '2026-12-01T08:00:00+00:00', ...changes,
})

const projectRow = (changes: Partial<ProjectRow> = {}): ProjectRow => ({
  id: 'p1', user_id: 'u1', course_id: 'c1', title: 'Compiler', description: 'Phases',
  start_date: '2026-11-01T08:00:00+00:00', due_date: '2027-01-10T21:59:00+00:00', status: 'in_progress',
  complexity: 'high', priority: 'medium', weight: 30, estimated_hours: 40, team_members: ['Omar'], max_grade: 100,
  grade: null, created_at: '2026-11-01T08:00:00+00:00', ...changes,
})

const milestone = (id: string, sort_order: number, completed = false): MilestoneRow => ({
  id, user_id: 'u1', project_id: 'p1', sort_order, title: `Step ${id}`, due_date: '2026-12-15T21:59:00+00:00', completed,
})

const examRow = (changes: Partial<ExamRow> = {}): ExamRow => ({
  id: 'e1', user_id: 'u1', course_id: 'c1', title: 'Midterm', type: 'midterm',
  starts_at: '2026-12-22T07:00:00+00:00', duration_minutes: 90, location: 'Hall B', weight: 25, topics: ['Trees'],
  max_grade: 100, grade: null, coverage_from_week: null, coverage_to_week: null, created_at: '2026-11-01T08:00:00+00:00', ...changes,
})

describe('toAssignment', () => {
  it('returns the mock shape: ISO times, no empty optional fields', () => {
    expect(toAssignment(assignmentRow())).toEqual({
      id: 'a1', courseId: 'c1', title: 'Lab 1', description: '', type: 'lab',
      assignedDate: '2026-12-01T08:00:00.000Z', dueDate: '2026-12-20T21:59:00.000Z', status: 'not_started',
      complexity: 'high', priority: 'high', estimatedHours: 2.5, weight: 5, maxGrade: 100,
    })
  })
  it('adds the grade and submission time when set', () => {
    expect(toAssignment(assignmentRow({ status: 'graded', grade: 91, submitted_at: '2026-12-02T10:00:00+00:00' }))).toMatchObject({
      grade: 91, submittedAt: '2026-12-02T10:00:00.000Z',
    })
  })
  it('stores the form’s input like the mock: a new one’s priority follows complexity, empty numbers are 0', () => {
    const input = { courseId: 'c1', title: 'Lab', description: 'd', type: 'lab', dueDate: '2026-12-20T10:00:00.000Z', complexity: 'low' } as const
    const edit = {
      course_id: 'c1', title: 'Lab', description: 'd', type: 'lab', due_date: '2026-12-20T10:00:00.000Z', complexity: 'low',
      estimated_hours: 0, weight: 0,
    }
    expect(newAssignmentRow(input)).toEqual({ ...edit, priority: 'low' })
    // An edit keeps the stored priority: it sends no priority at all
    expect(assignmentInputToRow(input)).toEqual(edit)
  })
})

describe('toProject', () => {
  it('puts the milestones in their order', () => {
    const project = toProject(projectRow(), [milestone('m2', 1, true), milestone('m1', 0)])
    expect(project.milestones.map((item) => item.id)).toEqual(['m1', 'm2'])
    expect(project.milestones[1]).toEqual({ id: 'm2', title: 'Step m2', dueDate: '2026-12-15T21:59:00.000Z', completed: true })
    expect(project).toMatchObject({ teamMembers: ['Omar'], startDate: '2026-11-01T08:00:00.000Z' })
    expect(project).not.toHaveProperty('grade')
  })
  it('stores the form’s input; only a new project gets a priority', () => {
    const input = { courseId: 'c1', title: 'App', description: '', dueDate: '2027-01-10T10:00:00.000Z', complexity: 'medium', estimatedHours: 12, weight: 20 } as const
    expect(newProjectRow(input)).toMatchObject({ priority: 'medium', estimated_hours: 12, weight: 20 })
    expect(projectInputToRow(input)).toMatchObject({ estimated_hours: 12, weight: 20 })
    expect(projectInputToRow(input)).not.toHaveProperty('priority')
  })
})

describe('toExam', () => {
  it('maps the start time to `date`, without a coverage when none is set', () => {
    const exam = toExam(examRow())
    expect(exam).toMatchObject({ date: '2026-12-22T07:00:00.000Z', durationMinutes: 90, topics: ['Trees'] })
    expect(exam).not.toHaveProperty('coverage')
  })
  it('reads the coverage: from a week, or a range', () => {
    expect(toExam(examRow({ coverage_from_week: 5 })).coverage).toEqual({ fromWeek: 5 })
    expect(toExam(examRow({ coverage_from_week: 1, coverage_to_week: 7 })).coverage).toEqual({ fromWeek: 1, toWeek: 7 })
  })
  it('stores the form’s input', () => {
    expect(
      examInputToRow({ courseId: 'c1', title: 'Quiz', type: 'quiz', date: '2026-12-22T07:00:00.000Z', durationMinutes: 30, location: '', topics: [] }),
    ).toEqual({ course_id: 'c1', title: 'Quiz', type: 'quiz', starts_at: '2026-12-22T07:00:00.000Z', duration_minutes: 30, location: '', topics: [], weight: 0 })
  })
})

describe('the grade of an edit (D-066)', () => {
  const entered = { grade: 17.5, maxGrade: 20 }
  it('a grade makes an assignment or project graded; clearing it makes it submitted', () => {
    expect(taskGradeToRow(entered, 'in_progress')).toEqual({ grade: 17.5, max_grade: 20, status: 'graded' })
    expect(taskGradeToRow(null, 'graded')).toEqual({ grade: null, status: 'submitted' })
  })
  it('leaves ungraded work alone when there is no grade', () => {
    expect(taskGradeToRow(null, 'in_progress')).toEqual({})
    expect(taskGradeToRow(undefined, 'graded')).toEqual({})
  })
  it('an exam has no status, only the grade', () => {
    expect(gradeToRow(entered)).toEqual({ grade: 17.5, max_grade: 20 })
    expect(gradeToRow(null)).toEqual({ grade: null })
    expect(gradeToRow(undefined)).toEqual({})
  })
})

describe('toStudyProgress', () => {
  it('reads the weekly history and leaves out a missing last-studied time', () => {
    const progress = toStudyProgress({
      course_id: 'c1', user_id: 'u1', weekly_goal_hours: 6, total_hours_studied: 30, topics_completed: 4, total_topics: 12,
      current_grade: 88, last_studied_at: null, weekly_history: [{ weekStart: '2026-11-30T00:00:00+02:00', hours: 5 }],
    })
    expect(progress).toEqual({
      courseId: 'c1', weeklyGoalHours: 6, totalHoursStudied: 30, topicsCompleted: 4, totalTopics: 12, currentGrade: 88,
      weeklyHistory: [{ weekStart: '2026-11-29T22:00:00.000Z', hours: 5 }],
    })
  })
})
