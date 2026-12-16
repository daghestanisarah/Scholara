/** The "something was saved" signal (D-060) that keeps the search index current. */
import { describe, expect, it, vi } from 'vitest'
import { announceWrites, notifyDataChange, onDataChange } from '@/services/dataChanges'

describe('announceWrites', () => {
  const service = {
    read: vi.fn(async () => 'data'),
    save: vi.fn(async (value: number) => value * 2),
    fail: vi.fn(async () => {
      throw new Error('nope')
    }),
  }
  const announced = announceWrites(service, ['save', 'fail'])

  it('announces a write once it succeeds, with its result passed through', async () => {
    const listener = vi.fn()
    const stop = onDataChange(listener)
    expect(await announced.save(21)).toBe(42)
    expect(service.save).toHaveBeenCalledWith(21)
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
  })

  it('says nothing for reads and for failed writes', async () => {
    const listener = vi.fn()
    const stop = onDataChange(listener)
    expect(await announced.read()).toBe('data')
    await expect(announced.fail()).rejects.toThrow('nope')
    expect(listener).not.toHaveBeenCalled()
    stop()
  })

  it('stops calling a listener once it unsubscribes', () => {
    const listener = vi.fn()
    onDataChange(listener)()
    notifyDataChange()
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('the services announce their writes', () => {
  it('adding an assignment in mock mode announces a change', async () => {
    const { createAssignment } = await import('@/services/assignmentService')
    const { getCourses } = await import('@/services/courseService')
    const listener = vi.fn()
    const stop = onDataChange(listener)
    const [course] = await getCourses()
    expect(listener).not.toHaveBeenCalled()
    await createAssignment({
      courseId: course!.id, title: 'Quiz prep', description: '', type: 'quiz', dueDate: '2026-12-20T10:00:00.000Z', complexity: 'low',
    })
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
  })
})
