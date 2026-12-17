import { describe, expect, it } from 'vitest'
import { buildErrorReport, isExtensionError, REPORT_LIMITS, routePattern, scrubText } from '@/lib/errorReport'

const context = { pathname: '/courses/course-cs301', appVersion: 'abc123', userAgent: 'Test browser' }

describe('cleaning an error’s text (D-065)', () => {
  it.each([
    ['emails', 'No account for lina.haddad+uni@student.example.edu!', 'No account for [email]!'],
    ['encoded emails', 'GET /user/lina%40example.com failed', 'GET /user/[email] failed'],
    ['a session token', 'Bad token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.abc_DEF-123', 'Bad token [token]'],
    ['bearer tokens', 'Authorization: Bearer abc.def', 'Authorization: Bearer [token]'],
    ['named secrets', 'refresh_token=x7Yz password: "hunter2"', 'refresh_token=[removed] password: "[removed]"'],
    ['other long codes', 'Key sb_4f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c', 'Key [token]'],
    ['ids', 'Course 3f2b8a10-1c2d-4e5f-8a9b-0c1d2e3f4a5b not found', 'Course [id] not found'],
    ['query strings and hashes', 'Failed at https://x.dev/materials?material=my-notes#top', 'Failed at https://x.dev/materials'],
    ['relative query strings', 'No route /assignments?q=my+essay&tab=all', 'No route /assignments'],
    ['file names we quote', '“My diary “2026”.pdf” doesn’t look like a real PDF file.', '“[text]” doesn’t look like a real PDF file.'],
    ['sentences in quotes', 'Bad value "I feel stuck in Algorithms"', 'Bad value "[text]"'],
    ['sentences in single quotes', "Bad value 'Help me with heaps'.", "Bad value '[text]'."],
    ['JSON errors (Chrome)', 'Unexpected token \'H\', "Hello\nmy "notes" a"... is not valid JSON', 'Unexpected token in JSON'],
    ['JSON errors (Chrome, whole text)', '"Hello" is not valid JSON', 'Not valid JSON'],
    ['JSON errors (Safari)', 'JSON Parse error: Unexpected identifier "Hello"', 'JSON Parse error'],
    ['database values', 'Key (code)=(CS301) already exists', 'Key (code)=([removed]) already exists'],
  ])('removes %s', (_, input, expected) => {
    expect(scrubText(input)).toBe(expected)
  })

  it.each([
    "Cannot read properties of undefined (reading 'map')",
    'duplicate key value violates unique constraint "courses_user_id_code_key"',
    'at Page (https://scholara.example/assets/notificationSettingsService-D3adB33f.js:1:2345)',
    'render@https://scholara.example/assets/index-D3adB33f.js:1:2345', // Firefox and Safari
  ])('keeps what is useful: %s', (text) => {
    expect(scrubText(text)).toBe(text)
  })
})

describe('the route', () => {
  it('is the pattern, never the address', () => {
    expect(routePattern('/courses/course-cs301')).toBe('/courses/:courseId')
    expect(routePattern('/courses')).toBe('/courses')
    expect(routePattern('/calendar/import')).toBe('/calendar/import')
    expect(routePattern('/')).toBe('/')
    expect(routePattern('/lina@example.com')).toBe('(unknown)')
  })
})

describe('a report', () => {
  it('has the cleaned message and stack, the route pattern and the version', () => {
    const error = new TypeError('Failed for "my secret\nnotes" of lina@example.com')
    const report = buildErrorReport(error, 'render', context)
    expect(report).toMatchObject({ kind: 'render', route: '/courses/:courseId', appVersion: 'abc123', userAgent: 'Test browser' })
    expect(report.message).toMatch(/^TypeError: Failed for/)
    expect(`${report.message}${report.stack}`).not.toContain('lina@example.com')
    expect(report.stack).toContain('errorReport.test.ts')
  })

  it('is cut to the limits after cleaning, so no half email is left at the cut', () => {
    const error = new Error(`${'x '.repeat(242)}lina.haddad@example.com ${'y '.repeat(5000)}`)
    const report = buildErrorReport(error, 'unhandled', { ...context, userAgent: 'u'.repeat(900) })
    expect(report.message).toHaveLength(REPORT_LIMITS.message)
    expect(report.message).not.toContain('lina')
    expect(report.stack?.length).toBeLessThanOrEqual(REPORT_LIMITS.stack)
    expect(report.userAgent).toHaveLength(REPORT_LIMITS.userAgent)
  })

  it('never reads out a thrown object, and understands strings and database errors', () => {
    expect(buildErrorReport({ title: 'My essay' }, 'promise', context).message).toBe('Thrown value of type object')
    expect(buildErrorReport(undefined, 'promise', context).message).toBe('Thrown value of type undefined')
    expect(buildErrorReport('plain', 'promise', context).message).toBe('plain')
    expect(buildErrorReport({ message: 'permission denied', code: '42501' }, 'promise', context).message).toBe('Error: permission denied')
  })
})

it('recognises errors of browser extensions', () => {
  const error = new Error('x')
  expect(isExtensionError(error)).toBe(false)
  error.stack = 'Error: x\n at chrome-extension://abcdef/content.js:1:1'
  expect(isExtensionError(error)).toBe(true)
})
