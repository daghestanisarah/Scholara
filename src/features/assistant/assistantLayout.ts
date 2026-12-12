/**
 * AI Assistant layout (shared by the page and its skeleton).
 * The chat card fills the window height (`h-chat`, see index.css) so the composer shows on load.
 * From `xl`: chat (rest of the row) + side panel at a fixed 20rem (`grid-cols-assistant`), which the
 * student can hide (`gridPanelHidden`, D-036). Below `xl`: chat first, then the side panel, whose two
 * cards sit side by side from `md`.
 */
export const assistantLayout = {
  grid: 'grid gap-4 lg:gap-6 xl:grid-cols-assistant xl:items-start',
  /** From `xl` with the side panel hidden: the chat takes the full width. */
  gridPanelHidden: 'grid gap-4 lg:gap-6',
  chat: 'flex h-chat flex-col overflow-hidden',
  aside: 'grid gap-4 md:grid-cols-2 md:items-start lg:gap-6 xl:sticky xl:top-20 xl:grid-cols-1',
  /** The aside while hidden: only from `xl` (below it the panel always shows under the chat). */
  asideHidden: 'xl:hidden',
} as const
