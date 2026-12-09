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

/**
 * Finds an item the student may edit or delete (D-030): it must exist, be added by the
 * student (not synced from Moodle) and not be graded. Returns the item, or an Error saying why not.
 * (A real backend will check the same rules.)
 */
export function findStudentItem<T extends { id: string; source: 'moodle' | 'student' }>(
  items: T[],
  id: string,
  what: string,
  isGraded: (item: T) => boolean,
): T | Error {
  const item = items.find((candidate) => candidate.id === id)
  if (!item) return new Error(`${what} ${id} not found`)
  if (item.source === 'moodle') return new Error(`This ${what.toLowerCase()} comes from Moodle, so it can’t be edited or deleted here.`)
  if (isGraded(item)) return new Error(`This ${what.toLowerCase()} has been graded, so it can’t be edited or deleted.`)
  return item
}
