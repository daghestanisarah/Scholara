/**
 * The top-bar search's entries and result groups (D-029). Pure functions: the entries are built
 * from service data, matched and ranked with `lib/search`, and grouped here.
 * Each kind uses the same searchable text as its page's search box, so "See all N" shows N rows.
 */
import { effectiveEstimate, formatEstimate } from '@/lib/materialEstimate'
import { BookOpen, MessageSquare, Settings, type LucideIcon } from 'lucide-react'
import { ACADEMIC_CATEGORY_ICON, ACADEMIC_CATEGORY_LABEL, eventDateText, eventTiming, teachingWeekOne } from '@/lib/academicCalendar'
import { ADDED_BY_YOU_LABEL, pluralize } from '@/lib/academics'
import { ASSESSMENT_CATEGORY_ICON, assessmentSearchText, itemDateText, toAssessmentItems } from '@/lib/assessments'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { courseSearchText } from '@/lib/courses'
import { addDays, formatRelativeTime, formatShortDate, formatTime } from '@/lib/dates'
import { itemPath } from '@/lib/itemPath'
import { MATERIAL_TYPE_LABEL } from '@/lib/labels'
import { linkHost, MATERIAL_FORMAT_ICON, materialFormat, materialSearchText, sortMaterials } from '@/lib/materials'
import { isShortQuery, rankMatches, searchText, type Searchable } from '@/lib/search'
import { sessionStatusBadge } from '@/lib/sessions'
import { NAV, NAV_ITEMS, type NavItem } from '@/routes/navigation'
import { calendarEventPath, conversationPath, ROUTES, searchPagePath, sessionPath, settingsPath, SETTINGS_ANCHOR } from '@/routes/paths'
import { SETTINGS_SECTIONS } from '@/routes/settingsSections'
import type { AcademicEvent, Assignment, Conversation, Course, CourseMaterial, Exam, Project, StudySession } from '@/types'

/** Most results shown per group; more matches add a "See all N" row. */
const RESULTS_PER_GROUP = 5
/** Study sessions are found from this many days back… (D-051) */
export const SESSION_SEARCH_PAST_DAYS = 14
/** …to this many days ahead. */
export const SESSION_SEARCH_AHEAD_DAYS = 28

/** One part of a result's muted meta line; `danger` for "Overdue". */
export interface MetaPart {
  text: string
  tone?: 'danger'
  /** What screen readers hear instead of `text` ("about 2 and a half hours" for "~2.5 h"). */
  spoken?: string
}

export interface SearchEntry extends Searchable {
  /** Unique across all entries, e.g. "course:course-cs301". */
  key: string
  /** Where choosing it goes. */
  to: string
  icon: LucideIcon
  /** Icon tile classes (course accent or neutral). */
  tile: string
  meta: MetaPart[]
}

/** A row in the results list: an entry or a group's "See all N in …" link. */
export type SearchOption =
  | { key: string; to: string; kind: 'entry'; entry: SearchEntry }
  | { key: string; to: string; kind: 'more'; label: string }

export interface SearchGroup {
  id: 'courses' | 'assessments' | 'sessions' | 'dates' | 'materials' | 'conversations' | 'pages' | 'jump'
  label: string
  /** All matches (shown + hidden). */
  total: number
  options: SearchOption[]
}

/** What the search loads through the services. */
export interface SearchData {
  courses: Course[]
  assignments: Assignment[]
  projects: Project[]
  exams: Exam[]
  materials: CourseMaterial[]
  conversations: Conversation[]
  /** The semester calendar's dates (D-037); empty without a calendar. */
  events: AcademicEvent[]
  /** Study sessions (D-051); only the past 2 weeks and the next 4 are searched. */
  sessions: StudySession[]
}

/** Entries per data group, each already in its tie order (see `rankMatches`). */
export interface SearchIndex {
  courses: SearchEntry[]
  assessments: SearchEntry[]
  sessions: SearchEntry[]
  dates: SearchEntry[]
  materials: SearchEntry[]
  conversations: SearchEntry[]
}

const NEUTRAL_TILE = 'bg-canvas text-ink-muted'

/** A material's study time ("~2.5 h", D-041), when it has an estimate. */
function estimateMeta(material: CourseMaterial): MetaPart[] {
  const estimate = effectiveEstimate(material)
  if (!estimate) return []
  const time = formatEstimate(estimate.estimatedMinutes)
  return [{ text: time.short, spoken: `study time ${time.spoken}` }]
}

