import { beforeAll, vi } from 'vitest'
import { NOW } from '../now'

/**
 * Only Date is faked (timers stay real), so mock data built from `new Date()` when a module loads
 * (data/mock/dateHelpers.ts) is relative to the frozen NOW. Functions that take `now` get it passed.
 */
vi.useFakeTimers({ toFake: ['Date'] })
vi.setSystemTime(NOW)

beforeAll(() => {
  vi.setSystemTime(NOW)
})
