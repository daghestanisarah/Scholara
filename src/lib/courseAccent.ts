import type { CourseColor } from '@/types'

export interface CourseAccent {
  /** Thin decorative line, e.g. the top edge of a course card. */
  line: string
  /** Small icon tile: soft background + accent-colored icon. */
  tile: string
  /** Soft background only, e.g. a study block in the planner calendar (text stays `ink`). */
  soft: string
}

/**
 * Turns a course's `color` key (from the data) into subtle accent classes.
 * The class names are written out in full so Tailwind can find them.
 * Accents are decorative only: never use them for text.
 */
export const COURSE_ACCENT: Record<CourseColor, CourseAccent> = {
  sky: { line: 'bg-course-blue', tile: 'bg-course-blue-soft text-course-blue', soft: 'bg-course-blue-soft' },
  indigo: { line: 'bg-course-lavender', tile: 'bg-course-lavender-soft text-course-lavender', soft: 'bg-course-lavender-soft' },
  emerald: { line: 'bg-course-sage', tile: 'bg-course-sage-soft text-course-sage', soft: 'bg-course-sage-soft' },
  amber: { line: 'bg-course-sand', tile: 'bg-course-sand-soft text-course-sand', soft: 'bg-course-sand-soft' },
  rose: { line: 'bg-course-rose', tile: 'bg-course-rose-soft text-course-rose', soft: 'bg-course-rose-soft' },
}
