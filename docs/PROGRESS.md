# Progress Log

Update this file after completing each major task. Newest entries at the top of "Done".

## Current status

**Phase:** My Courses list + Course Details page built → waiting for instructions.

## Next up

- [ ] Get logo variants from the designer (transparent bg, horizontal, icon-only for the favicon)
- [ ] Add further UI components as pages need them (`Textarea`, `Select`, `Modal`, …) and document them
- [ ] Mock data gap: the schedule has only 1–2 study sessions per day (Overview fills with "Coming up"); consider adding sessions when the Study Planner is built
- [ ] Session completion is kept in memory only (resets on reload) until a backend exists
- [ ] Build the remaining pages one by one (Study Planner, Assignments, AI Assistant, Study Materials, Notifications, Settings)
- [ ] Define search behavior (scope, results UI); the top-bar search is visual only
- [ ] Add a `ChatMessage` type + mock conversation when the AI chat page is built
- [ ] Replace the default favicon once an icon-only logo file exists

## Done

### 2026-11-24: Course Details page
- `CourseDetailPage` (`/courses/:courseId`) replaces the placeholder. It's one page for all 5 courses, driven by the URL's course ID:
  - **Header:** breadcrumb "My Courses › Course", accent dot + code · instructor · credits, full title, description from the course data, and a "Back to My Courses" link.
  - **This week:** completed hours / weekly target with a progress bar and expected marker, the next deadline with days left, and the status (On track / Behind / At risk) with a plain-language reason. It uses the same `selectCourseWeek` as the Overview and My Courses.
  - **Upcoming assessments:** open assignments and projects (incl. overdue) and upcoming exams. Each shows its type, date, "In N days" (amber ≤ 2 days, red overdue), status and complexity.
  - **Study activity:** the course's sessions with date tile, type, time, duration and status (Completed / Missed / Now / Planned).
  - **Course materials:** existing mock materials (type, week, file type and size, Moodle or uploaded, "Summary ready"). Empty state if none.
  - Loading skeleton, "course not found" and error states.
- Rows without a destination are not links. Card links go to the existing Study Planner and Study Materials routes.
- New: `src/features/courseDetail/` (hook, selectors, 5 cards, skeleton). `ASSIGNMENT_TYPE_LABEL` / `EXAM_TYPE_LABEL` exported from `overviewSelectors.ts`. No new mock data and no new dependencies.
- Docs: ARCHITECTURE (route status, Course Details feature), DESIGN_SYSTEM (Course Details patterns), DECISIONS D-020.
- Verified: `npm run lint` ✅, `npm run build` ✅. Headless-Chrome test ✅:
  - Opened every course from My Courses. For each: h1, breadcrumb, code, description and accent (same as its My Courses card); hours and status identical to the card; assessment, session and material counts match an independent count from the services; list rows aren't links.
  - Breadcrumb link, Back button and browser Back (switching between two courses) all work. Unknown ID shows "Course not found".
  - No horizontal overflow at 1440, 1024, 820 and 375px (mobile session rows move the badge under the text). No console errors.

### 2026-11-24: My Courses page
- `CoursesPage` (`/courses`) replaces the placeholder:
  - **Header:** title, subtitle and an "N enrolled courses" pill (count from `getCourses()`).
  - **Toolbar:** search by name or code (instant, multi-word, case-insensitive) and a pace filter (All / Needs attention / On track) with counts.
  - **Grid:** one card per course, 1 column on phones and 2 from `md`. Each card shows its accent line and icon tile, code, title, instructor, ↗ arrow, this week's hours bar with the expected marker and status, and the next deadline.
  - **States:** "no results" with a Clear button, an empty state, a loading skeleton and an error state.
