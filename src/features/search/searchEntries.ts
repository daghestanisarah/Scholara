/**
 * The top-bar search's entries and result groups (D-029). Pure functions: the entries are built
 * from service data, matched and ranked with `lib/search`, and grouped here.
 * Each kind uses the same searchable text as its page's search box, so "See all N" shows N rows.
 */
import { BookOpen, Settings, type LucideIcon } from 'lucide-react'
import { MATERIAL_TYPE_LABEL } from '@/features/courseDetail/courseDetailSelectors'
import { courseSearchText } from '@/features/courses/courseFilters'
import {
  ASSESSMENT_CATEGORY_ICON,
  assessmentSearchText,
  itemDateText,
  toAssessmentItems,
} from '@/features/assignments/assignmentSelectors'
import {
  linkHost,
  MATERIAL_FORMAT_ICON,
  materialFormat,
  materialSearchText,
  sortMaterials,
} from '@/features/materials/materialSelectors'
import { SETTINGS_SECTIONS } from '@/features/settings/settingsSections'
import { ADDED_BY_YOU_LABEL } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import { formatShortDate } from '@/lib/dates'
import { itemPath } from '@/lib/itemPath'
import { isShortQuery, rankMatches, searchText, type Searchable } from '@/lib/search'
import { NAV, NAV_ITEMS, type NavItem } from '@/routes/navigation'
import { ROUTES, searchPagePath, settingsPath, SETTINGS_ANCHOR } from '@/routes/paths'
import type { Assignment, Course, CourseMaterial, Exam, Project } from '@/types'

/** Most results shown per group; more matches add a "See all N" row. */
export const RESULTS_PER_GROUP = 5

/** One part of a result's muted meta line; `danger` for "Overdue". */
export interface MetaPart {
  text: string
  tone?: 'danger'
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
  id: 'courses' | 'assessments' | 'materials' | 'pages' | 'jump'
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
}

/** Entries per data group, each already in its tie order (see `rankMatches`). */
export interface SearchIndex {
  courses: SearchEntry[]
  assessments: SearchEntry[]
  materials: SearchEntry[]
}

const NEUTRAL_TILE = 'bg-canvas text-ink-muted'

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
      meta: [...(course ? [{ text: course.code }] : []), { text: MATERIAL_TYPE_LABEL[material.type] }, { text: format }],
    }
  })

  return { courses, assessments, materials }
}

// ── Pages and settings (fixed) ────────────────────────────────────────

/** Extra words each page is found by, besides its name. */
const PAGE_KEYWORDS: Record<keyof typeof NAV, string[]> = {
  overview: ['home', 'dashboard', 'today', 'reminders'],
  courses: ['classes', 'subjects', 'enrolled', 'grades'],
  planner: ['schedule', 'calendar', 'timetable', 'sessions', 'week', 'plan'],
  assignments: ['deadlines', 'homework', 'projects', 'exams', 'quizzes', 'due'],
  assistant: ['ai', 'chat', 'ask', 'questions', 'explain', 'summarize', 'summary'],
  materials: ['files', 'slides', 'notes', 'links', 'upload', 'resources', 'documents'],
  settings: ['preferences', 'account', 'options'],
}

/** Settings sections with the words they're found by. */
const SETTINGS_KEYWORDS: Record<(typeof SETTINGS_SECTIONS)[number]['id'], string[]> = {
  [SETTINGS_ANCHOR.profile]: ['name', 'photo', 'picture', 'avatar', 'student number', 'university', 'faculty', 'major'],
  [SETTINGS_ANCHOR.appearance]: ['theme', 'dark mode', 'light mode', 'system', 'colors', 'display'],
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
 * Results for a query, grouped in a fixed order (Courses, Assignments & exams, Materials,
 * Pages & settings). Empty groups are left out. Without an index (still loading) only pages are searched.
 */
export function searchGroups(index: SearchIndex | null, query: string): SearchGroup[] {
  const groups: { id: SearchGroup['id']; label: string; entries: SearchEntry[]; seeAllIn?: SeeAllPage }[] = [
    ...(index
      ? [
          { id: 'courses' as const, label: 'Courses', entries: index.courses, seeAllIn: SEE_ALL.courses },
          { id: 'assessments' as const, label: 'Assignments & exams', entries: index.assessments, seeAllIn: SEE_ALL.assessments },
          { id: 'materials' as const, label: 'Materials', entries: index.materials, seeAllIn: SEE_ALL.materials },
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