export function buildSearchIndex(data: SearchData, now: Date): SearchIndex {
  const courseById = new Map(data.courses.map((course) => [course.id, course]))
  const accentTile = (course: Course | undefined) => (course ? COURSE_ACCENT[course.color].tile : NEUTRAL_TILE)

  // Courses: enrollment order (as on My Courses)
  const courses = data.courses.map(
    (course): SearchEntry => ({
      key: `course:${course.id}`,
      title: course.title,
      text: courseSearchText(course),
      code: course.code,
      matchesShortQuery: true,
      to: itemPath({ type: 'course', id: course.id }),
      icon: BookOpen,
      tile: accentTile(course),
      meta: [{ text: course.code }, { text: course.instructor }],
    }),
  )

  // Assignments, projects and exams: nearest date first (before or after now)
  const distance = (date: string) => Math.abs(new Date(date).getTime() - now.getTime())
  const assessments = toAssessmentItems(data.assignments, data.projects, data.exams, data.courses, now)
    .sort((a, b) => distance(a.date) - distance(b.date))
    .map((item): SearchEntry => {
      const meta: MetaPart[] = [
        ...(item.course ? [{ text: item.course.code }] : []),
        { text: item.typeLabel },
        { text: item.source.kind === 'exam' ? itemDateText(item) : `Due ${formatShortDate(item.date)}` },
      ]
      if (item.status === 'overdue') meta.push({ text: 'Overdue', tone: 'danger' })
      if (item.status === 'completed') meta.push({ text: 'Completed' })
      if (item.addedByStudent) meta.push({ text: ADDED_BY_YOU_LABEL })
      return {
        key: item.key,
        title: item.title,
        text: assessmentSearchText(item),
        code: item.course?.code,
        to: itemPath(item.ref),
        icon: ASSESSMENT_CATEGORY_ICON[item.category],
        tile: NEUTRAL_TILE,
        meta,
      }
    })

  // Semester calendar dates (D-037): nearest first (0 while running), found by title, type, date text,
  // note and course. Open on the Semester calendar (`?event=`).
  const weekOne = teachingWeekOne(data.events)
  const daysAway = (event: AcademicEvent) => {
    const { timing, daysUntil, daysLeft } = eventTiming(event, now)
    return timing === 'ongoing' ? 0 : timing === 'upcoming' ? daysUntil : -daysLeft
  }
  const dates = [...data.events]
    .sort((a, b) => daysAway(a) - daysAway(b) || a.start.localeCompare(b.start))
    .map((event): SearchEntry => {
      const course = event.courseId ? courseById.get(event.courseId) : undefined
      const when = eventDateText(event, weekOne)
      return {
        key: `date:${event.id}`,
        title: event.title,
        text: searchText([event.title, ACADEMIC_CATEGORY_LABEL[event.category], when, event.note, course?.code, course?.title]),
        code: course?.code,
        to: calendarEventPath(event.id),
        icon: ACADEMIC_CATEGORY_ICON[event.category],
        tile: accentTile(course),
        // "Holiday · Thu 10 Dec", "Final exams · January (dates TBA)"
        meta: [...(course ? [{ text: course.code }] : []), { text: ACADEMIC_CATEGORY_LABEL[event.category] }, { text: when }],
      }
    })

  // Materials: newest first (as on Study Materials)
  const materials = sortMaterials(data.materials).map((material): SearchEntry => {
    const course = courseById.get(material.courseId)
    const format =
      material.kind === 'file' ? material.fileType.toUpperCase() : material.kind === 'link' ? linkHost(material.url) : 'Note'
    return {
      key: `material:${material.id}`,
      title: material.title,
      text: materialSearchText(material, course),
      code: course?.code,
      to: itemPath({ type: 'material', id: material.id }),
      icon: MATERIAL_FORMAT_ICON[materialFormat(material)],
      tile: accentTile(course),
      meta: [
        ...(course ? [{ text: course.code }] : []),
        { text: MATERIAL_TYPE_LABEL[material.type] },
        { text: format },
        ...estimateMeta(material),
      ],
    }
  })

  // AI Assistant conversations (D-035): most recent first, found by title, message text and course
  const materialById = new Map(data.materials.map((material) => [material.id, material]))
  const conversations = [...data.conversations]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((conversation): SearchEntry => {
      const course = conversation.context ? courseById.get(conversation.context.courseId) : undefined
      const material = conversation.context?.materialId ? materialById.get(conversation.context.materialId) : undefined
      return {
        key: `conversation:${conversation.id}`,
        title: conversation.title,
        text: searchText([
          conversation.title,
          course?.code,
          course?.title,
          material?.title,
          ...conversation.messages.map((message) => message.content),
        ]),
        code: course?.code,
        to: conversationPath(conversation.id),
        icon: MessageSquare,
        tile: accentTile(course),
        // "CS301 · 2 messages · Yesterday"
        meta: [
          ...(course ? [{ text: course.code }] : []),
          { text: pluralize(conversation.messages.length, 'message') },
          { text: formatRelativeTime(conversation.updatedAt, now) },
        ],
      }
    })

  const sessions = sessionEntries(data, now, courseById)

  return { courses, assessments, sessions, dates, materials, conversations }
}