- Cards link to the existing `/courses/:courseId` placeholder.
- Data via services only. Hours, status and deadline come from the shared `selectCourseWeek`, so they match the Overview. No new mock data.
- New: `src/features/courses/` (`useCoursesData`, `courseFilters`, `CourseCard`, `CoursesToolbar`, `CoursesSkeleton`, `coursesLayout`), `src/lib/courseAccent.ts`, `course-*` accent tokens in `index.css`.
- Docs: ARCHITECTURE (route status, My Courses feature), DESIGN_SYSTEM (course accent tokens + mapping, course card & segmented filter patterns; open item removed), DECISIONS D-019.
- Verified: `npm run lint` ✅, `npm run build` ✅. Headless-Chrome test ✅:
  - Header text and count; 5 cards with values identical to the Overview's "This week by course"; 5 distinct accents.
  - Search: "database" shows CS315, "cs3" shows 4, "MATH" shows MATH250, "cs315 data" shows CS315, "quantum" shows the empty state and Clear resets.
  - Filters match the status counts and combine with search.
  - Keyboard: Tab reaches the cards with a visible focus ring, and Enter opens the course page. Clicking also opens it (My Courses stays highlighted).
  - Layout: 2 columns with equal row heights at 1440, 1024 and 820px; 1 column at 375px; no horizontal overflow. No console errors.

### 2026-11-22: Overview "This week by course" card
- Replaced the Upcoming deadlines and Weekly progress cards (files deleted) with one full-width `CourseWeekCard`:
  - One row per course (all 5 existing CS courses): name + status tag (At risk / Behind / On track), progress bar (completed hours ÷ the course's own weekly target) with a vertical "expected by today" tick, hours ("4.5 of 6 hrs"), and a flag + nearest upcoming deadline.
  - Sorted by status, then by risk score. Empty state when there is no data.
  - Each row links to the new placeholder `/courses/:courseId`.
- New `src/lib/coursePace.ts` (pure rules), `selectCourseWeek` selector, `ProgressBar` `warning`/`danger` tones + `marker`, `clampPercent` helper, `CourseDetailPage`, `ROUTES.COURSE_DETAIL` + `courseDetailPath()`.
- Data: existing services/mock data only (sessions, studyProgress, assignments, projects, exams, courses). No new mock data. Greeting, Study plan, Next exam and Reminders unchanged.
- Docs: ARCHITECTURE (route, derivation rules), DESIGN_SYSTEM (pace colors, clickable rows, ProgressBar), DECISIONS D-018.
- Verified: `npm run lint` ✅, `npm run build` ✅. Headless-Chrome test ✅:
  - Rules checked at fixed times with the brief's TM examples (Thu 12:00 → TM351 At risk, TM271 On track, TM276 Behind, TM275 On track; risk scores 0.333 / 0.220; ≤ 3 days edge). Card values match an independent recomputation from the services (statuses, bar widths, marker positions, links).
  - Card is the full content width (= row 2 combined). Ticking a session updates that course's row live.
  - Rows open the course page (My Courses highlighted). An unknown ID shows "Course not found". Visible keyboard focus ring; 150 ms hover transition.
  - Card order correct and no horizontal overflow at 1440, 1024, 820 and 375px. No console errors.

### 2026-11-22 — Overview (dashboard) page
- Built `HomePage` (route `/`) following the approved 4-row reference layout, adapted to the light navy design system:
  - Row 1: time-based greeting with the student's first name, today's date and a data-driven subtitle.
  - Row 2: Today’s study plan (brand card, completion toggle) + Next exam countdown.
  - Row 3: Upcoming deadlines (urgency-sorted, complexity badges) + Weekly progress bars.
  - Row 4: Latest reminders.
- Data only via existing services and mock data, with no new mock data. Derivation rules are in ARCHITECTURE.md → Features → Overview. New write service `updateStudySessionStatus`.
- New feature folder `src/features/overview/` (cards, `useOverviewData`, selectors, layout, skeleton).
- New UI components `Badge`, `ProgressBar`, `EmptyState`, `TextLink`. `Card` gains `tone="brand"`; `PageHeader` gains `eyebrow` + `variant="hero"`. New token `text-metric`.
- New helpers `lib/dates.ts`, `lib/academics.ts`, hook `useNow`.
- Docs: ARCHITECTURE, DESIGN_SYSTEM (new components, dashboard grid, container-query rule), DECISIONS D-016/D-017.
- Verified: `npm run lint` ✅, `npm run build` ✅. Headless-Chrome test ✅:
  - Values match hand calculations from the mock data: CS315 midterm in 6 days; overdue SQL lab first; weekly total 13.5/25 h.
  - Ticking a session updates the badge, the count and the weekly bars (→ 15/25 h). The change survives navigating away and back, and can be unticked.
  - All 4 card links route correctly.
  - Correct card order and no horizontal overflow at 1440, 1024, 820 and 375px.
  - No console errors.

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
