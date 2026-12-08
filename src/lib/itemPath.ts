import { assignmentDetailsPath, courseDetailPath, materialDetailsPath, ROUTES } from '@/routes/paths'
import type { RelatedItem } from '@/types'

/** Anything Scholara can open on its own page or in a details dialog. */
export type ItemRef = RelatedItem | { type: 'course'; id: string }

/**
 * The URL that opens one item: a course's page, an assignment's / project's / exam's details on
 * Assignments, a material's details on Study Materials. Custom study tasks open the Study Planner.
 * Shared by notifications (D-027) and the top-bar search (D-029).
 */
export function itemPath(ref: ItemRef): string {
  switch (ref.type) {
    case 'course':
      return courseDetailPath(ref.id)
    case 'assignment':
    case 'project':
    case 'exam':
      return assignmentDetailsPath(ref.id)
    case 'material':
      return materialDetailsPath(ref.id)
    case 'task':
      return ROUTES.PLANNER
  }
}
