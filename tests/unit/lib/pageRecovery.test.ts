import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW } from '../../now'

const now = NOW.getTime()

/** Each test gets a fresh module ("a page has loaded" is remembered per tab). */
async function fresh() {
  vi.resetModules()
  return import('@/lib/pageRecovery')
}

let module: Awaited<ReturnType<typeof fresh>>
let stored: Map<string, string>
const reload = vi.fn()
const fetchMock = vi.fn()

beforeEach(async () => {
  stored = new Map()
  reload.mockReset()
  fetchMock.mockReset().mockResolvedValue({ ok: true })
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('window', {
    sessionStorage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) },
    location: { reload },
  })
  module = await fresh()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.setSystemTime(NOW)
})

const failure = new TypeError('Failed to fetch dynamically imported module: https://x.dev/assets/a.js')

// The errors of `import()` were read from Chromium 160, Firefox 162 and WebKit 27 (2026-12-17); the others
// are older or console wordings
describe('recognising a page file that couldn’t be loaded', () => {
  it.each([
    ['Chrome, also for HTML instead of JavaScript', 'Failed to fetch dynamically imported module: https://x.dev/assets/PlannerPage-a1.js'],
    ['Firefox, also for HTML', 'error loading dynamically imported module: https://x.dev/assets/PlannerPage-a1.js'],
    ['Safari', 'Importing a module script failed.'],
    ['Safari, HTML', "'text/html' is not a valid JavaScript MIME type."],
    ['Safari, HTML (WebKit 27)', "'text/html' is not a valid JavaScript MIME type for module script 'https://x.dev/assets/a.js'."],
    ['Chrome, HTML', 'Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of "text/html".'],
    ['Chrome, HTML (newer wording)', 'Failed to load module script: Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of "text/html".'],
    ['Firefox, HTML', 'Loading module from “https://x.dev/assets/a.js” was blocked because of a disallowed MIME type (“text/html”).'],
    ['a stylesheet (Vite)', 'Unable to preload CSS for /assets/index-a1.css'],
  ])('%s', (_, message) => {
    expect(module.isLoadFailure(new TypeError(message))).toBe(true)
  })

  it('a crash in the page’s code and a failed data request are something else', () => {
    expect(module.isLoadFailure(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false)
    expect(module.isLoadFailure(new TypeError('Failed to fetch'))).toBe(false)
    expect(module.isLoadFailure(undefined)).toBe(false)
  })
})

describe('the reload guard', () => {
  const tab = { documentStart: now - 60 * 60_000, pageLoaded: true }

  it('allows one reload, and the next only after more than 10 seconds', () => {
    expect(module.claimAutoReload({ ...tab, now })).toBe(true)
    expect(module.claimAutoReload({ ...tab, now: now + 1 })).toBe(false)
    expect(module.claimAutoReload({ ...tab, now: now + 10_000 })).toBe(false)
    expect(module.claimAutoReload({ ...tab, now: now + 10_001 })).toBe(true)
  })

  it('a slow connection can’t loop: the reloaded page doesn’t reload before a page has loaded', () => {
    expect(module.claimAutoReload({ ...tab, now })).toBe(true)
    const reloaded = { documentStart: now + 200, now: now + 30_000 }
    expect(module.claimAutoReload({ ...reloaded, pageLoaded: false })).toBe(false)
    expect(module.claimAutoReload({ ...reloaded, pageLoaded: true })).toBe(true)
  })

  it('without sessionStorage there is no automatic reload, and no error', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('window', { sessionStorage: { getItem: () => null, setItem: blocked } })
    expect(module.claimAutoReload({ ...tab, now })).toBe(false)
    vi.stubGlobal('window', { get sessionStorage() { return blocked() } })
    expect(module.claimAutoReload({ ...tab, now })).toBe(false)
  })
})

describe('recovering', () => {
  const recover = (unsaved = false, cancelled = () => false) => module.recoverPageLoad(new module.PageLoadError(failure, unsaved), cancelled)

  it('reloads once; if it fails again, the screen says Scholara was updated', async () => {
    expect(await recover()).toBe('reloading')
    expect(reload).toHaveBeenCalledTimes(1)
    vi.setSystemTime(now + 5_000)
    expect(await recover()).toBe('updated')
    expect(reload).toHaveBeenCalledTimes(1)
    expect(module.ERROR_TEXT.updated).toBe('Scholara was just updated. Reload to get the latest version.')
  })

  it('with unsaved changes the student decides', async () => {
    expect(await recover(true)).toBe('updated')
    expect(reload).not.toHaveBeenCalled()
    expect(stored.size).toBe(0)
  })

  it('without a connection it doesn’t reload', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await recover()).toBe('offline')
    expect(reload).not.toHaveBeenCalled()
  })

  it('does nothing when the student has gone to another page', async () => {
    expect(await recover(false, () => true)).toBeNull()
    expect(reload).not.toHaveBeenCalled()
    expect(stored.size).toBe(0)
  })

  it('asks our own address, past the cache, for 4 seconds at most', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    await recover()
    expect(fetchMock).toHaveBeenCalledWith('/', { cache: 'no-store', signal: expect.any(AbortSignal) })
    expect(timeout).toHaveBeenCalledWith(4_000)
    timeout.mockRestore()
  })
})
