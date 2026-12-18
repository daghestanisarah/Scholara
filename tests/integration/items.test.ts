/**
 * Assignments, projects (with milestones), exams (with coverage) and progress in Supabase (part 4,
 * D-060), through the services as the app calls them. Seeded at the frozen NOW, the demo student's
 * items equal the mock data at NOW (ids become the seed's uuids); every one of them can be edited and
 * deleted, graded work too (D-066); a new student's items are their own.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mockStudent } from '@/data/mock/student'
import type { NewAssignmentInput } from '@/services/assignmentService'
import { supabase } from '@/services/supabase/client'
import { supabaseAssignmentService as assignments } from '@/services/supabase/assignmentService'
import { supabaseCourseService as courses } from '@/services/supabase/courseService'
import { supabaseExamService as exams } from '@/services/supabase/examService'
import { supabaseProjectService as projects } from '@/services/supabase/projectService'
import { supabaseStudyProgressService as progress } from '@/services/supabase/studyProgressService'
import type { Assignment, Exam, Project, StudyProgress } from '@/types'
import type { MockSnapshot } from '../../scripts/seed/mockSnapshot'
import { DEMO_PASSWORD as SEED_PASSWORD } from '../../scripts/seed/buildSeedSql'
import { NOW } from '../now'
import { reseed, seedId, snapshotAt } from './support/seed'
import { browserEnv, createStudent, deleteStudents, psql, type TestStudent } from './support/stack'

let mock: MockSnapshot
let owner: TestStudent | undefined
let other: TestStudent | undefined

beforeAll(async () => {
  for (const [name, value] of Object.entries(browserEnv())) vi.stubEnv(name, value)
  mock = await snapshotAt(NOW)
  reseed(NOW)
  ;[owner, other] = await Promise.all([createStudent('Items'), createStudent('Other')])
}, 120_000)

afterAll(async () => {
  await supabase().auth.signOut({ scope: 'local' })
  await deleteStudents(owner, other)
  reseed() // back to the normal demo (seeded now)
  vi.unstubAllEnvs()
})

async function signInAs(email: string, password: string) {
  await supabase().auth.signOut({ scope: 'local' })
  const { error } = await supabase().auth.signInWithPassword({ email, password })
  if (error) throw error
}

// The mock items with the seed's ids, as the Supabase services must return them
const seeded = {
  assignment: (item: Assignment): Assignment => ({ ...item, id: seedId(item.id), courseId: seedId(item.courseId) }),
  project: (item: Project): Project => ({
    ...item,
    id: seedId(item.id),
    courseId: seedId(item.courseId),
    milestones: item.milestones.map((milestone) => ({ ...milestone, id: seedId(milestone.id) })),
  }),
  exam: (item: Exam): Exam => ({ ...item, id: seedId(item.id), courseId: seedId(item.courseId) }),
  progress: (item: StudyProgress): StudyProgress => ({ ...item, courseId: seedId(item.courseId) }),
}

describe('the demo student (seeded at NOW) reads like the mock at NOW', () => {
  beforeAll(() => signInAs(mockStudent.email, SEED_PASSWORD))

  it('assignments, projects with milestones, exams with coverage, progress: same values, same order', async () => {
    expect(await assignments.getAssignments()).toEqual(mock.assignments.map(seeded.assignment))
    expect(await projects.getProjects()).toEqual(mock.projects.map(seeded.project))
    expect(await exams.getExams()).toEqual(mock.exams.map(seeded.exam))
    expect(await progress.getStudyProgress()).toEqual(mock.studyProgress.map(seeded.progress))
  })

  it('by course, and an old mock id finds nothing', async () => {
    const cs301 = seedId('course-cs301')
    expect(await assignments.getAssignmentsByCourse(cs301)).toEqual(
      mock.assignments.filter((item) => item.courseId === 'course-cs301').map(seeded.assignment),
    )
    expect(await projects.getProjectsByCourse(cs301)).toEqual(mock.projects.filter((item) => item.courseId === 'course-cs301').map(seeded.project))
    expect(await exams.getExamsByCourse(cs301)).toEqual(mock.exams.filter((item) => item.courseId === 'course-cs301').map(seeded.exam))
    expect(await progress.getStudyProgressByCourse(cs301)).toEqual(seeded.progress(mock.studyProgress.find((item) => item.courseId === 'course-cs301')!))
    expect(await assignments.getAssignmentsByCourse('course-cs301')).toEqual([])
    expect(await progress.getStudyProgressByCourse('course-cs301')).toBeUndefined()
  })

  it('every seeded item is the student’s to edit, graded work too (D-066)', async () => {
    const graded = mock.assignments.find((item) => item.status === 'graded')!
    const id = seedId(graded.id)
    const { id: _id, status: _status, grade: _grade, maxGrade: _max, submittedAt: _at, assignedDate: _assigned, priority: _priority, ...fields } = graded
    const details: NewAssignmentInput = { ...fields, courseId: seedId(graded.courseId) }

    await expect(assignments.updateAssignmentStatus(id, 'in_progress')).rejects.toThrow('Clear the grade to change the status.')
    expect(await assignments.updateAssignment(id, { ...details, title: 'Renamed' })).toMatchObject({ title: 'Renamed', status: 'graded', grade: graded.grade })
    expect(await assignments.updateAssignment(id, { ...details, grade: { grade: 17.5, maxGrade: 20 } })).toMatchObject({ status: 'graded', grade: 17.5, maxGrade: 20 })
    await expect(assignments.updateAssignment(id, { ...details, grade: { grade: 21, maxGrade: 20 } })).rejects.toThrow('A grade is from 0 to “Out of”')
    const cleared = await assignments.updateAssignment(id, { ...details, grade: null })
    expect(cleared.status).toBe('submitted')
    expect(cleared).not.toHaveProperty('grade')
    const reopened = await assignments.updateAssignmentStatus(id, 'in_progress')
    expect(reopened.submittedAt).toBeUndefined()
    expect((await assignments.updateAssignmentStatus(id, 'submitted')).submittedAt).toEqual(expect.any(String))
    await assignments.deleteAssignment(id)
    expect((await assignments.getAssignments()).some((item) => item.id === id)).toBe(false)
  })

  it('an edit keeps a priority that differs from the complexity (Lab 6: medium complexity, high priority)', async () => {
    const lab = mock.assignments.find((item) => item.title.startsWith('Lab 6'))!
    expect(lab).toMatchObject({ complexity: 'medium', priority: 'high' })
    const { title, description, type, dueDate, estimatedHours, weight } = lab
    const details = { courseId: seedId(lab.courseId), title, description, type, dueDate, estimatedHours, weight }
    expect(await assignments.updateAssignment(seedId(lab.id), { ...details, complexity: 'medium', title: 'Lab 6b' })).toMatchObject({ title: 'Lab 6b', priority: 'high' })
    // Changing the complexity doesn't move the priority either
    expect(await assignments.updateAssignment(seedId(lab.id), { ...details, complexity: 'low' })).toMatchObject({ complexity: 'low', priority: 'high' })
    // Saving a project unchanged (the next test still expects it as seeded)
    const project = mock.projects.find((item) => item.priority !== item.complexity)!
    const { title: projectTitle, description: projectDescription, dueDate: projectDue, complexity, estimatedHours: hours, weight: projectWeight } = project
    const edited = await projects.updateProject(seedId(project.id), {
      courseId: seedId(project.courseId), title: projectTitle, description: projectDescription, dueDate: projectDue, complexity, estimatedHours: hours, weight: projectWeight,
    })
    expect(edited).toEqual(seeded.project(project))
  })

  it('a project keeps its milestones and teammates through an edit, a grade and clearing it', async () => {
    const project = mock.projects.find((item) => item.milestones.length > 0 && item.teamMembers.length > 0)!
    const id = seedId(project.id)
    const { title, description, dueDate, complexity, estimatedHours, weight } = project
    const details = { courseId: seedId(project.courseId), title, description, dueDate, complexity, estimatedHours, weight }
    const saved = seeded.project(project) // the priority too: an edit keeps it
    expect(await projects.updateProject(id, { ...details, grade: { grade: 45, maxGrade: 50 } })).toEqual({ ...saved, status: 'graded', grade: 45, maxGrade: 50 })
    await expect(projects.updateProjectStatus(id, 'in_progress')).rejects.toThrow('Clear the grade to change the status.')
    expect(await projects.updateProject(id, { ...details, grade: null })).toEqual({ ...saved, status: 'submitted', maxGrade: 50 })
  })

  it('an exam: its coverage, its grade and its details', async () => {
    const upcoming = mock.exams.find((item) => item.grade === undefined)!
    expect((await exams.setExamCoverage(seedId(upcoming.id), { fromWeek: 2, toWeek: 6 })).coverage).toEqual({ fromWeek: 2, toWeek: 6 })
    expect(await exams.setExamCoverage(seedId(upcoming.id), null)).not.toHaveProperty('coverage')
    await expect(exams.setExamCoverage(seedId(upcoming.id), { fromWeek: 6, toWeek: 2 })).rejects.toThrow('The last week must not be before the first')

    const quiz = mock.exams.find((item) => item.grade !== undefined)!
    const { id: _id, grade: _grade, maxGrade: _max, coverage: _coverage, ...fields } = quiz
    const details = { ...fields, courseId: seedId(quiz.courseId) }
    expect(await exams.updateExam(seedId(quiz.id), { ...details, location: 'Elsewhere' })).toMatchObject({ location: 'Elsewhere', grade: quiz.grade })
    expect(await exams.updateExam(seedId(quiz.id), { ...details, grade: null })).not.toHaveProperty('grade')
    expect(await exams.updateExam(seedId(quiz.id), { ...details, grade: { grade: 18, maxGrade: 20 } })).toMatchObject({ grade: 18, maxGrade: 20 })
    await exams.deleteExam(seedId(quiz.id))
    expect((await exams.getExams()).some((item) => item.id === seedId(quiz.id))).toBe(false)
  })
})

describe('a new student adds, edits and deletes their own work', () => {
  let courseId = ''
  beforeAll(async () => {
    await signInAs(owner!.email, owner!.password)
    courseId = (await courses.createCourse({ code: 'CS101', title: 'Intro', instructor: '', credits: 3, color: 'sky', description: '', meetings: [] })).id
  })

  it('starts with nothing', async () => {
    expect(await assignments.getAssignments()).toEqual([])
    expect(await projects.getProjects()).toEqual([])
    expect(await exams.getExams()).toEqual([])
    expect(await progress.getStudyProgress()).toEqual([])
    expect(await progress.getStudyProgressByCourse(courseId)).toBeUndefined()
  })

  it('an assignment: added like the mock adds one, edited, submitted, deleted', async () => {
    const input: NewAssignmentInput = {
      courseId, title: 'Lab 1', description: 'Loops', type: 'lab', dueDate: '2026-12-20T10:00:00.000Z', complexity: 'high', estimatedHours: 3,
    }
    const added = await assignments.createAssignment(input)
    expect(added).toEqual({
      ...input, id: expect.stringMatching(/^[0-9a-f-]{36}$/), assignedDate: expect.any(String), status: 'not_started',
      priority: 'high', weight: 0, maxGrade: 100,
    })
    const edited = await assignments.updateAssignment(added.id, { ...input, title: 'Lab 1: loops', complexity: 'low', estimatedHours: undefined })
    expect(edited).toMatchObject({ title: 'Lab 1: loops', complexity: 'low', priority: 'high', estimatedHours: 0 }) // the priority stays
    expect((await assignments.updateAssignmentStatus(added.id, 'submitted')).status).toBe('submitted')
    expect(await assignments.getAssignmentsByCourse(courseId)).toHaveLength(1)
    await assignments.deleteAssignment(added.id)
    expect(await assignments.getAssignments()).toEqual([])
    await expect(assignments.deleteAssignment(added.id)).rejects.toThrow(`Assignment ${added.id} not found`)
  })

  it('a project: starts individual with no milestones; status and details change; deleted', async () => {
    const project = await projects.createProject({ courseId, title: 'Game', description: '', dueDate: '2027-01-15T10:00:00.000Z', complexity: 'medium', weight: 30 })
    expect(project).toMatchObject({ status: 'not_started', teamMembers: [], milestones: [], weight: 30, estimatedHours: 0 })
    expect((await projects.updateProjectStatus(project.id, 'in_progress')).status).toBe('in_progress')
    expect((await projects.updateProject(project.id, { courseId, title: 'Game v2', description: 'd', dueDate: project.dueDate, complexity: 'high' })).priority).toBe('medium') // set when added; an edit keeps it
    await projects.deleteProject(project.id)
    expect(await projects.getProjects()).toEqual([])
  })

  it('an exam: added, edited, its coverage set, deleted', async () => {
    const exam = await exams.createExam({ courseId, title: 'Quiz 1', type: 'quiz', date: '2026-12-22T07:00:00.000Z', durationMinutes: 30, location: '', topics: ['Loops'] })
    expect(exam).toEqual({
      id: expect.any(String), courseId, title: 'Quiz 1', type: 'quiz', date: '2026-12-22T07:00:00.000Z', durationMinutes: 30,
      location: '', topics: ['Loops'], weight: 0, maxGrade: 100,
    })
    expect((await exams.updateExam(exam.id, { courseId, title: 'Quiz 1', type: 'quiz', date: exam.date, durationMinutes: 45, location: 'B2', topics: [] })).durationMinutes).toBe(45)
    expect((await exams.setExamCoverage(exam.id, { fromWeek: 3 })).coverage).toEqual({ fromWeek: 3 })
    await exams.deleteExam(exam.id)
    expect(await exams.getExams()).toEqual([])
  })

  it('another student sees none of it and can’t change it', async () => {
    const assignment = await assignments.createAssignment({ courseId, title: 'Mine', description: '', type: 'homework', dueDate: '2026-12-20T10:00:00.000Z', complexity: 'medium' })
    await signInAs(other!.email, other!.password)
    try {
      expect(await assignments.getAssignments()).toEqual([])
      await expect(assignments.updateAssignmentStatus(assignment.id, 'submitted')).rejects.toThrow('not found')
      const direct = await supabase().from('assignments').update({ title: 'Taken' }).eq('id', assignment.id).select('id')
      expect(direct.data).toEqual([])
      // Not even into their own account: the course belongs to someone else
      const planted = await supabase().from('assignments').insert({ course_id: courseId, title: 'Planted', type: 'lab', due_date: '2026-12-20T10:00:00Z' })
      expect(planted.error).not.toBeNull()
    } finally {
      await signInAs(owner!.email, owner!.password)
    }
    expect(psql(`select title from public.assignments where id = '${assignment.id}'`)).toBe('Mine')
  })
})