/**
 * Study sessions (D-051) from the past 2 weeks and the next 4: upcoming first (soonest), then the
 * past (most recent). A repeating session is one row, its next occurrence (else its latest), marked
 * "Repeats". Found by title, course and the item it studies; opens on the planner (`?session=`).
 */
function sessionEntries(data: SearchData, now: Date, courseById: Map<string, Course>): SearchEntry[] {
  const from = addDays(now, -SESSION_SEARCH_PAST_DAYS)
  const to = addDays(now, SESSION_SEARCH_AHEAD_DAYS)
  const upcoming = (session: StudySession) => new Date(session.end) > now
  const linkedTitle = new Map<string, string>([
    ...data.assignments.map((item) => [`assignment:${item.id}`, item.title] as const),
    ...data.projects.map((item) => [`project:${item.id}`, item.title] as const),
    ...data.exams.map((item) => [`exam:${item.id}`, item.title] as const),
    ...data.materials.map((item) => [`material:${item.id}`, item.title] as const),
  ])

  const order = (a: StudySession, b: StudySession) => {
    if (upcoming(a) !== upcoming(b)) return upcoming(a) ? -1 : 1
    return upcoming(a) ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start)
  }
  const inWindow = data.sessions.filter((session) => new Date(session.start) >= from && new Date(session.start) <= to).sort(order)
  const seenSeries = new Set<string>()
  const rows = inWindow.filter((session) => {
    const seriesId = session.repeat?.seriesId
    if (!seriesId) return true
    if (seenSeries.has(seriesId)) return false
    seenSeries.add(seriesId)
    return true
  })

  return rows.map((session): SearchEntry => {
    const course = courseById.get(session.courseId)
    const linked = session.relatedTo ? linkedTitle.get(`${session.relatedTo.type}:${session.relatedTo.id}`) : undefined
    return {
      key: `session:${session.id}`,
      title: session.title,
      text: searchText([session.title, course?.code, course?.title, linked]),
      code: course?.code,
      to: sessionPath(session.id),
      icon: NAV.planner.icon,
      tile: course ? COURSE_ACCENT[course.color].tile : NEUTRAL_TILE,
      // "CS301 · Thu 17 Dec, 19:00–20:30 · Planned · Repeats"
      meta: [
        ...(course ? [{ text: course.code }] : []),
        { text: `${formatShortDate(session.start)}, ${formatTime(session.start)}–${formatTime(session.end)}` },
        { text: sessionStatusBadge(session, now).label },
        ...(session.repeat ? [{ text: 'Repeats' }] : []),
      ],
    }
  })
}

// ── Pages and settings (fixed) ────────────────────────────────────────

/** Extra words each page is found by, besides its name. */
const PAGE_KEYWORDS: Record<keyof typeof NAV, string[]> = {
  overview: ['home', 'dashboard', 'today', 'reminders'],
  courses: ['classes', 'subjects', 'enrolled', 'grades'],
  planner: ['schedule', 'calendar', 'timetable', 'sessions', 'week', 'plan'],
  calendar: ['academic calendar', 'important dates', 'semester', 'holidays', 'breaks', 'exam period', 'midterms', 'finals', 'withdrawal', 'registration', 'import', 'upload'],
  assignments: ['deadlines', 'homework', 'projects', 'exams', 'quizzes', 'due'],
  assistant: ['ai', 'chat', 'ask', 'questions', 'explain', 'summarize', 'summary'],
  materials: ['files', 'slides', 'notes', 'links', 'upload', 'resources', 'documents'],
  settings: ['preferences', 'account', 'options'],
}

