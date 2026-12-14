/**
 * Study Planner layout (shared by the page and its skeleton).
 * From `dock` (1184px): calendar fills the row and the "To Schedule" panel sits beside it at a
 * fixed width (272px, 320px from `xl`), sticky under the top bar. Day columns stay ≥ 72px.
 * Below `dock`: one column, panel under the calendar. Below `md` the calendar is a day agenda.
 */
export const PLANNER_GRID = 'grid items-start gap-4 dock:grid-cols-dock xl:gap-6'
export const PLANNER_MAIN = 'min-w-0'
export const PLANNER_SIDE = 'min-w-0 dock:sticky dock:top-20'
/** The side column while "Plan for me" suggestions are reviewed (D-043): review panel above To Schedule, not sticky (it gets tall). */
export const PLANNER_SIDE_REVIEW = 'min-w-0 space-y-4'
