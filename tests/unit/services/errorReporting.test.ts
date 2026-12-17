import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const send = vi.fn(async () => {})
vi.mock('@/services/supabase/errorReporting', () => ({ supabaseSendReport: send }))

const info = vi.spyOn(console, 'info').mockImplementation(() => {})
const listeners = new Map<string, (event: unknown) => void>()
const location = { pathname: '/courses/course-cs301' }

async function load(source: 'mock' | 'supabase', signedIn = true) {
  vi.resetModules()
  vi.stubEnv('VITE_DATA_SOURCE', source)
  const { setAuthState } = await import('@/hooks/useAuth')
  setAuthState(signedIn ? { status: 'signed_in', userId: 'a' } : { status: 'signed_out', userId: null })
  return import('@/services/errorReporting')
}

beforeEach(() => {
  send.mockClear()
  info.mockClear()
  listeners.clear()
  location.pathname = '/courses/course-cs301'
  vi.stubGlobal('window', { location, addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener) })
  vi.stubGlobal('document', { querySelector: () => ({ getAttribute: () => 'commit-1' }) })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('supabase mode sends the cleaned report with the version', async () => {
  const { reportError } = await load('supabase')
  reportError(new Error('No lina@example.com'), 'render')
  expect(send).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ kind: 'render', message: 'Error: No [email]', route: '/courses/:courseId', appVersion: 'commit-1' }),
  )
})

it('sends the same message on the same route once', async () => {
  const { reportError } = await load('supabase')
  reportError(new Error('boom'), 'render')
  reportError(new Error('boom'), 'unhandled')
  location.pathname = '/courses/course-cs315' // another course, the same route
  reportError(new Error('boom'), 'render')
  expect(send).toHaveBeenCalledTimes(1)
  reportError(new Error('other'), 'render')
  location.pathname = '/planner'
  reportError(new Error('boom'), 'render')
  expect(send).toHaveBeenCalledTimes(3)
})

it('mock mode only writes to the console', async () => {
  const { reportError } = await load('mock')
  reportError(new Error('boom'), 'render')
  expect(send).not.toHaveBeenCalled()
  expect(info).toHaveBeenCalledTimes(1)
})

it('sends nothing while signed out, and nothing from browser extensions', async () => {
  const signedOut = await load('supabase', false)
  signedOut.reportError(new Error('boom'), 'render')
  const signedIn = await load('supabase')
  signedIn.reportError(Object.assign(new Error('x'), { stack: 'at moz-extension://abc/a.js' }), 'unhandled')
  expect(send).not.toHaveBeenCalled()
})

it('never throws, even when the report or the sending fails', async () => {
  const { reportError } = await load('supabase')
  send.mockRejectedValueOnce(new Error('offline'))
  expect(() => reportError(new Error('boom'), 'render')).not.toThrow()
  const hostile = { get message() { throw new Error('getter') } }
  expect(() => reportError(hostile, 'promise')).not.toThrow()
  vi.stubGlobal('document', undefined)
  expect(() => reportError(new Error('another'), 'render')).not.toThrow()
})

it('reports what no page caught, without browser noise', async () => {
  const { startErrorReporting } = await load('supabase')
  startErrorReporting()
  listeners.get('error')?.({ error: null, message: 'ResizeObserver loop completed with undelivered notifications.' })
  expect(send).not.toHaveBeenCalled()
  listeners.get('error')?.({ error: new Error('one') })
  listeners.get('unhandledrejection')?.({ reason: new Error('two') })
  expect(send.mock.calls.map(([report]: unknown[]) => (report as { kind: string }).kind)).toEqual(['unhandled', 'promise'])
})
