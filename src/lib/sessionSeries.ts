/**
 * Repeating study sessions (D-048). Pure functions: no React, no services.
 *
 * Each occurrence is saved as a normal `StudySession` with `repeat` (series id, rule and its slot,
 * the day the rule gave it), so completing, moving or deleting one works like any session, and
 * everything that reads sessions (Plan for me, the Overview, search) counts them with no extra code.
 * An occurrence the student changed on its own is `detached`: series-wide edits leave it alone.
 *
 * The edits and deletes return a `SessionBatch` (records to put, ids to remove, drafts to add) that
 * the service applies at once; Undo applies the opposite batch.
 */
import type { AcademicEvent, Course, ID, RepeatRule, SessionDraft, StudySession, Weekday } from '@/types'
import { classesWindow, dayMonth, parseDateOnly, toDateOnly } from './academicCalendar'
import { addDays, atMinutes, formatShortDate, minutesOfDay, startOfDay, startOfWeek, weekdayIndex } from './dates'
import { WEEKDAY_LABEL, WEEKDAYS } from './studyTimes'
import { orderedWeekdays } from './weekStart'
import { classesOnDay, noClassesEvent } from './timetable'

type CalendarEvents = Pick<AcademicEvent, 'category' | 'start' | 'end' | 'title'>[]

/** Without a semester calendar, a series runs this many weeks by default… */
export const SERIES_DEFAULT_WEEKS = 8
/** …and at most this long (one semester). */
export const SERIES_MAX_WEEKS = 16
/** Most dates listed in an overlap line before "and N more". */
const LISTED_DATES = 4

const DAY_MS = 24 * 60 * 60 * 1000

export function weekdayOf(date: Date): Weekday {
  return WEEKDAYS[(weekdayIndex(date) + 6) % 7]
}

/** The weekdays in the student's week order (D-069), like the planner's columns. */
export function sortWeekdays(days: Weekday[]): Weekday[] {
  return orderedWeekdays().filter((day) => days.includes(day))
}

// ── Defaults ──────────────────────────────────────────────────────────

/** "Until" by default: the calendar's last day of classes (else the semester's end), else 8 weeks of sessions. */
export function defaultUntil(first: Date, events: CalendarEvents): string {
  const from = startOfDay(first)
  const { classesEnd, semesterEnd } = classesWindow(events)
  const end = [classesEnd, semesterEnd].find((date): date is Date => date !== null && date >= from)
  return toDateOnly(end ?? addDays(from, (SERIES_DEFAULT_WEEKS - 1) * 7))
}

/** The latest "Until": the semester's end, else 16 weeks. */
export function maxUntil(first: Date, events: CalendarEvents): string {
  const from = startOfDay(first)
  const { semesterEnd } = classesWindow(events)
  return toDateOnly(semesterEnd && semesterEnd >= from ? semesterEnd : addDays(from, SERIES_MAX_WEEKS * 7 - 1))
}

/** A new rule for a session on `first`: every week on its own weekday, with the default end. */
export function defaultRule(first: Date, events: CalendarEvents): RepeatRule {
  return { interval: 1, weekdays: [weekdayOf(first)], until: defaultUntil(first, events), skipNoClassDays: true }
}

// ── Expansion ─────────────────────────────────────────────────────────

export interface SeriesOccurrence {
  /** The day the rule gives it. */
  slot: string
  start: Date
  end: Date
}

export interface SkippedDay {
  day: Date
  /** The holiday or break, e.g. "Spring break". */
  title: string
}

/**
 * The occurrences of `rule`, starting with the day of `first` (if it is one of the weekdays) and at
 * `first`'s time and length, up to `until`. "Every 2 weeks" counts from the week of `first`.
 * Holidays and breaks are skipped (and listed) when the rule says so.
 */
export function expandSeries(
  first: { start: Date; end: Date },
  rule: RepeatRule,
  events: CalendarEvents,
): { occurrences: SeriesOccurrence[]; skipped: SkippedDay[] } {
  const startMinutes = minutesOfDay(first.start)
  const length = first.end.getTime() - first.start.getTime()
  const firstWeek = startOfWeek(first.start).getTime()
  const until = parseDateOnly(rule.until)
  const occurrences: SeriesOccurrence[] = []
  const skipped: SkippedDay[] = []
  for (let day = startOfDay(first.start); day <= until; day = addDays(day, 1)) {
    const week = Math.round((startOfWeek(day).getTime() - firstWeek) / (7 * DAY_MS))
    if (week % rule.interval !== 0 || !rule.weekdays.includes(weekdayOf(day))) continue
    const holiday = rule.skipNoClassDays ? noClassesEvent(events, day) : undefined
    if (holiday) {
      skipped.push({ day, title: holiday.title })
      continue
    }
    const start = atMinutes(day, startMinutes)
    occurrences.push({ slot: toDateOnly(day), start, end: new Date(start.getTime() + length) })
  }
  return { occurrences, skipped }
}

