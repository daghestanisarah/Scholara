/**
 * AI Assistant layout (shared by the page and its skeleton).
 * The chat card fills the window height (`h-chat`, see index.css) so the composer shows on load.
 * From `xl`: chat (2/3) + side panel (1/3). Below `xl`: chat first, then the side panel,
 * whose two cards sit side by side from `md`.
 */
export const assistantLayout = {
  grid: 'grid gap-4 lg:gap-6 xl:grid-cols-3 xl:items-start',
  chat: 'flex h-chat flex-col overflow-hidden xl:col-span-2',
  aside: 'grid gap-4 md:grid-cols-2 md:items-start lg:gap-6 xl:sticky xl:top-20 xl:grid-cols-1',
} as const
