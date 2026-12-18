/**
 * The student's time zone (D-068). Every calendar calculation ("today", "this week", "overdue",
 * 23:59 on a due date) happens in this zone, not the device's: `lib/dates` reads it from here.
 * A `Date` stays what it is in JavaScript, a point in time; only turning it into a day, an hour or
 * a weekday (and back) needs the zone. Built on `Intl`, without a date library.
 */

/** The zone the app uses until the profile says otherwise: the device's. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

/** Whether `Intl` knows the zone (an IANA name such as "Europe/Berlin"). */
export function isKnownTimeZone(zone: string): boolean {
  if (!zone) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

// ── The active zone ───────────────────────────────────────────────────

/** The last profile zone on this device, so the first render already uses it (D-068). */
const STORAGE_KEY = 'scholara-time-zone'

function storedTimeZone(): string | null {
  try {
    const zone = localStorage.getItem(STORAGE_KEY)
    return zone && isKnownTimeZone(zone) ? zone : null
  } catch {
    return null
  }
}

let active = storedTimeZone() ?? deviceTimeZone()
const listeners = new Set<() => void>()

/** The zone every calculation uses now. */
export function getTimeZone(): string {
  return active
}

/**
 * Makes `zone` the active zone (from the student's profile) and remembers it on this device.
 * An unknown name is ignored, so a bad value can never break the dates.
 */
export function setTimeZone(zone: string): void {
  if (!isKnownTimeZone(zone)) return
  try {
    localStorage.setItem(STORAGE_KEY, zone)
  } catch {
    // Storage blocked: the zone still applies for this visit
  }
  if (zone === active) return
  active = zone
  listeners.forEach((listener) => listener())
}

/** Back to the device's zone (signed out: the next account brings its own). */
export function resetTimeZone(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // nothing stored
  }
  const zone = deviceTimeZone()
  if (zone === active) return
  active = zone
  listeners.forEach((listener) => listener())
}

/** For `useSyncExternalStore`: called when the active zone changes. */
export function subscribeTimeZone(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// ── Wall time ↔ point in time ─────────────────────────────────────────

/** A point in time as the clock on the wall shows it in a zone. `monthIndex` 0–11, `weekday` 0 = Sunday. */
export interface WallTime {
  year: number
  monthIndex: number
  day: number
  hour: number
  minute: number
  second: number
  weekday: number
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>()

function partsFormatter(zone: string): Intl.DateTimeFormat {
  let formatter = partsFormatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    partsFormatters.set(zone, formatter)
  }
  return formatter
}

function readOffset(time: number, zone: string): number {
  const parts: Record<string, string> = {}
  for (const part of partsFormatter(zone).formatToParts(new Date(time))) parts[part.type] = part.value
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  )
  return Math.round((asUtc - Math.floor(time / 1000) * 1000) / 60_000)
}

/**
 * Offsets by zone and 15-minute slot. Every offset is a multiple of 15 minutes, so a change of offset
 * always happens on a 15-minute boundary in UTC: inside one slot the offset is the same. `Intl` is
 * slow, and Plan for me reads thousands of times.
 */
const offsetCache = new Map<string, Map<number, number>>()
const SLOT_MS = 15 * 60_000

/** Minutes the zone is ahead of UTC at `time` (Amman +180, Los Angeles in winter −480). */
export function offsetMinutes(time: number, zone = active): number {
  let slots = offsetCache.get(zone)
  if (!slots) {
    slots = new Map()
    offsetCache.set(zone, slots)
  }
  const slot = Math.floor(time / SLOT_MS)
  let offset = slots.get(slot)
  if (offset === undefined) {
    if (slots.size > 200_000) slots.clear()
    offset = readOffset(time, zone)
    slots.set(slot, offset)
  }
  return offset
}

/** The wall-clock reading of `date` in `zone`. */
export function wallTime(date: Date, zone = active): WallTime {
  const shifted = new Date(date.getTime() + offsetMinutes(date.getTime(), zone) * 60_000)
  return {
    year: shifted.getUTCFullYear(),
    monthIndex: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
  }
}