// ── Texts ─────────────────────────────────────────────────────────────

function listText(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? '')
}

/** "Every Monday until 18 Dec", "Every week on Mon and Thu until 8 Mar", "Every 2 weeks on Monday until 18 Dec". */
export function seriesText(rule: Pick<RepeatRule, 'interval' | 'weekdays' | 'until'>): string {
  const days = sortWeekdays(rule.weekdays)
  const until = `until ${dayMonth(parseDateOnly(rule.until))}`
  if (days.length === 7) return `${rule.interval === 1 ? 'Every day' : 'Every day, every 2 weeks,'} ${until}`
  const named = days.length === 1 ? WEEKDAY_LABEL[days[0]].long : listText(days.map((day) => WEEKDAY_LABEL[day].short))
  if (rule.interval === 2) return `Every 2 weeks on ${named} ${until}`
  return days.length === 1 ? `Every ${named} ${until}` : `Every week on ${named} ${until}`
}

/** "Repeats every week" (short, for accessible names). */
export function repeatsText(rule: Pick<RepeatRule, 'interval'>): string {
  return rule.interval === 1 ? 'Repeats every week' : 'Repeats every 2 weeks'
}

function datesText(days: Date[]): string {
  const shown = days.slice(0, LISTED_DATES).map((day) => formatShortDate(day))
  return days.length > LISTED_DATES ? `${shown.join(', ')} and ${days.length - LISTED_DATES} more` : shown.join(', ')
}

/** "10 sessions, Mon 4 Jan to Mon 8 Mar · 1 skipped (Spring break)" */
export function seriesSummaryText(occurrences: SeriesOccurrence[], skipped: SkippedDay[]): string {
  if (occurrences.length === 0) return 'No sessions: pick a later "Until" or other days.'
  const first = occurrences[0].start
  const last = occurrences.at(-1)?.start ?? first
  const count = occurrences.length === 1 ? '1 session' : `${occurrences.length} sessions`
  const range = occurrences.length === 1 ? formatShortDate(first) : `${formatShortDate(first)} to ${formatShortDate(last)}`
  const titles = [...new Set(skipped.map((item) => item.title))]
  const skip = skipped.length === 0 ? '' : ` · ${skipped.length} skipped (${listText(titles)})`
  return `${count}, ${range}${skip}`
}

// ── Overlaps ──────────────────────────────────────────────────────────

export interface SeriesConflicts {
  total: number
  /** Days whose occurrence overlaps a class. */
  classDays: Date[]
  /** Days whose occurrence overlaps another study session. */
  sessionDays: Date[]
}

/** Which occurrences would overlap a class or another session (`ignore`: the series' own sessions). */
export function seriesConflicts(
  occurrences: SeriesOccurrence[],
  context: { sessions: StudySession[]; courses: Course[]; events: CalendarEvents; ignore?: (session: StudySession) => boolean },
): SeriesConflicts {
  const others = context.sessions.filter((session) => session.status !== 'missed' && !context.ignore?.(session))
  const overlaps = (a: { start: Date; end: Date }, start: Date, end: Date) => a.start < end && a.end > start
  const classDays: Date[] = []
  const sessionDays: Date[] = []
  for (const occurrence of occurrences) {
    const day = startOfDay(occurrence.start)
    if (classesOnDay(context.courses, context.events, day).some((span) => overlaps(occurrence, span.start, span.end))) classDays.push(day)
    if (others.some((session) => overlaps(occurrence, new Date(session.start), new Date(session.end)))) sessionDays.push(day)
  }
  return { total: occurrences.length, classDays, sessionDays }
}

/** "2 of 10 sessions overlap a class: Mon 4 Jan, Mon 11 Jan" (one line per kind, empty when none). */
export function seriesConflictLines(conflicts: SeriesConflicts): string[] {
  const line = (days: Date[], what: string) => {
    const verb = days.length === 1 ? 'overlaps' : 'overlap'
    return `${days.length} of ${conflicts.total} ${conflicts.total === 1 ? 'session' : 'sessions'} ${verb} ${what}: ${datesText(days)}`
  }
  return [
    ...(conflicts.classDays.length > 0 ? [line(conflicts.classDays, 'a class')] : []),
    ...(conflicts.sessionDays.length > 0 ? [line(conflicts.sessionDays, 'another session')] : []),
  ]
}