/** Settings sections with the words they're found by. */
const SETTINGS_KEYWORDS: Record<(typeof SETTINGS_SECTIONS)[number]['id'], string[]> = {
  [SETTINGS_ANCHOR.profile]: ['name', 'photo', 'picture', 'avatar', 'student number', 'university', 'faculty', 'major'],
  [SETTINGS_ANCHOR.appearance]: ['theme', 'dark mode', 'light mode', 'system', 'colors', 'display'],
  [SETTINGS_ANCHOR.calendar]: ['academic calendar', 'important dates', 'semester', 'replace', 'remove', 'upload', 'import'],
  [SETTINGS_ANCHOR.study]: ['study days', 'daily target', 'hours', 'session length', 'study times', 'goals'],
  [SETTINGS_ANCHOR.notifications]: ['reminders', 'alerts', 'email', 'lead days', 'deadlines'],
  [SETTINGS_ANCHOR.moodle]: ['sync', 'connect', 'connection', 'lms', 'courses import'],
}

function pageEntry(key: keyof typeof NAV, item: NavItem): SearchEntry {
  return {
    key: `page:${key}`,
    title: item.label,
    text: searchText([item.label, ...PAGE_KEYWORDS[key]]),
    to: item.path,
    icon: item.icon,
    tile: NEUTRAL_TILE,
    meta: [{ text: 'Page' }],
  }
}

const PAGE_ENTRIES: SearchEntry[] = [
  ...(Object.keys(NAV) as (keyof typeof NAV)[]).map((key) => pageEntry(key, NAV[key])),
  ...SETTINGS_SECTIONS.map(
    (section): SearchEntry => ({
      key: `settings:${section.id}`,
      title: section.label,
      text: searchText([section.label, 'settings', ...SETTINGS_KEYWORDS[section.id]]),
      to: settingsPath(section.id),
      icon: Settings,
      tile: NEUTRAL_TILE,
      meta: [{ text: 'Settings' }],
    }),
  ),
]

const entryOption = (entry: SearchEntry): SearchOption => ({ key: entry.key, to: entry.to, kind: 'entry', entry })

/** Shown when the field is focused and empty: the main pages, as in the sidebar. */
export const JUMP_TO_GROUP: SearchGroup = {
  id: 'jump',
  label: 'Jump to',
  total: NAV_ITEMS.length,
  options: PAGE_ENTRIES.filter((entry) => entry.key.startsWith('page:')).map(entryOption),
}

// ── Grouped results ───────────────────────────────────────────────────

/**
 * Results for a query, grouped in a fixed order (Courses, Assignments & exams, Study sessions, Important dates, Materials,
 * Conversations, Pages & settings). Empty groups are left out. Without an index (still loading) only pages are searched.
 */
export function searchGroups(index: SearchIndex | null, query: string): SearchGroup[] {
  const groups: { id: SearchGroup['id']; label: string; entries: SearchEntry[]; seeAllIn?: SeeAllPage }[] = [
    ...(index
      ? [
          { id: 'courses' as const, label: 'Courses', entries: index.courses, seeAllIn: SEE_ALL.courses },
          { id: 'assessments' as const, label: 'Assignments & exams', entries: index.assessments, seeAllIn: SEE_ALL.assessments },
          { id: 'sessions' as const, label: 'Study sessions', entries: index.sessions },
          { id: 'dates' as const, label: 'Important dates', entries: index.dates },
          { id: 'materials' as const, label: 'Materials', entries: index.materials, seeAllIn: SEE_ALL.materials },
          { id: 'conversations' as const, label: 'Conversations', entries: index.conversations },
        ]
      : []),
    { id: 'pages', label: 'Pages & settings', entries: PAGE_ENTRIES },
  ]

  return groups.flatMap(({ id, label, entries, seeAllIn }) => {
    const matches = rankMatches(entries, query)
    if (matches.length === 0) return []
    const options = matches.slice(0, RESULTS_PER_GROUP).map(entryOption)
    // A 1-character query only matches course codes, which the pages' search boxes don't do
    if (seeAllIn && matches.length > RESULTS_PER_GROUP && !isShortQuery(query)) {
      options.push({
        key: `more:${id}`,
        to: searchPagePath(seeAllIn.path, query),
        kind: 'more',
        label: `See all ${matches.length} in ${seeAllIn.label}`,
      })
    }
    return [{ id, label, total: matches.length, options }]
  })
}

interface SeeAllPage {
  path: typeof ROUTES.COURSES | typeof ROUTES.ASSIGNMENTS | typeof ROUTES.MATERIALS
  label: string
}

const SEE_ALL = {
  courses: { path: ROUTES.COURSES, label: NAV.courses.label },
  assessments: { path: ROUTES.ASSIGNMENTS, label: NAV.assignments.label },
  materials: { path: ROUTES.MATERIALS, label: NAV.materials.label },
} satisfies Record<string, SeeAllPage>

/** Total matches across groups (for the screen-reader count). */
export function countResults(groups: SearchGroup[]): number {
  return groups.reduce((sum, group) => sum + group.total, 0)
}
