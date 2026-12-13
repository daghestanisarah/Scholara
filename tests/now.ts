/**
 * The frozen "now" for every test (unit and e2e): Wednesday 9 December 2026, 09:00 in Amman (UTC+3).
 * The app's mock data is relative to now, so freezing it makes every result stable.
 * Override with TEST_NOW (an ISO time, e.g. "2027-03-17T09:00:00+03:00") to prove nothing depends on
 * the real date. Pick a Wednesday morning: some tests need days left in the week.
 */
export const TIME_ZONE = 'Asia/Amman'

export const NOW = new Date(process.env.TEST_NOW ?? '2026-12-09T09:00:00+03:00')

if (Number.isNaN(NOW.getTime())) throw new Error(`TEST_NOW is not a valid date: ${process.env.TEST_NOW}`)
