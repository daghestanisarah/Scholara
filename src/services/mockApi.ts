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