/**
 * The point in time when the wall clock in `zone` shows this date and time. Values out of range
 * roll over like `Date.UTC` (day 32 = the 1st of the next month, minute 1440 = the next midnight).
 * - A time skipped by a daylight-saving change (02:30 when clocks jump from 02:00 to 03:00) moves
 *   forward by the jump: 03:30.
 * - A time that happens twice (when clocks go back) is the first one.
 */
export function zonedTime(
  year: number,
  monthIndex: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0,
  zone = active,
): Date {
  const asUtc = Date.UTC(year, monthIndex, day, hour, minute, second, millisecond)
  // The offsets a day before and after: a change of offset happens at most once in between
  const offsetBefore = offsetMinutes(asUtc - 86_400_000, zone)
  const offsetAfter = offsetMinutes(asUtc + 86_400_000, zone)
  const before = asUtc - offsetBefore * 60_000
  // No change nearby (nearly always): one answer
  if (offsetBefore === offsetAfter) return new Date(before)
  const after = asUtc - offsetAfter * 60_000
  const wanted = new Date(asUtc)
  const fits = (time: number) => {
    const wall = wallTime(new Date(time), zone)
    return (
      wall.year === wanted.getUTCFullYear() &&
      wall.monthIndex === wanted.getUTCMonth() &&
      wall.day === wanted.getUTCDate() &&
      wall.hour === wanted.getUTCHours() &&
      wall.minute === wanted.getUTCMinutes()
    )
  }
  const candidates = [before, after].filter(fits)
  // Twice (clocks went back): the first; never (clocks jumped): read with the offset from before the jump
  return new Date(candidates.length > 0 ? Math.min(...candidates) : before)
}

// ── Names for the time zone list ──────────────────────────────────────

/** Every zone `Intl` lists (newer browsers), else just the device's and the active one. */
export function browserTimeZones(): string[] {
  const supportedValuesOf = (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf
  const zones = new Set(supportedValuesOf ? supportedValuesOf('timeZone') : [])
  zones.add(deviceTimeZone())
  zones.add(active)
  zones.add('UTC')
  return [...zones].sort()
}

/** "Europe/Berlin" → "Berlin", "America/Argentina/Buenos_Aires" → "Buenos Aires". */
export function timeZoneCity(zone: string): string {
  return (zone.split('/').pop() ?? zone).replaceAll('_', ' ')
}

/** "GMT+3", "GMT+1", "GMT−8": the zone's current offset, for the list and the notice. */
export function timeZoneOffsetLabel(zone: string, at: Date = new Date()): string {
  const minutes = offsetMinutes(at.getTime(), zone)
  if (minutes === 0) return 'GMT'
  const sign = minutes > 0 ? '+' : '−'
  const hours = Math.floor(Math.abs(minutes) / 60)
  const rest = Math.abs(minutes) % 60
  return `GMT${sign}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`
}

/** "Berlin (GMT+1)", or "UTC". */
export function timeZoneLabel(zone: string, at: Date = new Date()): string {
  return zone === 'UTC' ? 'UTC' : `${timeZoneCity(zone)} (${timeZoneOffsetLabel(zone, at)})`
}

// ── "Keep Amman": the device notice, hidden per device (D-068) ────────

const KEPT_KEY = 'scholara-time-zone-kept'

/**
 * Whether to say that the device's zone differs from the student's. Not when they match, and not
 * after "Keep …" on this device, until the device's zone changes again (a new trip).
 */
export function shouldShowTimeZoneNotice(studentZone: string, device = deviceTimeZone()): boolean {
  if (device === studentZone) return false
  try {
    return localStorage.getItem(KEPT_KEY) !== device
  } catch {
    return true
  }
}

/** "Keep Amman": hides the notice on this device while it stays in `device`'s zone. */
export function keepStudentTimeZone(device = deviceTimeZone()): void {
  try {
    localStorage.setItem(KEPT_KEY, device)
  } catch {
    // Storage blocked: the notice shows again next visit
  }
}
