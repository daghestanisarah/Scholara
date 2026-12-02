/**
 * Study Planner layout (shared by the page and its skeleton).
 * From `xl`: calendar ≈ 70% and the "To Schedule" panel ≈ 30% (7 + 3 of 10 columns),
 * with the panel sticky under the top bar. Below `xl`: one column, panel under the calendar.
 */
export const PLANNER_GRID = 'grid items-start gap-4 xl:grid-cols-10 xl:gap-6'
export const PLANNER_MAIN = 'min-w-0 xl:col-span-7'
export const PLANNER_SIDE = 'min-w-0 xl:sticky xl:top-20 xl:col-span-3'
