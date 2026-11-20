# Progress Log

Update this file after completing each major task. Newest entries at the top of "Done".

## Current status

**Phase:** Frontend setup complete → ready to start the dashboard UI (with mock data).

## Next up

- [ ] Agree on the dashboard layout and page list (see PROJECT.md → Likely pages)
- [ ] Define shared types in `src/types/` (Course, Assignment, StudySession, Material, ChatMessage)
- [ ] Create mock data in `src/data/mock/` + service functions in `src/services/`
- [ ] Build base UI components (`Button`, `Card`, `Badge`, …) and document them in DESIGN_SYSTEM.md
- [ ] Build `AppLayout` (sidebar + topbar) as a nested layout
- [ ] Build the Dashboard page
- [ ] Replace the default favicon with a Scholara logo


## Done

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
