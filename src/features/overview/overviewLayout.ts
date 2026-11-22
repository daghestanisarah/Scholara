/**
 * Overview grid (from the reference layout):
 * Row 2 = wide left card (3/5) + narrow right card (2/5) from `lg`;
 * Row 3 (This week by course) and Row 4 span the full width.
 * Below `lg`, every card stacks in source order.
 */
export const OVERVIEW_GRID = {
  grid: 'grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-6',
  wide: 'lg:col-span-3',
  narrow: 'lg:col-span-2',
  full: 'lg:col-span-5',
} as const
