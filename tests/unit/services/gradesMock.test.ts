/** Grades in the mock services (D-066): the student enters, changes and clears them, and graded work isn't locked. */
import { describe, expect, it } from 'vitest'
import { mockAssignments } from '@/data/mock/assignments'
import { mockExams } from '@/data/mock/exams'
import { mockProjects } from '@/data/mock/projects'
import { GRADED_STATUS_FOLLOWS_GRADE } from '@/lib/studentItems'
import { createAssignment, deleteAssignment, getAssignments, updateAssignment, updateAssignmentStatus, type NewAssignmentInput } from '@/services/assignmentService'
import { getExams, updateExam } from '@/services/examService'
import { getProjects, updateProject } from '@/services/projectService'
import { at } from '../factories'

const lab: NewAssignmentInput = { courseId: 'course-cs301', title: 'Lab 9', description: '', type: 'lab', dueDate: at(2026, 12, 8, 23, 59), complexity: 'low' }

describe('grades in the mock services', () => {
  it('a grade sets "graded"; clearing it sets "submitted"; then the status is free again', async () => {
    const { id } = await createAssignment(lab)
    expect(await updateAssignment(id, { ...lab, grade: { grade: 17.5, maxGrade: 20 } })).toMatchObject({ status: 'graded', grade: 17.5, maxGrade: 20 })
    await expect(updateAssignmentStatus(id, 'in_progress')).rejects.toThrow(GRADED_STATUS_FOLLOWS_GRADE)
    // The details can change without touching the grade
    expect(await updateAssignment(id, { ...lab, title: 'Lab 9b' })).toMatchObject({ title: 'Lab 9b', status: 'graded', grade: 17.5 })
    const cleared = await updateAssignment(id, { ...lab, grade: null })
    expect(cleared.status).toBe('submitted')
    expect(cleared).not.toHaveProperty('grade')
    expect((await updateAssignmentStatus(id, 'in_progress')).status).toBe('in_progress')
    // No grade to clear: the status stays
    expect((await updateAssignment(id, { ...lab, grade: null })).status).toBe('in_progress')
    await deleteAssignment(id)
  })

  it('refuses a grade above "out of", below 0 or out of 0, and changes nothing', async () => {
    const before = (await getAssignments())[0]!
    for (const grade of [{ grade: 21, maxGrade: 20 }, { grade: -1, maxGrade: 20 }, { grade: 0, maxGrade: 0 }]) {
      await expect(updateAssignment(before.id, { ...lab, grade })).rejects.toThrow()
    }
    expect((await getAssignments())[0]).toEqual(before)
  })

  it('a project keeps its milestones and teammates when it is graded', async () => {
    const before = (await getProjects())[0]!
    const { courseId, title, description, dueDate, complexity, estimatedHours, weight } = before
    const graded = await updateProject(before.id, { courseId, title, description, dueDate, complexity, estimatedHours, weight, grade: { grade: 45, maxGrade: 50 } })
    expect(graded).toEqual({ ...before, priority: complexity, status: 'graded', grade: 45, maxGrade: 50 })
  })

  it('an exam takes a grade and loses it, without a status', async () => {
    const before = (await getExams()).find((item) => item.grade !== undefined)!
    const { id, grade: _grade, maxGrade: _max, coverage: _coverage, ...details } = before
    expect(await updateExam(id, { ...details, grade: { grade: 19, maxGrade: 20 } })).toMatchObject({ grade: 19 })
    const cleared = await updateExam(id, { ...details, grade: null })
    expect(cleared).not.toHaveProperty('grade')
    expect(cleared).not.toHaveProperty('status')
  })

  it('graded demo work can be deleted', async () => {
    const graded = (await getAssignments()).find((item) => item.status === 'graded')!
    await deleteAssignment(graded.id)
    expect((await getAssignments()).some((item) => item.id === graded.id)).toBe(false)
  })

  it('the demo data follows the rule the database checks: a grade exactly when "graded", at most "out of"', () => {
    for (const item of [...mockAssignments, ...mockProjects]) expect(item.grade !== undefined, item.title).toBe(item.status === 'graded')
    for (const item of [...mockAssignments, ...mockProjects, ...mockExams]) expect(item.grade ?? 0, item.title).toBeLessThanOrEqual(item.maxGrade)
  })
})
