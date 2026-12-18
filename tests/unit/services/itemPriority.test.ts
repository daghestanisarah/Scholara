/**
 * Priority in the mock services: a new assignment or project gets its complexity as its priority
 * (the form has no priority field); an edit keeps the stored priority.
 */
import { describe, expect, it } from 'vitest'
import { createAssignment, deleteAssignment, getAssignments, updateAssignment, type NewAssignmentInput } from '@/services/assignmentService'
import { createProject, deleteProject, getProjects, updateProject } from '@/services/projectService'
import type { Assignment, Project } from '@/types'
import { at } from '../factories'

function assignmentDetails({ courseId, title, description, type, dueDate, complexity, estimatedHours, weight }: Assignment): NewAssignmentInput {
  return { courseId, title, description, type, dueDate, complexity, estimatedHours, weight }
}

function projectDetails({ courseId, title, description, dueDate, complexity, estimatedHours, weight }: Project) {
  return { courseId, title, description, dueDate, complexity, estimatedHours, weight }
}

describe('priority in the mock services', () => {
  it('an edit keeps a demo assignment’s priority (Lab 6: medium complexity, high priority)', async () => {
    const lab = (await getAssignments()).find((item) => item.id === 'asg-cs301-2')!
    expect(lab).toMatchObject({ complexity: 'medium', priority: 'high' })
    expect(await updateAssignment(lab.id, { ...assignmentDetails(lab), title: 'Lab 6b' })).toMatchObject({ title: 'Lab 6b', priority: 'high' })
    // A changed complexity doesn't move it either
    expect(await updateAssignment(lab.id, { ...assignmentDetails(lab), complexity: 'low' })).toMatchObject({ complexity: 'low', priority: 'high' })
  })

  it('an edit keeps a demo project’s priority', async () => {
    const project = (await getProjects()).find((item) => item.priority !== item.complexity)!
    const { priority } = project
    expect(await updateProject(project.id, { ...projectDetails(project), title: 'Renamed' })).toMatchObject({ title: 'Renamed', priority })
  })

  it('a new item still gets its complexity as its priority, and keeps it through an edit', async () => {
    const input: NewAssignmentInput = { courseId: 'course-cs301', title: 'Lab 10', description: '', type: 'lab', dueDate: at(2026, 12, 20, 23, 59), complexity: 'high' }
    const added = await createAssignment(input)
    expect(added.priority).toBe('high')
    expect((await updateAssignment(added.id, { ...input, complexity: 'low' })).priority).toBe('high')
    await deleteAssignment(added.id)

    const project = await createProject({ courseId: 'course-cs301', title: 'Heap visualiser', description: '', dueDate: at(2027, 1, 10, 23, 59), complexity: 'low' })
    expect(project.priority).toBe('low')
    expect((await updateProject(project.id, { ...projectDetails(project), complexity: 'medium' })).priority).toBe('low')
    await deleteProject(project.id)
  })
})
