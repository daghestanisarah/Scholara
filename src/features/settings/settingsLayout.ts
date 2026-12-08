/**
 * Settings layout (shared by the page and its skeleton).
 * From `lg`: a sticky section nav (1/4) next to the cards (3/4, at most `max-w-3xl`).
 * Below `lg`: no nav, just the cards.
 */
export const settingsLayout = {
  grid: 'lg:grid lg:grid-cols-4 lg:gap-8',
  nav: 'hidden lg:block',
  content: 'min-w-0 max-w-3xl space-y-6 lg:col-span-3',
} as const
