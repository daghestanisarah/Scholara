# Progress Log

Update this file after completing each major task. Newest entries at the top of "Done".

## Current status

**Phase:** Mock data foundation complete → ready to start the dashboard UI. No UI has been built yet.

## Next up

- [ ] Agree on the dashboard layout and page list (see PROJECT.md → Likely pages)
- [ ] Add derived-value helpers in `src/lib/` as the UI needs them (`isOverdue`, `daysUntil`, project progress %, date formatting)
- [ ] Map `CourseColor` keys to Tailwind classes and document the mapping in DESIGN_SYSTEM.md
- [ ] Build base UI components (`Button`, `Card`, `Badge`, …) and document them in DESIGN_SYSTEM.md
- [ ] Build `AppLayout` (sidebar + topbar) as a nested layout
- [ ] Build the Dashboard page
- [ ] Add a `ChatMessage` type + mock conversation when the AI chat page is built
- [ ] Replace the default favicon with a Scholara logo

## Done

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
