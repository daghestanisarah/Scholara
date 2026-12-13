import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { safeRedirectPath } from '@/lib/authRedirect'

// The unit tests run in Node: give the helper the browser origin it reads
beforeAll(() => vi.stubGlobal('window', { location: { origin: 'http://localhost:5173' } }))
afterAll(() => vi.unstubAllGlobals())

describe('safeRedirectPath', () => {
  it.each([
    ['/planner', '/planner'],
    ['/planner?week=2026-12-07', '/planner?week=2026-12-07'],
    ['/settings#notifications', '/settings#notifications'],
    ['/assignments?item=assignment-a1&tab=exams', '/assignments?item=assignment-a1&tab=exams'],
  ])('keeps the same-app path %s', (value, expected) => {
    expect(safeRedirectPath(value)).toBe(expected)
  })

  it.each([
    [null], [undefined], [''], ['planner'], ['//evil.com'], ['/\\evil.com'], ['https://evil.com/'], ['javascript:alert(1)'],
    ['/\t/evil.com'], ['/\n/evil.com'], ['/\u007f/evil.com'],
    ['/login'], ['/signup'], ['/forgot-password'], ['/login?redirect=/planner'],
  ])('falls back to the Overview for %j', (value) => {
    expect(safeRedirectPath(value)).toBe('/')
  })
})
