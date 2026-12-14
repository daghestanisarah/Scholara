/**
 * Overview grid (D-033), top to bottom: focus card (only when something is overdue) → "Set up your semester"
 * (a checklist, until every step is done or it is hidden, D-046) → This week →
 * Today's plan (wide, 3/5) + Next exam (narrow, 2/5) from `lg` → Course pace → Latest reminders.
 * Everything except the two columns spans the full width. Below `lg`, cards stack in source order.
 */
export const OVERVIEW_GRID = {
  grid: 'grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-6',
  wide: 'lg:col-span-3',
  narrow: 'lg:col-span-2',
  full: 'lg:col-span-5',
} as const