// ── Creating ──────────────────────────────────────────────────────────

/** The drafts for a new series: the same details on every occurrence. */
export function seriesDrafts(base: Omit<SessionDraft, 'start' | 'end' | 'repeat'>, seriesId: ID, rule: RepeatRule, occurrences: SeriesOccurrence[]): SessionDraft[] {
  return occurrences.map((occurrence) => ({
    ...base,
    start: occurrence.start.toISOString(),
    end: occurrence.end.toISOString(),
    repeat: { seriesId, rule, slot: occurrence.slot },
  }))
}

// ── This / this and following / all ───────────────────────────────────

export type SeriesScope = 'this' | 'following' | 'all'

/** Records to save (whole), ids to remove and new sessions to add, applied at once. */
export interface SessionBatch {
  put: StudySession[]
  remove: ID[]
  add: SessionDraft[]
}

/** A series' occurrences, in slot order. */
export function seriesMembers(sessions: StudySession[], seriesId: ID): StudySession[] {
  return sessions
    .filter((session) => session.repeat?.seriesId === seriesId)
    .sort((a, b) => (a.repeat?.slot ?? '').localeCompare(b.repeat?.slot ?? '') || a.start.localeCompare(b.start))
}

/** The occurrences a scope covers: this one, this one and the later slots, or the whole series. */
export function scopeMembers(sessions: StudySession[], target: StudySession, scope: SeriesScope): StudySession[] {
  if (!target.repeat || scope === 'this') return [target]
  const slot = target.repeat.slot
  const members = seriesMembers(sessions, target.repeat.seriesId)
  return scope === 'all' ? members : members.filter((session) => (session.repeat?.slot ?? '') >= slot)
}

/** The occurrences in scope the student changed on their own (besides the one being edited). */
export function ownChanges(sessions: StudySession[], target: StudySession, scope: SeriesScope): StudySession[] {
  if (scope === 'this') return []
  return scopeMembers(sessions, target, scope).filter((session) => session.detached && session.id !== target.id)
}

/** What the student set in the form for the occurrence they opened. */
export interface SeriesEdit {
  courseId: ID
  title: string
  type: StudySession['type']
  relatedTo?: StudySession['relatedTo']
  notes?: string
  start: Date
  end: Date
  rule: RepeatRule
}

function withDetails(session: StudySession, edit: SeriesEdit): StudySession {
  const next: StudySession = { ...session, courseId: edit.courseId, title: edit.title, type: edit.type }
  if (edit.relatedTo) next.relatedTo = edit.relatedTo
  else delete next.relatedTo
  if (edit.notes) next.notes = edit.notes
  else delete next.notes
  return next
}

function dayBefore(slot: string): string {
  return toDateOnly(addDays(parseDateOnly(slot), -1))
}

/**
 * The batch for an edit of a series occurrence (D-048):
 * - **This session:** only `target`, now `detached`.
 * - **This and following / All:** occurrences the student changed on their own keep their day, time
 *   and details (they only follow the new rule's series). Completed, missed and past ones keep their
 *   time and get the new details. The upcoming planned ones are made again from the new time and rule
 *   ("following": from the edited day on, as a new series; the earlier ones end the day before;
 *   "all": from the series' first day), never on a day another kept occurrence holds.
 */
