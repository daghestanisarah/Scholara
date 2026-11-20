# Progress Log

Update this file after completing each major task. Newest entries at the top of "Done".

## Current status

**Phase:** App shell complete (sidebar, top bar, routing, placeholder pages) → waiting for instructions before building individual pages.

## Next up

- [ ] Agree on the dashboard layout and page list (see PROJECT.md → Likely pages)
- [ ] Add derived-value helpers in `src/lib/` as the UI needs them (`isOverdue`, `daysUntil`, project progress %, date formatting)
- [ ] Map `CourseColor` keys to Tailwind classes and document the mapping in DESIGN_SYSTEM.md
- [ ] Get logo variants from the designer (transparent bg, horizontal, icon-only for the favicon)
- [ ] Add further UI components as pages need them (`Badge`, `Textarea`, `Select`, …) and document them
- [ ] Build the Overview (dashboard) page, replacing its placeholder
- [ ] Build the remaining pages one by one (Courses, Study Planner, Assignments, AI Assistant, Study Materials, Notifications, Settings)
- [ ] Define search behavior (scope, results UI); the top-bar search is visual only
- [ ] Add a `ChatMessage` type + mock conversation when the AI chat page is built
- [ ] Replace the default favicon once an icon-only logo file exists

## Done

### 2026-11-20 — App shell and navigation
- `AppLayout` (nested under `RootLayout`) with `Sidebar`, sticky `Topbar` and a padded, max-width content area. Skip-to-content link, scroll restoration, browser tab titles per section.
- Sidebar: logo, 8 nav items in 3 groups (Workspace / Learning / Account) with Lucide icons, navy active state with left indicator bar, unread badge on Notifications, semester info card. Below 1024px it becomes an accessible drawer (focus moves in, Escape/backdrop/link closes, scroll lock).
- Top bar: breadcrumb, search (field ≥ 1024px, toggle row below; visual only), bell with unread dot → Notifications, profile button + popover (fictional student Lina Haddad from mock data).
- Routes for all 8 sections (`paths.ts` + `navigation.ts` single source). Placeholder pages built on new `PageHeader` + `PlaceholderPage`. `HomePage` is now the Overview placeholder inside the shell.
- New: `Avatar` (ui), hooks `useActiveNavItem`, `useCurrentStudent`, `useUnreadNotificationCount`, `useDismiss`. `ROUTES.HOME` renamed to `ROUTES.OVERVIEW` (NotFoundPage updated).
- Docs: ARCHITECTURE (routing table, navigation config, app shell), DESIGN_SYSTEM (new components, app shell patterns), DECISIONS D-015.
- Verified: `npm run lint` ✅, `npm run build` ✅. Automated headless-Chrome test ✅:
  - All 8 routes by URL: correct h1, active nav item, breadcrumb and tab title.
  - Sidebar clicks navigate without reloading. Bell links to Notifications, which shows 5 unread. Profile menu opens and closes with Escape. Unknown URLs show the 404 page.
  - No horizontal overflow at 375, 820 and 1440px. Breadcrumb not truncated at 820, 1024, 1280 and 1440px.
  - Drawer opens, takes focus and locks scroll. Choosing a link navigates and closes it. Escape closes it. Mobile search opens and focuses.
  - No console errors or warnings.

### 2026-11-20 — Secondary text contrast
- Darkened `ink-muted` from `#737D8C` to `#687282` (project owner's decision) so secondary text meets WCAG AA on white and on `canvas`. DESIGN_SYSTEM.md and DECISIONS (D-014) updated.

### 2026-11-20 — Brand & design foundation
- Brand tokens in `src/index.css`: navy `primary` scale (brand `#263F70` = `primary-600`, light navy `#EEF2F8` = `primary-50`), neutrals (`canvas`, `surface`, `ink`, `ink-muted`, `line`, `line-strong`), muted `success`/`warning`/`danger` with `-soft` backgrounds.
- Typography tokens `text-display`, `text-h1`, `text-h2`, `text-h3`. Body text defaults to 14px Inter.
- Radius tokens (`rounded-control/card/overlay`), shadow tokens (`shadow-card/raised/overlay`), global `:focus-visible` outline and selection color.
- Components: `Button` (4 variants, 3 sizes, icon, loading), `Input` (label, hint, error, icon), `Card` + `CardHeader`, `Logo`. Helper `cn()`.
- Logo found at `public/brand/`. Extension renamed `.PNG` → `.png` (content unchanged). HomePage placeholder now shows the logo in a Card.
- DESIGN_SYSTEM.md rewritten with finalized guidelines. ARCHITECTURE.md updated. DECISIONS D-011 to D-013.
- Verified: `npm run lint` ✅, `npm run build` ✅, all token classes compile ✅. A temporary preview page (removed afterwards) was screenshotted in headless Chrome at 1280px and 500px: all components render correctly, no horizontal overflow ✅.

### 2026-11-20 — Mock data foundation
- Data models in `src/types/` (one file per entity + `index.ts` barrel): `Student`, `Course`, `Assignment`, `Project`, `Exam`, `StudySession`, `AppNotification`, `CourseMaterial`, `StudyProgress`, plus shared primitives in `common.ts`.
- Fictional mock data in `src/data/mock/`: 1 student, 5 courses, 13 assignments, 3 projects, 6 exams, 15 study sessions (weekly schedule), 9 notifications, 12 materials (7 with summaries), 5 progress records.
- All mock dates are relative to the current date (`dateHelpers.ts`).
- Service layer in `src/services/` (one file per entity + `mockApi.ts` with a simulated 200 ms delay).
- ARCHITECTURE.md: added Data model, Relationships, Derived values, Mock data and Services sections.
- DECISIONS.md: D-008 to D-010.
- Verified: `npm run lint` ✅, `npm run build` (type-check) ✅. A script loaded all data through the services and checked it ✅: unique IDs, every `courseId`/`relatedTo` valid and on the same course, grades consistent with statuses, no future graded items, no study session clashes with class times.

### 2026-11-20 — Git repository initialized
- Initialized git on branch `main`; first commit contains the full project setup and docs.

### 2026-11-20 — Project initialization
- Installed Node.js 26 LTS via nvm (Node was not present on the machine).
- Scaffolded React + TypeScript project with Vite 8 (`create-vite` react-ts template).
- Installed and configured Tailwind CSS v4 via `@tailwindcss/vite`, with design tokens in `src/index.css`.
- Installed React Router DOM 7 and set up `createBrowserRouter` with `RootLayout`, `HomePage` (placeholder) and `NotFoundPage`.
- Installed Lucide React (used on the placeholder page).
- Added `@/` path alias (Vite + tsconfig).
- Removed Vite demo files (`App.tsx`, `App.css`, demo images, `icons.svg`).
- Created folder structure: `routes`, `layouts`, `pages`, `components/{ui,layout}`, `data/mock`, `services`, `hooks`, `types`, `lib`, `assets`.
- Added Inter font, page title and meta description in `index.html`.
- Created `CLAUDE.md` and `docs/` (PROJECT, ARCHITECTURE, DESIGN_SYSTEM, PROGRESS, DECISIONS).
- Verified: `tsc -b` ✅, `npm run lint` ✅, `npm run build` ✅, dev server serves `/` and unknown routes ✅, custom Tailwind tokens compile ✅.

## Known issues / notes

- npm prints a warning that `fsevents` has an install script that was not approved. It's an optional macOS file-watching helper. The dev server and builds work without it.
- `npm ls` lists a few "extraneous" `@emnapi/*` / `@napi-rs/*` packages. These are optional WebAssembly fallbacks pulled in by Tailwind/oxlint native bindings and are harmless.
