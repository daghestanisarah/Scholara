import { beforeEach, describe, expect, it, vi } from 'vitest'

/** The shared sign-in store (`hooks/useAuth`), outside React: each test gets a fresh module. */
async function freshStore() {
  vi.resetModules()
  return import('@/hooks/useAuth')
}

describe('auth store (D-031, D-058)', () => {
  let store: Awaited<ReturnType<typeof freshStore>>
  beforeEach(async () => {
    store = await freshStore()
  })

  it('is loading until the data source has said whether there is a session', () => {
    expect(store.getAuthState()).toEqual({ status: 'loading', userId: null, signedOutByUser: false, passwordRecovery: false })
    store.setAuthState({ status: 'signed_out', userId: null })
    expect(store.getAuthState().status).toBe('signed_out')
  })

  it('resets the shared stores when the account signs out or changes, not on a refresh of the same one', () => {
    const reset = vi.fn()
    store.onAccountChange(reset)
    store.setAuthState({ status: 'signed_in', userId: 'a' }) // from loading: nothing to clear
    expect(reset).not.toHaveBeenCalled()
    store.setAuthState({ status: 'signed_in', userId: 'a' }) // token refreshed
    expect(reset).not.toHaveBeenCalled()
    store.setAuthState({ status: 'signed_in', userId: 'b' }) // another account (e.g. another tab)
    expect(reset).toHaveBeenCalledTimes(1)
    store.setAuthState({ status: 'signed_out', userId: null, signedOutByUser: true })
    expect(reset).toHaveBeenCalledTimes(2)
    expect(store.getAuthState()).toMatchObject({ status: 'signed_out', userId: null, signedOutByUser: true })
  })

  it('the reset runs after the new state is set, so a reload sees the new account', () => {
    const seen: (string | null)[] = []
    store.onAccountChange(() => seen.push(store.getAuthState().userId))
    store.setAuthState({ status: 'signed_in', userId: 'a' })
    store.setAuthState({ status: 'signed_in', userId: 'b' })
    expect(seen).toEqual(['b'])
  })

  it('keeps the password-recovery flag for the same account until it is cleared', () => {
    store.setAuthState({ status: 'signed_in', userId: 'a', passwordRecovery: true })
    store.setAuthState({ status: 'signed_in', userId: 'a' }) // e.g. INITIAL_SESSION after PASSWORD_RECOVERY
    expect(store.getAuthState().passwordRecovery).toBe(true)
    store.setAuthState({ status: 'signed_in', userId: 'a', passwordRecovery: false }) // password saved
    expect(store.getAuthState().passwordRecovery).toBe(false)
    store.setAuthState({ status: 'signed_in', userId: 'a', passwordRecovery: true })
    store.setAuthState({ status: 'signed_in', userId: 'b' })
    expect(store.getAuthState().passwordRecovery).toBe(false)
  })

  it('an unregistered reset no longer runs', () => {
    const reset = vi.fn()
    const unregister = store.onAccountChange(reset)
    unregister()
    store.setAuthState({ status: 'signed_in', userId: 'a' })
    store.setAuthState({ status: 'signed_out', userId: null })
    expect(reset).not.toHaveBeenCalled()
  })
})