export function seriesEditBatch(
  sessions: StudySession[],
  target: StudySession,
  scope: SeriesScope,
  edit: SeriesEdit,
  context: { now: Date; events: CalendarEvents; newSeriesId: ID },
): SessionBatch {
  const timed = { start: edit.start.toISOString(), end: edit.end.toISOString() }
  if (!target.repeat || scope === 'this') {
    return { put: [{ ...withDetails(target, edit), ...timed, ...(target.repeat && { detached: true }) }], remove: [], add: [] }
  }
  const { now, events } = context
  const members = scopeMembers(sessions, target, scope)
  const earlier = scope === 'following' ? seriesMembers(sessions, target.repeat.seriesId).filter((s) => (s.repeat?.slot ?? '') < (target.repeat?.slot ?? '')) : []
  const seriesId = scope === 'following' && earlier.length > 0 ? context.newSeriesId : target.repeat.seriesId
  const inSeries = (session: StudySession): StudySession => ({ ...session, repeat: { seriesId, rule: edit.rule, slot: session.repeat?.slot ?? toDateOnly(new Date(session.start)) } })

  const put: StudySession[] = []
  const remove: ID[] = []
  const held = new Set<string>()
  for (const member of members) {
    const upcomingPlanned = member.status === 'planned' && new Date(member.start) >= now
    if (member.detached && member.id !== target.id) {
      put.push(inSeries(member))
      held.add(member.repeat?.slot ?? '')
    } else if (!upcomingPlanned) {
      put.push(inSeries(withDetails(member, edit)))
      held.add(member.repeat?.slot ?? '')
    } else {
      remove.push(member.id)
    }
  }
  for (const session of earlier) {
    if (session.repeat) put.push({ ...session, repeat: { ...session.repeat, rule: { ...session.repeat.rule, until: dayBefore(target.repeat.slot) } } })
  }

  // The anchor: the edited day ("following") or the series' first day ("all"), at the new time and length
  const anchorDay = scope === 'following' ? edit.start : parseDateOnly(members[0]?.repeat?.slot ?? toDateOnly(edit.start))
  const anchorStart = atMinutes(anchorDay, minutesOfDay(edit.start))
  const anchor = { start: anchorStart, end: new Date(anchorStart.getTime() + (edit.end.getTime() - edit.start.getTime())) }
  const { occurrences } = expandSeries(anchor, edit.rule, events)
  const fresh = occurrences.filter((occurrence) => occurrence.start >= now && !held.has(occurrence.slot))
  const { start: _start, end: _end, rule: _rule, ...details } = edit
  const add = seriesDrafts({ ...details, ...(target.isAutoGenerated && { isAutoGenerated: true }) }, seriesId, edit.rule, fresh)
  return { put, remove, add }
}

/**
 * The batch for deleting (D-048): this one; this and the later slots (the earlier ones end the day
 * before); or the whole series. Completed occurrences stay as the student's record, except "This session".
 */
export function seriesDeleteBatch(sessions: StudySession[], target: StudySession, scope: SeriesScope): SessionBatch {
  if (!target.repeat || scope === 'this') return { put: [], remove: [target.id], add: [] }
  const members = scopeMembers(sessions, target, scope)
  const remove = members.filter((session) => session.status !== 'completed').map((session) => session.id)
  const put =
    scope === 'following'
      ? seriesMembers(sessions, target.repeat.seriesId)
          .filter((session) => (session.repeat?.slot ?? '') < (target.repeat?.slot ?? ''))
          .flatMap((session) =>
            session.repeat ? [{ ...session, repeat: { ...session.repeat, rule: { ...session.repeat.rule, until: dayBefore(target.repeat?.slot ?? '') } } }] : [],
          )
      : []
  return { put, remove, add: [] }
}

/** Completed occurrences a delete keeps (for the dialog: "2 completed sessions stay"). */
export function keptCompleted(sessions: StudySession[], target: StudySession, scope: SeriesScope): number {
  if (scope === 'this') return 0
  return scopeMembers(sessions, target, scope).filter((session) => session.status === 'completed').length
}

/** A new series id, "series-N", one past the highest in use (mock ids, like `nextMockId`). */
export function nextSeriesId(sessions: StudySession[]): ID {
  const highest = sessions.reduce((max, session) => {
    const match = /^series-(\d+)$/.exec(session.repeat?.seriesId ?? '')
    return match ? Math.max(max, Number(match[1])) : max
  }, 0)
  return `series-${highest + 1}`
}

/**
 * The notes the scope dialog shows for a choice (D-048): occurrences the student changed themselves
 * keep their own time on an edit; completed ones stay on a delete.
 */
export function scopeNotes(sessions: StudySession[], target: StudySession, scope: SeriesScope, action: 'edit' | 'delete'): string[] {
  if (scope === 'this') return []
  if (action === 'delete') {
    const kept = keptCompleted(sessions, target, scope)
    return kept > 0 ? [`${kept === 1 ? '1 completed session stays' : `${kept} completed sessions stay`} as your record.`] : []
  }
  const own = ownChanges(sessions, target, scope).length
  return own > 0 ? [`${own === 1 ? '1 session you changed yourself keeps its own time' : `${own} sessions you changed yourself keep their own time`}.`] : []
}

/** How many occurrences a choice covers ("This and following (5)"), counting what a delete removes. */
export function scopeCount(sessions: StudySession[], target: StudySession, scope: SeriesScope): number {
  return scopeMembers(sessions, target, scope).length
}
