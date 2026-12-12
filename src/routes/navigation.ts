import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  Library,
  LayoutGrid,
  Settings,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { ROUTES } from './paths'

export type NavSection = 'workspace' | 'learning' | 'account'

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
  /** One-line summary, used as the page description. */
  description: string
  section: NavSection
}

/**
 * Single source of truth for the main navigation. The sidebar, the top-bar
 * title and the document title all read from here.
 * Order here = order in the sidebar.
 */
export const NAV = {
  overview: {
    label: 'Overview',
    path: ROUTES.OVERVIEW,
    icon: LayoutGrid,
    description: "Your day at a glance: today’s study plan, upcoming deadlines and recent activity.",
    section: 'workspace',
  },
  courses: {
    label: 'My Courses',
    path: ROUTES.COURSES,
    icon: BookOpen,
    description: 'All your enrolled courses, synced from Moodle, with progress and grades.',
    section: 'workspace',
  },
  planner: {
    label: 'Study Planner',
    path: ROUTES.PLANNER,
    icon: CalendarDays,
    description: 'A personalized weekly study schedule built around your classes and deadlines.',
    section: 'workspace',
  },
  calendar: {
    label: 'Semester calendar',
    path: ROUTES.CALENDAR,
    icon: CalendarRange,
    description: 'Important dates of your semester: exam periods, holidays, breaks and deadlines.',
    section: 'workspace',
  },
  assignments: {
    label: 'Assignments',
    path: ROUTES.ASSIGNMENTS,
    icon: ClipboardCheck,
    description: 'Assignments, projects and exams, prioritized by deadline and complexity.',
    section: 'workspace',
  },
  assistant: {
    label: 'AI Assistant',
    path: ROUTES.ASSISTANT,
    icon: Sparkles,
    description: 'Ask questions and get clear explanations of your course material.',
    section: 'learning',
  },
  materials: {
    label: 'Study Materials',
    path: ROUTES.MATERIALS,
    icon: Library,
    description: 'Course files, links and personal notes, organized by course.',
    section: 'learning',
  },
  settings: {
    label: 'Settings',
    path: ROUTES.SETTINGS,
    icon: Settings,
    description: 'Your profile, study preferences, notifications and Moodle connection.',
    section: 'account',
  },
} as const satisfies Record<string, NavItem>

export const NAV_ITEMS: NavItem[] = Object.values(NAV)

export const NAV_SECTIONS: { id: NavSection; label: string }[] = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'learning', label: 'Learning' },
  { id: 'account', label: 'Account' },
]
