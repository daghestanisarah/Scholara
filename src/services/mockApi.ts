import type { GradeInput, TaskStatus } from '@/types'

/** Simulated network delay so the UI can show realistic loading states. */
const MOCK_DELAY_MS = 200

/**
 * Returns a deep copy of mock data after a short delay, like an API call.
 * The copy means UI code can never accidentally mutate the shared mock arrays.
 * When the backend exists, services will call `fetch` instead of this.
 */
export function mockResponse<T>(data: T, delayMs = MOCK_DELAY_MS): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(structuredClone(data)), delayMs)
  })
}

/**
 * Next readable ID for a new mock record, following the existing pattern:
 * `nextMockId('asg-cs301', ids)` → "asg-cs301-4" when "asg-cs301-1…3" exist.
 * (A real backend will generate IDs itself.)
 */
export function nextMockId(prefix: string, existingIds: string[]): string {
  const used = existingIds
    .filter((id) => id.startsWith(`${prefix}-`))
    .map((id) => Number(id.slice(prefix.length + 1)))
    .filter(Number.isInteger)
  return `${prefix}-${Math.max(0, ...used) + 1}`
}

/** "course-cs301" → "cs301", used to build readable child IDs. */
export function courseIdSlug(courseId: string): string {
  return courseId.replace(/^course-/, '')
}

/** Finds a mock record by id, or returns an Error saying it isn't there. */
export function findMockItem<T extends { id: string }>(items: T[], id: string, what: string): T | Error {
  return items.find((candidate) => candidate.id === id) ?? new Error(`${what} ${id} not found`)
}

/**
 * Saves the grade part of an edit on a mock record (D-066): `undefined` leaves it as it is, a grade
 * sets it (an assignment or project becomes "graded"), `null` clears it ("graded" → "submitted").
 */
export function applyMockGrade(item: { grade?: number; maxGrade: number; status?: TaskStatus }, input: GradeInput | null | undefined) {
  if (input) {
    item.grade = input.grade
    item.maxGrade = input.maxGrade
    if (item.status) item.status = 'graded'
  } else if (input === null) {
    delete item.grade
    if (item.status === 'graded') item.status = 'submitted'
  }
}
