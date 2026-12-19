# Architecture

## Tech stack (installed versions)

| Tool | Version | Purpose |
|------|---------|---------|
| React / React DOM | 19.3 | UI library |
| TypeScript | 7.0 | Type safety (`tsc -b` runs in `npm run build`) |
| Vite | 8.3 | Dev server and bundler |
| @vitejs/plugin-react | 6.3 | React support for Vite (Fast Refresh) |
| Tailwind CSS + @tailwindcss/vite | 4.3 | Styling (v4, CSS-first config, Vite plugin, no PostCSS) |
| React Router DOM | 7.18 | Client-side routing (data router: `createBrowserRouter`) |
| Lucide React | 1.77 | Icons |
| oxlint | 1.94 | Linting (`npm run lint`), the Vite template's default linter |
| Vitest | 5.1 | Unit tests for pure logic (`npm run test:unit`, D-040) |
| @playwright/test | 1.66 | Browser (e2e) tests against the production build, Chromium only (`npm run test:e2e`, D-040) |
| @supabase/supabase-js | 2.120 | The database and sign-in client in **supabase mode** (D-053); not in mock builds |
| supabase (CLI, dev) | 3.6 | The local Supabase stack, migrations, seed and generated types (`npm run db:*`, D-053) |

Runtime: Node.js 26 LTS (installed via nvm), npm 11.

## Folder structure

```
frontnd/
├── CLAUDE.md               # Rules for Claude Code sessions
├── docs/                   # Permanent project documentation
├── index.html              # HTML entry (title, Inter font link, inline no-flash theme script)
├── public/                 # Static files served as-is (favicon, brand/scholara-logo.png)
├── tests/                  # All tests (D-040): unit/ (Vitest), e2e/ (Playwright), integration/ (Vitest against the local Supabase), now.ts, dates.ts, README.md
├── supabase/               # The database (D-053): config.jsonc (local stack), migrations/ (versioned SQL), seed.sql (GENERATED demo account)
├── scripts/seed/           # Generates supabase/seed.sql from src/data/mock (`npm run db:seed`, D-057)
├── .env.example            # The build's variables (VITE_DATA_SOURCE, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY); copy to .env.local (ignored)
├── .github/workflows/      # test.yml: lint, unit tests and the smoke e2e tests; a second job runs the local Supabase stack and the integration tests
├── src/
│   ├── main.tsx            # App entry: mounts <RouterProvider>, imports index.css
│   ├── env.d.ts            # Types of the VITE_ variables
│   ├── index.css           # Tailwind import + design tokens (@theme, incl. the `dock` breakpoint) + dark token overrides ([data-theme='dark']) + the `short:` height variant and small layout utilities (max-h-popover, h-chat, grid-cols-dock, grid-cols-assistant, grid-cols-calendar, bg-hatch)
│   ├── routes/
│   │   ├── router.tsx      # Route tree (createBrowserRouter, lazy page routes)
│   │   ├── lazyPages.ts    # Per-page dynamic imports: lazyPage(path) for the router, preloadPage(to) for hover/focus (D-035)
│   │   ├── paths.ts        # ROUTES constants (use these, not raw strings) + deep-link param helpers
│   │   ├── settingsSections.ts # Settings section IDs and labels in page order (Settings cards, side nav, search)
│   │   └── navigation.ts   # NAV config: label, path, icon, description, sidebar section
│   ├── layouts/            # Route layouts that render <Outlet /> (RootLayout, AppLayout)
│   ├── pages/              # One component per route (HomePage = Overview, CoursesPage, …, LoginPage, SignupPage, ForgotPasswordPage, NotFoundPage, ErrorPage: every route error, D-065)
│   ├── components/
│   │   ├── ui/             # Generic reusable primitives (Button, Input, Select, Textarea, Modal, SegmentedControl, Card, Badge, …)
│   │   ├── layout/         # App shell & page structure (Logo, Sidebar, Topbar, NotificationBell, ProfileMenu, PageHeader, PageLoading)
│   │   ├── course/         # Course pieces used by several pages (CourseLabel, PaceStatusTag, NoCoursesNote: "Add a course" first, in forms that need one)
│   │   ├── material/       # Material pieces used by several pages (StudyEstimateMeta, EstimatedTime: the study estimate in meta lines, D-041)
│   │   ├── calendar/       # Academic-date pieces for the Semester calendar and (later) the planner (EventBand, AcademicEventDetails, eventStyle)
│   │   └── notifications/  # Notification rows shared by the bell and the Overview (NotificationAction, notificationStyle)
│   ├── data/mock/          # Mock data, one file per entity (+ dateHelpers.ts)
│   ├── services/           # Data-access functions; the ONLY place pages get data from. dataSource.ts: the build's data source and `IS_SUPABASE` (D-053). authErrors.ts: the `AuthFailure` codes and messages both sources use. supabase/: the Supabase client (`client.ts`), generated database types (`database.types.ts`, `npm run db:types`), row mapping (`rows.ts`), Auth error mapping (`authErrors.ts`) and the Supabase implementations of the services that have moved (`authService.ts`, `studentService.ts`, `notificationSettingsService.ts`)
│   ├── hooks/              # Reusable hooks (useActiveNavItem, useCurrentStudent (shared store), useNotifications (shared store), useDismiss, useNow, useSearchQueryParam (reads `?q=`), useTheme, useToast (+ `queueToast` for the next page), useAuth (sign-in state: loading/signed in/out, `onAccountChange` resets), useTopbarPopover (which top-bar popover is open, shared store), useHasMoreBelow (scroll container has more below: sidebar fade), useScrollEdges (sideways row has more left/right: the Assistant's tools-row fades), useKeepFocusedInView (keeps a focused block visible when the on-screen keyboard opens), useStoredFlag (an on/off choice remembered in `localStorage`, D-039), useUnsavedChanges (the leave warning of Settings, the planner's review and the calendar import; `hasUnsavedChanges()`, D-065))
│   ├── types/              # Data models, one file per entity, re-exported from index.ts
│   ├── features/           # Larger page features grouped by page (overview/, courses/, courseDetail/, assignments/, planner/, calendar/, materials/, assistant/, settings/, search/, auth/: cards, data hook, selectors)
│   ├── lib/                # Pure helpers: cn(), dates.ts (formatting through Intl in the browser's locale, day maths in the student's zone: `startOfDay`, `startOfWeek`, addDays, `dayParts`/`dateAt`, `parseDateInputValue`, `formatDateWith`/`formatDateRange`/`formatTimeRange`/`formatClock`, formatDuration, `minutesOfDay`/`atMinutes`), timeZone.ts (D-068: the active zone, wall time ↔ instant, zone labels, the device-zone notice rule), weekStart.ts (D-069: the active week start, `localeWeekStart`, `orderedWeekdays`), numbers.ts (`formatNumber`, `formatPercent` through Intl), academics.ts (isOverdue, countdownTone + COUNTDOWN_TEXT_CLASS, spellCount, percent), coursePace.ts (weekly pace status, PACE_STATUS_LABEL/PACE_STATUS_TONE, grace rules, risk score), courseAccent.ts (CourseColor → accent line/tile/soft classes), materialFiles.ts (upload rules: accepted types, 25 MB limit, file-signature check), theme.ts (theme preference, storage, resolve/apply), student.ts (display name with preferred name, academic-year labels), studyTimes.ts (time-of-day hour ranges 08–22 (D-047), their plurals, weekday order and labels), itemPath.ts (the URL that opens a course, assignment/project/exam, material or task), notificationTarget.ts (where a notification leads), search.ts (shared word-matching rule, ranking and highlight ranges), avatarImage.ts (profile photo checks + square crop), authRedirect.ts (`safeRedirectPath`: only same-app paths after sign-in), labels.ts (assignment/exam/session/material type labels), studentItems.ts (rules shared by both data sources: `gradeProblem`, `formatGrade`, `GRADED_STATUS_FOLLOWS_GRADE` (D-066), `coverageProblem`), courses.ts (course lookup by ID, `courseSearchText`; D-069: `CREDIT_RULES`, `creditsText`, `isCredits`, `suggestedWeeklyGoal(credits, system)`; D-059: `CourseInput`, `COURSE_LIMITS`, `COURSE_COLORS`, `nextCourseColor`, `courseInputProblem`, `cleanCourseInput`, `CourseDeletionImpact`, `courseDeletionLines`), courseWeek.ts (`selectCourseWeek`, `selectWeeklyProgress`: the weekly pace rows shared by the Overview, My Courses and Course Details; `everyCourse` also lists courses without progress, for My Courses), sessions.ts (session status helpers, `sessionHours`, `sessionStatusBadge`, session length limits and `DURATION_OPTIONS`, shared by the planner forms and "Add to Study Planner"), assessments.ts (assignments + projects + exams as one list item: categories, status, `assessmentSearchText`), materials.ts (material formats, labels/icons, `materialSearchText`, `sortMaterials`, `formatFileSize`), validation.ts (shared name/email limits, `EMAIL_PATTERN`, `normalizeUrl`), academicCalendar.ts (academic-date rules, D-037: category labels/icons, date-only values, teaching weeks, `eventDateText`, `countdownText`, `earliestDate`, `layoutBands`, `examWindow`, `nextExamPeriod`, `shortEventLabel`), calendarParsing.ts (`parseIcs`, `extractFromText`, `categorize`, D-038), calendarFiles.ts (calendar upload rules: .ics/PDF/Word/JPG/PNG/WebP, 25 MB, signatures), timetable.ts (D-039: `Course.meetings` as dated `ClassSpan`s, `isTeachingDay`, `noClassesEvent`, `classesBetween`, `classConflicts`, `sessionsOverlappingClasses`, `classText`), materialEstimate.ts (D-041/D-042: the study-estimate tables and formula, `rateDifficulty`, `estimateMaterial`, `effectiveEstimate`, `plannedMinutes`/`plannedComplexity`, `sessionSplit`, `courseWorkload`, `formatEstimate`), documentLength.ts (D-042: `countPdfPages`, `countPptxSlides`, `readDocxPages`, `unitsFromFileSize`, no library), studyPlan.ts (D-043–D-045: the "Plan for me" generator `planStudy` and its rules: coverage, review factors, readiness, free slots, spreading, the fixes `planFixes`; see "Plan for me" below)
│   └── assets/             # Images/SVGs imported from code
├── vite.config.ts          # Plugins (the browser-variable check, no mock data in supabase builds, the hosting's _headers file, react, tailwindcss) + `@` alias
├── wrangler.jsonc          # The hosting (D-063): Cloudflare serves dist/; unknown paths get index.html
├── .nvmrc                  # The Node version, also used by the hosting's build
├── vitest.config.ts        # Unit tests: merges vite.config (for `@/`), TZ Asia/Amman, tests/unit/setup.ts
├── vitest.integration.config.ts # Integration tests (tests/integration/): one file at a time, against the local Supabase
├── playwright.config.ts    # E2E: builds + serves `vite preview` on 127.0.0.1:4317, Chromium (Chrome locally), frozen time zone
├── tsconfig*.json          # TS config (`@/*` path alias in tsconfig.app.json)
└── .oxlintrc.json          # Lint rules
```

The empty `assets` folder contains a `.gitkeep` so it is kept in version control. Delete it once the folder has real files.

### Where does new code go?

| You are creating… | Put it in |
|---|---|
| A new screen reachable by URL | `src/pages/XxxPage.tsx` + route in `router.tsx` + path in `paths.ts` |
| A layout with shared chrome (sidebar etc.) | `src/layouts/` |
| A generic, reusable UI element | `src/components/ui/` |
| A sidebar/topbar/header piece | `src/components/layout/` |
| A component used by only one feature | Next to its page first. Move it to `components/` once a second place needs it. If a feature grows large, group it in `src/features/<feature>/` (record that in DECISIONS.md). |
| A helper or selector a second feature needs | `src/lib/` (pure) or `src/hooks/` (React). Don't import it from the other feature (see below). |

### Feature boundaries (D-035)

**`features/X` may import from `lib/`, `components/`, `hooks/`, `services/`, `types/`, `data/` and `routes/`, not from `features/Y`.** When a second feature needs something, move it to the shared folder first. Pages (`src/pages/`) compose features and may import from any of them.

No feature imports another feature. The shell and the router compose features, like pages do:

| Import | Why it stays |
|---|---|
| `components/layout/Topbar` → `features/search` (`SearchCombobox`, `useSearchShortcut`) | The shell hosts the search feature. Search is only ever shown in the top bar, so it stays a feature (with its data hook and index) instead of becoming a generic component. |
| `components/layout/ProfileMenu` → `features/auth/signOutNavigation` (`SIGN_OUT_STATE`) | "Sign out" is a navigation that the auth guards finish; the marker belongs with them. |
| `routes/router.tsx` → `features/auth` (`RequireAuth`, `RedirectIfSignedIn`) | The router composes the route guards, like it composes pages. |
| Fake data | `src/data/mock/` |
| Fetching/changing data | `src/services/` |
| A shared type | `src/types/` |

## Routing

- Defined in `src/routes/router.tsx` using `createBrowserRouter` + `<RouterProvider>` (in `main.tsx`).
- Tree: `RootLayout` (keeps the theme in sync with the OS via `useTheme()`) →
  - `RequireAuth` + `AppLayout` (sidebar + top bar) → the app pages. **Every app page requires being signed in** (mock, D-031).
  - `RedirectIfSignedIn` → `/login`, `/signup`, `/forgot-password` (no app shell; `features/auth/AuthLayout`).
  - `/reset-password` (D-058): outside both guards, because a reset link signs the student in for that purpose.
  - While the session is still being checked (`useAuth().status === 'loading'`, a moment on load in supabase mode) both guards render only `PageLoading`, so no page flashes before a redirect.
  - `ErrorPage` is the root `errorElement` and the one of every page slot: unknown URLs show `NotFoundPage` (full screen, without the shell), signed in or not; other errors show the error screen (see "Errors and updates").
- Pages that must **not** show the app shell go under `RootLayout`, next to the `AppLayout` entry (inside `RedirectIfSignedIn` if they are for signed-out visitors).
- **Auth guard (D-031):** two small wrapper components that read the `useAuth()` store, chosen over loaders because the state is synchronous and they react at once to a sign-in/sign-out (also from another tab). They do **all** auth redirects, so pages never navigate after signing in or out (no race):
  - `features/auth/RequireAuth.tsx`: signed out → `/login?redirect=<path + search + hash>` (`loginPath()`; the Overview gets no param). After the student chose "Sign out" it goes to plain `/login`.
  - `features/auth/RedirectIfSignedIn.tsx`: arriving with the profile menu's sign-out marker → `SignOutOnArrival` (signs out; see App shell → Profile menu). Otherwise signed in → `safeRedirectPath(?redirect)` (`lib/authRedirect.ts`): only paths starting with one `/` (not `//` or `/\`), no control characters, same origin after parsing, never a sign-in page; anything else → the Overview (prevents open redirects).
- Always link with `ROUTES.X` from `@/routes/paths`.
- **Code splitting (D-035):** every page except the Overview (`HomePage`), `NotFoundPage` and `ErrorPage` is its own chunk, loaded with React Router's `lazy` route property (`lazyPage(path)` in `routes/lazyPages.ts`). The Overview stays in the main chunk because every sign-in lands there; the other two because they must show when loading fails.
  - **Page slots:** the lazy routes sit in pathless routes (`element: <Outlet />`, `hydrateFallbackElement: <PageLoading />`), one inside `AppLayout` and one inside `RedirectIfSignedIn`. On a cold load of a lazy page the router renders down to the slot, so the sidebar and top bar appear at once and the content area stays blank (`PageLoading`: a visually hidden "Loading page…" status) until the chunk arrives; then the page shows its own skeleton while its data loads. No spinner.
  - **In-app navigation:** the current page stays until the next page's chunk has loaded.
  - **Preloading:** `preloadPage(to)` starts loading a page's chunk (matched with `matchPath`; errors are ignored, the navigation retries). Called when a sidebar link is hovered or focused and when a search result becomes the active option.
  - Adding a page: add its import to `PAGE_IMPORTS` in `lazyPages.ts` and a `{ path, lazy: lazyPage(path) }` route in the slot.
- **Deep-link params** (D-027) use constants from `paths.ts` (`MATERIALS_COURSE_PARAM`, `MATERIALS_MATERIAL_PARAM`, `ASSIGNMENTS_ITEM_PARAM`, `ASSISTANT_CONVERSATION_PARAM` (see the `/assistant` row), `CALENDAR_EVENT_PARAM` (see the `/calendar` row), and `ASSIGNMENTS_TAB_PARAM`: `/assignments?tab=overdue` opens that status tab, read once when the page opens; built with `assignmentsTabPath(tab)`, D-033; `PLANNER_PLAN_PARAM`: `/planner?plan=1` (`PLAN_FOR_ME_PATH`) opens "Plan for me", and closing the dialog removes the param, D-046; `PLANNER_WEEK_PARAM` and `PLANNER_SESSION_PARAM`, see the `/planner` row, D-051; `COURSES_ADD_PARAM`: `/courses?add=1` (`ADD_COURSE_PATH`) opens Add course, and closing it removes the param, D-059). Build item URLs with `itemPath({ type, id })` (`lib/itemPath.ts`), which notifications and search share. Opening a page with a details param shows the details once data has loaded; closing removes the param with `replace` (so Back doesn't reopen it); an unknown ID loads the page normally with a warning toast ("…is no longer available", auto-hides).
- **`?q=` search param** (D-029, `SEARCH_QUERY_PARAM`, link with `searchPagePath(page, query)`): My Courses, Assignments and Study Materials open with their search box filled in and every other filter/tab reset to All. Read by `hooks/useSearchQueryParam.ts` when the page opens and on later push/pop navigations that carry one (e.g. "See all" while already on the page); replace navigations (closing a dialog, changing a filter) don't re-apply it. Typing on the page doesn't update the URL.
- There is **no Notifications page** (removed, D-027): `/notifications` shows the 404 page. Notifications live in the bell panel.

| Path | `ROUTES` key | Page | Status |
|---|---|---|---|
| `/` | `OVERVIEW` | `HomePage` | **Built** (dashboard, see Overview feature) |
| `/courses` | `COURSES` | `CoursesPage` | **Built** (course list, see My Courses feature). `?q=` fills the search box; `?add=1` opens Add course. |
| `/courses/:courseId` | `COURSE_DETAIL` | `CourseDetailPage` | **Built** (one page for every course, see Course Details feature). Link with `courseDetailPath(course.id)` from `paths.ts`. Not in the sidebar; highlights My Courses. |
| `/planner` | `PLANNER` | `StudyPlannerPage` | **Built** (weekly calendar with drag and drop, see Study Planner feature). `?week=YYYY-MM-DD` opens that day's week (`plannerWeekPath(date)`); `?session=<id>` opens that session's details on its week (`sessionPath(id)`, D-051); `?plan=1` opens Plan for me. |
| `/calendar` | `CALENDAR` | `SemesterCalendarPage` | **Built** (D-037, see Semester calendar feature). `?event=<id>` opens that date's details and shows its month (`calendarEventPath(id)`); an unknown ID shows a warning toast. |
| `/calendar/import` | `CALENDAR_IMPORT` | `CalendarImportPage` | **Built** (upload or paste → review → save, D-038). Not in the sidebar; highlights Semester calendar. Link with router state `{ from: path }`: Cancel returns there (default `/calendar`); Save always opens `/calendar`. Warns before leaving with a chosen file, pasted text or unsaved dates. |
| `/calendar/dates` | `CALENDAR_DATES` | `SemesterDatesPage` | **Built** ("Enter your semester dates", D-070): the calendar typed in by hand, opened filled in from the saved one. Not in the sidebar; highlights Semester calendar. Router state `{ from: path }`: Cancel and Save return there (default `/calendar`). Warns before leaving with changes. Linked from the Overview checklist, the import page and Settings → Semester calendar. |
| `/assignments` | `ASSIGNMENTS` | `AssignmentsPage` | **Built** (see Assignments feature). `?item=<id>` (assignment, project or exam ID) opens that item's details whatever the tab or filters: link with `assignmentDetailsPath(id)`. `?q=` fills the search box (tab and filters reset). |
| `/assistant` | `ASSISTANT` | `AiAssistantPage` | **Built** (chat with course/material context, demo responses until an AI provider is connected, see AI Assistant feature). `?conversation=<id>` opens that conversation (`conversationPath(id)`, D-035): choosing one in History sets it and "New conversation" removes it, both with `replace`; an unknown ID shows the welcome screen and the warning toast "This conversation is no longer available." |
| `/materials` | `MATERIALS` | `StudyMaterialsPage` | **Built** (library, upload, Add to Study Planner, see Study Materials feature). `?course=<id>` preselects a course: link with `materialsPath(courseId)`. `?material=<id>` opens that material's details (`materialDetailsPath(id)`); both work together. `?q=` fills the search box (course and type reset to all). |
| `/login` | `LOGIN` | `LoginPage` | **Built** (D-031, D-058). "Confirm your email first." + "Resend confirmation email" only after the right password; sign-up confirmation links lead here (an expired link shows a notice). Outside the app shell. `?redirect=` (`REDIRECT_PARAM`, build with `loginPath(path)`) = where to go after signing in. |
| `/signup` | `SIGNUP` | `SignupPage` | **Built**. Mock: renames the demo student and signs in. Supabase: "Check your email" with Resend (the same screen for an email that already has an account). Outside the app shell. |
| `/forgot-password` | `FORGOT_PASSWORD` | `ForgotPasswordPage` | **Built**: same confirmation for any email (mock: nothing is sent; supabase: emails a link to `/reset-password`). Only a rate limit or a connection problem shows an error. Outside the app shell. |
| `/reset-password` | `RESET_PASSWORD` | `ResetPasswordPage` | **Built** (D-058): after opening a reset link, "Choose a new password" (same rules as sign-up) → the Overview with "Your password has been changed."; without a valid link (always in mock mode) "This link can’t be used" + "Request a new link"; signed in normally, "You’re signed in". Outside both guards. |
| `/settings` | `SETTINGS` | `SettingsPage` | **Built** (profile, appearance, study preferences, semester calendar, notifications; see Settings feature). Warns before leaving with unsaved changes (`useUnsavedChanges`). A hash (`settingsPath(SETTINGS_ANCHOR.x)`: `#settings-profile`, `#settings-photo`, `#settings-appearance`, `#settings-study`, `#settings-calendar`, `#settings-notifications`) scrolls to and focuses that section or control once loaded. |

### Navigation config

`src/routes/navigation.ts` exports `NAV` (keyed by section, e.g. `NAV.planner`), `NAV_ITEMS` (ordered list) and `NAV_SECTIONS` (sidebar groups: Workspace, Learning, Account). It is the **single source** for nav labels, icons and page descriptions. The sidebar, the top-bar breadcrumb and the browser tab title (set in `AppLayout`) read from it. `useActiveNavItem()` returns the entry for the current URL (nested URLs like `/courses/cs301` match their section).

**Adding a page:** add the path to `paths.ts` → add an entry to `NAV` (if it belongs in the sidebar) → create `src/pages/XxxPage.tsx` → add its import to `routes/lazyPages.ts` and the lazy route to the page slot under `AppLayout` in `router.tsx`.

### App shell (`AppLayout`)

| Part | Component | Behavior |
|---|---|---|
| Sidebar | `components/layout/Sidebar.tsx` | ≥ `lg` (1024px): fixed 256px column. Below `lg`: off-canvas drawer opened by the top bar's menu button. Closes on link click, Escape or backdrop click. Moves focus into the drawer, locks page scroll, and auto-closes if the window grows to desktop size. |
| Top bar | `components/layout/Topbar.tsx` | Sticky. Breadcrumb ("Scholara › Section"), `SearchCombobox` (field ≥ `lg`; below `lg` an icon button reveals a search row with its own combobox), `NotificationBell`, `ProfileMenu`. Reads which popover is open from the shared `useTopbarPopover` store (search, bell or profile: only one at a time; tied to the page it was opened on, so any navigation closes it; a page can open one with `setTopbarPopover`, e.g. the Overview's "N more in notifications", D-033) and the search shortcut ("/" or Ctrl/⌘+K: focuses the desktop field, or opens the search row below `lg`; ignored while typing in a field, while a dialog or the menu drawer is open). |
| Bell panel | `components/layout/NotificationBell.tsx` | Bell with unread dot (label includes the count) that toggles the notification panel: header with unread count + Mark all as read, All/Unread filter, rows grouped Today/Earlier, footer link to the notification settings. Clicking a row marks it read and opens what it is about (`lib/notificationTarget.ts`). Closes on Escape, outside click and route change; focus returns to the bell. |
| Profile menu | `components/layout/ProfileMenu.tsx` | Avatar (photo or initials) + name (preferred name if set; shown ≥ `xl`). Popover: large avatar, name, email, a details list (student number, university, faculty, major, year, semester; empty ones hidden), a Theme row (Light/Dark/System), "Profile & settings", "Change photo" (lands on the upload button) and, after a divider, **"Sign out"**. It has no confirmation of its own, but it is an in-app navigation to `/login` with `SIGN_OUT_STATE` (`features/auth/signOutNavigation.ts`), so Settings with unsaved changes shows its usual "Leave without saving?" first (Stay = still signed in on Settings). When the navigation goes through, `RedirectIfSignedIn` renders `SignOutOnArrival`, which signs out, queues "You’ve signed out." and replaces the history entry without the marker (Back/Forward can't sign out again). Leaving `AppLayout` resets the drawer, bell, search and menu. Closes on outside click / Escape (`useDismiss`) and route change. |
| Content | `<main id="main-content">` | `max-w-7xl`, padding `px-4 py-6` → `sm:px-6` → `lg:px-8 lg:py-8`. A "Skip to content" link targets it. `ScrollRestoration` resets scroll on navigation. |

`AppLayout` reads the student (`useCurrentStudent`) and passes it to the sidebar and top bar; the bell reads the notification store itself. **Every page starts with `<PageHeader />`** (the page's only `h1`).

## Errors and updates (D-065)

| Part | Where |
|---|---|
| Error screen | `pages/ErrorPage.tsx`: a 404 → `NotFoundPage`; a page file that couldn't load → recovery first; anything else → "Something went wrong" (Reload, Go to Overview; details only in development) |
| Recovery | `lib/pageRecovery.ts` (recognising the error, the connection check, the reload guard); `lazyPage` in `routes/lazyPages.ts` turns a failed file into a `PageLoadError` |
| Reports | `services/errorReporting.ts` (`reportError(error, kind)`, listeners for uncaught errors), `lib/errorReport.ts` (cleaning, limits) |

**After a new deploy**, the first page opened in an old tab can't load its file. The tab then reloads once and shows that page in the new version:

1. Can the app be reached? If not: "This page couldn't load. Check your connection and reload."
2. Unsaved changes open, or just reloaded automatically? Then "Scholara was just updated. Reload to get the latest version."
3. Otherwise reload. The address has already changed, so the student lands on the page they clicked.

**A new page with a form** that warns before leaving uses `useUnsavedChanges(unsaved)`; that also stops the automatic reload.

**Reports:** supabase mode adds a row to `error_reports`; mock mode writes to the console. Never put a student's text into an error message without quotes: the cleaning removes quoted text, emails, tokens and ids, but can't recognise anything else.

**Reading the reports:** see "Step 8" of "Putting Scholara online".

## Time zones and formats (D-068)

- **The student's zone decides the calendar.** A `Date` is an instant; "which day is it" is asked in the active zone of `lib/timeZone.ts` (`getTimeZone()`). It is set from the profile (`setCurrentStudent`, the services' `getCurrentStudent`), remembered in `localStorage` `scholara-time-zone` so the first paint after a reload already uses it, and reset to the device zone when the account changes. Pages never read the device zone for dates.
- **Use the helpers in `lib/dates.ts`,** never `getDate()`/`getDay()`/`setHours()`/`toLocale*()` or `new Date(y, m, d)`: `startOfDay`, `startOfWeek` (Monday), `addDays` (keeps the clock time across daylight saving), `calendarDaysBetween`, `dayParts`, `weekdayIndex`, `dateAt(y, m, d, minutes)`, `atMinutes`, `minutesOfDay`, `parseDateInputValue` / `toDateInputValue` / `toTimeInputValue` for form fields.
- **Formats:** `formatDateWith(value, options)`, `formatDateRange`, `formatTimeRange` ("10:00–11:30" in en-GB, "10:00 – 11:30 AM" in en-US), `formatClock(minutes)` for hour labels, `lib/numbers.ts` for hours, grades, percents and file sizes. All use `Intl` with the browser's locale (`undefined`) and the active zone; formatters are cached.
- **A zone change re-mounts the page:** `AppLayout` subscribes to the zone (`useSyncExternalStore(subscribeTimeZone, getTimeZone)`) and keys `<Outlet>` on it (on Settings the key stays, so the form isn't reset).
- **Choices:** `studentService.getTimeZoneChoices()` = the browser's zones (`browserTimeZones()`) that Postgres also knows (`public.time_zone_names()`, cached per load); the mock returns the browser's list. `updateStudentTimeZone(zone)` saves only the zone (the Overview notice's "Use"). The database trigger refuses anything else (22023).
- **The notice:** `shouldShowTimeZoneNotice(studentZone, deviceZone)`; "Keep" stores the device zone in `localStorage` `scholara-time-zone-kept` (try/catch).
- **Demo mode:** `MOCK_TIME_ZONE = 'Asia/Amman'` (`data/mock/dateHelpers.ts`); the mock data's dates are built in Amman, so the demo looks the same on any device.
- **Week start (D-069):** `lib/weekStart.ts` works like the zone: `getWeekStart()` (Saturday, Sunday or Monday), set from `student.preferences.weekStart` where the zone is set, remembered in `localStorage` `scholara-week-start`, reset with the account. `startOfWeek` reads it, so every "this week", weekly target, pace fraction, teaching week and month-grid row starts on that day at 00:00 in the student's zone. Show weekdays with `orderedWeekdays()` (never `WEEKDAYS`, the stored Monday-first order). `teachingWeekNumber`/`teachingWeekBounds` accept any day of week 1 (a stored `teaching_week_one` is a Monday). `AppLayout`'s page key also includes the week start.

## Data flow (two data sources, D-053)

```
Page / component  →  service function (src/services)  →  mock data (src/data/mock)          VITE_DATA_SOURCE=mock (default)
                                                     ↘  Supabase (src/services/supabase)  VITE_DATA_SOURCE=supabase
```

The data source is chosen **at build time** (`VITE_DATA_SOURCE`, see `.env.example`). Each service declares an interface (e.g. `StudentService`), keeps its mock implementation in the same file, and picks one with a written-out constant: `export const { getCurrentStudent, … }: StudentService = IS_SUPABASE ? supabaseStudentService : mockStudentService` (`IS_SUPABASE` from `services/dataSource.ts`). Vite writes the variable into the code, so the bundler drops the other branch: mock builds contain no supabase-js and no Supabase service code (only a few small mapping helpers). A function such as `pick({ mock, supabase })` would keep both, so don't wrap the comparison. Pages, features and stores never know which one runs. **Moved so far (parts 1–5):** auth, student (profile, preferences, checklist, photo), notification settings, courses, assignments, projects, exams, progress, study sessions, study tasks and materials. The calendar, notifications and conversations still use their mock implementation in supabase builds until part 6.

**Shared client state** (no library, D-025/D-026/D-027): small module-level stores read with `useSyncExternalStore`:
- **Cleared on sign-out:** `useCurrentStudent` and `useNotifications` register a reset with `onAccountChange` (`hooks/useAuth.ts`). It runs when the account signs out or another account signs in (e.g. in another tab), after the new auth state is set; a load still running for the old account is ignored (a generation counter), and mounted users reload for the new account. Add the same to any new store that holds the student's data.
- `hooks/useCurrentStudent.ts`: loads the student once through `getCurrentStudent()`; `refreshCurrentStudent()` loads them again after a semester-calendar change (the current week may have moved); `setCurrentStudent(student)` (called by Settings after a save) updates every user at once, so the greeting, profile menu and AI Assistant welcome show a new preferred name or profile photo immediately.
- `hooks/useNotifications.ts`: the notifications **and** the notification settings, loaded once through the services. `useNotifications()` returns what the student sees (types switched off in Settings hidden; overdue always shown), with `unreadCount`. `markNotificationAsRead(id)`, `markNotificationAsUnread(id)` (Undo), `markAllNotificationsAsRead()` and `saveNotificationSettings(patch)` update every user at once (optimistic, revert on failure). The bell, its panel, the Overview reminders card and Settings → Notifications all use it.
- `hooks/useAuth.ts` (D-031, D-058): `{ status: 'loading' | 'signed_in' | 'signed_out', userId, signedOutByUser, passwordRecovery }`. It doesn't know the data source: `startAuth()` (`authService`, called once by `main.tsx`) publishes the session with `setAuthState`. Mock: the flag `localStorage['scholara-session'] = '1'` (never an email, password or token), other tabs via the `storage` event. Supabase: `onAuthStateChange` (the stored session, email links, other tabs, refreshes). Read by the route guards and `/reset-password`.
- `hooks/useToast.ts` → `queueToast(message)`: a one-shot toast for the next page that mounts `useToast()` (used for "You’ve signed out." on `/login` and the welcome toast on the Overview).
- `hooks/useTheme.ts`: the theme preference (`localStorage` key `scholara-theme`, via `lib/theme.ts`). Listens to the OS `prefers-color-scheme` change (for `system`) and the `storage` event (other tabs). The inline script in `index.html` applies the stored theme before React loads.

- Pages/components **never import mock data directly**. They call service functions.
- Service functions should be `async` and return typed data (e.g. `getCourses(): Promise<Course[]>`), even with mocks. Swapping in the real API then changes nothing above the service layer.
- Mock services use `mockResponse()` (`src/services/mockApi.ts`). It returns a **deep copy** after a **200 ms delay**, so the UI must handle loading states, and UI code can never mutate the shared mock arrays.

### Services (current)

| File | Functions |
|---|---|
| `authService.ts` | **Both sources (D-031, D-058).** `startAuth()`, `signIn(email, password)`, `signUp({ firstName, lastName, email, password })` → `{ status: 'signed_in', student } \| { status: 'confirm_email' }`, `resendConfirmation(email)`, `requestPasswordReset(email)`, `updatePassword(password)`, `signOut()`, `getDemoSignInEmail()` (null in supabase mode), `SENDS_EMAILS`. Failures are `AuthFailure`s (`services/authErrors.ts`) with a code and a safe message: one generic `SIGN_IN_ERROR` for a wrong email or password, `EMAIL_NOT_CONFIRMED_ERROR` only after the right password, rate limits, weak or reused passwords; raw server messages are never shown. **Mock:** the email must match the mock student's and the password have ≥ 8 characters; sign-up renames the mock student and signs in; nothing is emailed. **Supabase:** Supabase Auth (see "The Supabase layer → Auth"). Passwords are never stored or logged by the app. |
| `studentService.ts` | `getCurrentStudent()`, `updateStudentProfile(patch)` (trims; an empty `preferredName` clears it), `updateStudyPreferences(prefs)` (rejects without at least one time of day and one study day; marks the setup checklist's preferences step done), `updateSemesterSetup(changes)` (D-046: "Looks good", plan accepted, Hide), `updateStudentAvatar(dataUrl)` (a WebP/JPEG/PNG data URL; Supabase: stored in the `avatars` bucket, D-071) and `removeStudentAvatar()`. Checks shared by both sources: `studyPreferencesProblem`, `avatarProblem` (`lib/student.ts`). **Mock:** in memory. **Supabase:** `profiles` + `preferences` (+ the course ids); `currentWeek` from the semester calendar's start of classes, else from `teaching_week_one` (D-062); a changed email goes through Supabase Auth and shows as `pendingEmail` until both confirmation links are opened. |
| `notificationSettingsService.ts` | `getNotificationSettings()`, `updateNotificationSettings(patch)` (overdue alerts are always kept on). **Mock:** in memory. **Supabase:** three columns of `preferences` (a type missing from the stored object counts as on). Stored only; reminders don't read these settings yet. |
| `courseService.ts` | **Both sources (D-059).** `getCourses()`, `getCourseById(id)` (supabase: undefined for a non-uuid id, e.g. an old mock link), `createCourse(input)`, `updateCourse(id, input)` (class times replaced as a whole). Both also save the input's `weeklyGoalHours` in the course's `StudyProgress` (D-064; absent = unchanged), `deleteCourse(id)` (with everything that belongs to it, D-055), `getCourseDeletionImpact(id)` (counts for the confirmation). Shared rules in `lib/courses.ts` (`courseInputProblem`, `cleanCourseInput`, `suggestedWeeklyGoal`, `isWeeklyGoal`). **Mock:** in memory, ids `course-own-N`, the cascade done by hand. **Supabase:** `courses` + `class_meetings`; saving goes through `rpc('save_course')`, deleting cascades in the database. |
| `assignmentService.ts` | **Both sources (D-060).** `getAssignments()`, `getAssignmentsByCourse(courseId)`, `createAssignment(input)`, `updateAssignment(id, changes)`, `deleteAssignment(id)` and `updateAssignmentStatus(id, status)` ("submitted" records `submittedAt`, an open status clears it; refused for graded work: `GRADED_STATUS_FOLLOWS_GRADE`). Every item can be edited and deleted. `changes.grade` (D-066): `{ grade, maxGrade }` makes it "graded", `null` clears the grade ("graded" → "submitted"), absent leaves it; checked by `gradeProblem` (`lib/studentItems.ts`) in both sources. **Mock:** in memory (lasts until reload). **Supabase:** `assignments`; the table checks the grade rules too, and the database unlinks sessions of a deleted assignment. |
| `projectService.ts` | **Both sources (D-060).** `getProjects()`, `getProjectsByCourse(courseId)` (with their milestones, in order), `createProject(input)`, `updateProject(id, changes)`, `deleteProject(id)` and `updateProjectStatus(id, status)`; grades as for assignments. Milestones are read only in the app. **Supabase:** `projects` + `project_milestones` (read together; deleted with the project). |
| `examService.ts` | **Both sources (D-060).** `getExams()`, `getExamsByCourse(courseId)`, `createExam(input)`, `updateExam(id, changes)`, `deleteExam(id)`; `changes.grade` as for assignments, without a status. `setExamCoverage(id, coverage \| null)` (D-044): the student's planning input; null = back to the default; checked by `coverageProblem`. **Supabase:** `exams` (`starts_at` → `date`; coverage in `coverage_from_week`/`coverage_to_week`). |
| `studySessionService.ts` | **Both sources (D-061).** `getStudySessions()` (sorted by start), `getStudySessionsByCourse(courseId)`, `updateStudySessionStatus(id, status)`, `createStudySession(input)` (planned; `isAutoGenerated` + `reason` for an accepted suggestion, D-043), `updateStudySession(id, changes)` (keeps `reason`) (a key set to `undefined` clears `relatedTo`/`notes`; rejects end ≤ start), `deleteStudySession(id)`, `applyStudySessionBatch({ put, remove, add })` (D-048: validates, then applies everything at once and returns `{ added, put, removed, undo }`, where `undo` is the opposite batch; `updateStudySession` clears `detached` when it is set falsy), `newSeriesId(sessions)`. **Mock:** in memory. `unlinkSessionsFrom(ref)` (mock only): the **one place** that unlinks sessions when an item is deleted (D-030): they stay, keep their title and type, and lose `relatedTo`. Used by every mock delete (assignments, projects, exams, materials, custom tasks). **Supabase:** `study_sessions` + `session_series`; creating, deleting and batches go through `rpc('apply_session_batch')`; only completion is stored; links are cleared by the database. |
| `studyTaskService.ts` | **Both sources (D-061).** `getStudyTasks()`, `createStudyTask(input)`, `updateStudyTask(id, changes)`, `deleteStudyTask(id)` (its sessions stay, unlinked). **Supabase:** `study_tasks`. |
| `notificationService.ts` | **Both sources (D-062).** `getNotifications()` (newest first), `markNotificationRead(id)`, `markNotificationUnread(id)` (Undo), `markAllNotificationsRead()`. **Mock:** in memory. **Supabase:** `notifications`. Nothing creates notifications yet (reminders are a later backend step), so a new account's bell is empty. |
| `courseMaterialService.ts` | **Both sources (D-061).** `getCourseMaterials()`, `getMaterialsByCourse(courseId)`, `getMaterialFile(id)` (the uploaded `File`, for the study estimate, or null), `getMaterialFileLinks(id)` (open and download links, or null; Supabase: signed for 60 s with `expiresAt`, renewed by the details dialog; mock: this tab's object URL with `release`), `FILES_ARE_STORED` (true in supabase mode: the upload form drops its "kept in this tab" note). **Write:** `uploadMaterialFile(input)` (checks type, size and the file's first bytes, then throws a `FileRefusedError` with a message for the student; mock: the `File` is kept in this tab; Supabase: stored first, then the row, D-071), `createLinkMaterial`, `createNoteMaterial`, `updateMaterial(id, changes)` and `deleteMaterial(id)` (delete also unlinks sessions), `setMaterialStudyPlan(id, plan \| null)` (no `estimatedMinutes` = follow the study estimate, D-041), `saveMaterialAnalysis(id, analysis)` (keeps the student's edit) and `setEstimateOverride(id, override \| null)` (any material: estimates are the student's planning data). The upload checks are shared (`readUploadFile` in `lib/materialFiles.ts`). **Supabase:** `materials` (summary, study plan, analysis and edit as JSON); the file is in the `materials` bucket at `<user id>/<material id>.<ext>` (`materials.file_path`), removed with its material or its course. A material from before step 3d has no `file_path`: the details say "File not stored yet. Upload again to open it." |
| `studyProgressService.ts` | **Both sources (D-060), read only** (the course service saves the weekly target, D-064). `getStudyProgress()` (in the order of the courses), `getStudyProgressByCourse(courseId)` (undefined without a record). **Supabase:** `study_progress`. |
| `dataChanges.ts` | **The change signal (D-060).** `announceWrites(service, writes)` wraps a service's writes so each successful one calls `notifyDataChange()`; `onDataChange(listener)` subscribes. Used by the course, assignment, project, exam, study session, study task, material, calendar and conversation services (both sources); the top-bar search index listens. |
| `conversationService.ts` | **Both sources (D-062).** AI Assistant history. `getConversations()` (most recently active first), `createConversation({ title, context? })`, `addMessage(id, message)` (adds ID + time, updates `updatedAt`), `renameConversation(id, title)` (trimmed, ≤ 80 characters, `lib/conversations.ts`), `setConversationContext(id, context \| null)`, `deleteConversation(id)`. **Mock:** in memory. **Supabase:** `conversations` + `messages` (read in pages of 1000); a trigger moves `updated_at` with each message; a deleted course or material only clears the link. |
| `academicCalendarService.ts` | **Both sources (D-062).** The semester calendar (D-037). `getAcademicCalendar()` (**null** until the student imports or adds a date), `saveAcademicCalendar({ events, fileName?, semester?, keepUpload? })` (replaces the whole calendar; events sorted; `semester` also renames the profile's semester, `keepUpload` keeps the earlier upload's time and file: the dates form, D-070), `addAcademicEvent(event)` (creates the calendar if needed), `updateAcademicEvent(id, changes)` (empty optional fields are removed; the confidence is dropped, the student has checked it), `deleteAcademicEvent(id)`, `clearAcademicCalendar()` (and its stored file), `getCalendarFileLink()` (a 60 s signed download link to the imported file, or null; mock: always null). `saveAcademicCalendar` also takes `file` (the imported file: stored in the `calendars` bucket, D-071). **Mock:** in memory, IDs `cal-N`. **Supabase:** `academic_calendars` + `academic_events`; replacing and adding go through `rpc('save_academic_calendar')` and `rpc('add_academic_event')`. After a save the pages call `refreshCurrentStudent()`, because the current week follows the calendar. |
| `aiService.ts` | **AI features that read documents (D-038).** `extractAcademicCalendar(input, { signal, referenceDate, teachingWeekStart? })`: `input` is `{ kind: 'file', file }` or `{ kind: 'text', text }` → `{ events: ExtractedAcademicEvent[], warnings, demo }`. Checks type, size and signature first. Mock: `.ics` and pasted text are really parsed (`lib/calendarParsing`); PDF, Word and photos return the sample calendar (`lib/sampleCalendar.ts`, built from the student's own week and exams) after ~1.2 s with `demo: true`. Cancel with the `AbortSignal` (rejects with an `AbortError`). The backend contract (`POST /ai/calendar-extract`) is in the file's comment. `analyzeMaterial(material, file \| null, { signal, courseCode })` → `MaterialAnalysis` (D-041, D-042): the study estimate. Mock: lengths read for real where possible (PDF pages, .pptx slides, .docx saved pages, a note's words; without the file, the length found before is kept), else from the file size; difficulty from type, course level and title words; ~0.9 s, `demo: true`, abortable. Contract (`POST /ai/material-analyze`) in the comment. |
| `assistantService.ts` | **The AI boundary.** `getAssistantStatus()` (`{ connected, label, conversationsSaved }`; not connected in either source; `conversationsSaved` is true in supabase mode) and `requestAssistantReply(request)` (`{ action, style, prompt, context? (IDs), history }` → `{ content, source }`). Mock: delegates to `demoAssistant.ts` (`buildDemoReply`), which returns a reply that says it is a demo and only quotes real data (course description, the material's saved summary), after 900 ms. See "Connecting a real AI provider" below. |

Add new query functions here (e.g. `getUpcomingDeadlines()`) when a page needs them, instead of filtering raw data in many components.

## Data model

Types live in `src/types/` (one file per entity). Import them from the barrel with `import type { Course, Assignment } from '@/types'`.

### Entities

| Entity (type) | File | What it represents | Key fields |
|---|---|---|---|
| `Student` | `student.ts` | The signed-in student | `preferredName?`, `academicYear` (`AcademicYear`: 1–6 or `'postgraduate'`), `enrolledCourseIds`, `preferences` (`StudyPreferences`: daily hours, preferred times, max session length, `studyDays`), `currentWeek`, `setup?` (`SemesterSetup`, D-046: `preferencesChecked?`, `planAccepted?`, `checklistHidden?`) |
| `NotificationSettings` | `notificationSettings.ts` | Which notifications the student wants | `enabledTypes` (per `NotificationType`), `reminderLeadDays` (per `Complexity`), `emailEnabled` |
| `Course` | `course.ts` | An enrolled course | `code`, `instructor`, `color` (`CourseColor` key), `meetings` (weekly class timetable) |
| `Assignment` | `assignment.ts` | Coursework | `courseId`, `type`, `dueDate`, `status`, `complexity`, `priority`, `estimatedHours` (0 = not set), `weight` (0 = not set), `maxGrade`, `grade?` (present exactly when `status` is `graded`, D-066) |
| `Project` | `project.ts` | Long-running project with milestones | `courseId`, `status`, `complexity`, `estimatedHours` (0 = not set), `weight`, `teamMembers`, `milestones[]`, `maxGrade`, `grade?` (as for assignments) |
| `Exam` | `exam.ts` | Quiz / midterm / final | `courseId`, `type`, `date`, `durationMinutes`, `location` (may be empty), `topics`, `weight`, `grade?`, `coverage?` (`ExamCoverage` `{ fromWeek, toWeek? }`: the teaching weeks it covers, set by the student; absent = the default rule, D-044) |
| `StudySession` | `studySession.ts` | One block in the personal study schedule | `courseId`, `start`, `end`, `type` (incl. `other` for a custom topic), `status`, `relatedTo?` (what it studies), `isAutoGenerated` (true = an accepted "Plan for me" suggestion, D-043), `notes?`, `reason?` (why Scholara suggested it), `repeat?` (`{ seriesId, rule: RepeatRule, slot }`: an occurrence of a repeating session, D-048), `detached?` (changed by the student on its own; series edits leave it alone) |
| `StudyTask` | `studyTask.ts` | A custom study task the student adds in the Study Planner | `courseId`, `title`, `estimatedMinutes?`, `priority?`, `createdAt` |
| `AppNotification` | `notification.ts` | Reminder / in-app notification | `type`, `read`, `priority`, `courseId?`, `relatedTo?` |
| `CourseMaterial` | `courseMaterial.ts` | A course resource: a **file** (PDF, PowerPoint, Word), an external **link** or a personal **note** (union on `kind`) | `courseId`, `title`, `type` (slides/notes/reading/lab_sheet/past_exam), `kind` + `fileName`/`fileType`/`fileSizeKb` \| `url` \| `body`, `week?`, `summary?`, `studyPlan?` (on the planner's To Schedule list: `estimatedMinutes?` (absent = follow the study estimate), priority?, complexity?), `analysis?` (`MaterialAnalysis`, D-041: chapters?, sections?, pages?/slides?, topics?, `difficulty` 1–10, `complexity`, `estimatedMinutes`, `reasons`, `confidence`, `analyzedAt`, `demo`), `estimateOverride?` (the student's complexity?/estimatedMinutes?/chapters?, `editedAt`) |
| `StudyPlan` | `studyPlan.ts` | "Plan for me" output (D-043), **never stored** (page state until accepted) | `horizon` (`PlanHorizon`: week / two_weeks / until_exams), `targets` (`PlanTarget`: key, kind exam/assignment/project, courseId, label, deadline, readyBy, relatedTo?), `suggestions` (`SuggestedSession`: id, targetKey, courseId, title, type, start, end, relatedTo?, reason, longerDay, isFinalReview), `shortfalls` (`PlanShortfall`: minutes, text "… about 5 h short", urgent), `summary` (`PlanSummary`: counts, minutes, text, undatedText, shortfallText), `options` (`PlanOptions`: extraTimes?, extraDays?, longerDays?, for this plan only), `fixes` (`PlanFix`: kind times/days/longer_days, label, minutes, text, options) |
| `StudyProgress` | `studyProgress.ts` | Per-course study progress | `courseId`, `weeklyGoalHours`, `topicsCompleted/totalTopics`, `currentGrade`, `weeklyHistory[]` |
| `AcademicCalendar` | `academicCalendar.ts` | The semester's important dates (D-037) | `semester`, `uploadedAt?`, `fileName?`, `events[]` |
| `AcademicEvent` | `academicCalendar.ts` | One important date or period | `title`, `category` (`AcademicEventCategory`: semester/classes start and end, holiday, break, registration, add/drop, withdrawal, midterm/final period, exam day, other), `start`/`end?` (**date-only** `"YYYY-MM-DD"`, end inclusive), `precision` (`day` \| `range` \| `week` \| `month`; week and month = dates TBA), `courseId?`, `note?`, `source` (`calendar_upload` \| `student`), `confidence?`, `originalText?` |
| `Conversation` | `assistant.ts` | One AI Assistant chat thread | `title`, `createdAt`, `updatedAt`, `context?` (`ChatContext`), `messages[]` |
| `ChatMessage` | `assistant.ts` | A message in a conversation (union on `role`) | `content` (plain text: blank line = paragraph, `- ` = list item), `createdAt`; user: `action` (`AssistantAction`), `style` (`ResponseStyle`: simple/detailed/exam), `context?`; assistant: `source` (`demo` \| `ai`) |

Shared primitives (`common.ts`): `ID`, `ISODateString`, `TimeString` ("HH:mm"), `Weekday`, `Priority`, `Complexity` (`low | medium | high`), `TaskStatus` (`not_started | in_progress | submitted | graded`), `StudentTaskStatus` (`TaskStatus` without `graded`: what a student picks directly; `graded` follows the grade), `GradeInput` (`{ grade, maxGrade }`, D-066), `RelatedItem` (`{ type: 'assignment' | 'project' | 'exam' | 'material' | 'task', id }`).

### Relationships

```
Student ──enrolledCourseIds──▶ Course (1 student : 5 courses)
Course ◀──courseId── Assignment | Project | Exam | StudySession | CourseMaterial | StudyProgress | StudyTask
StudySession  ──relatedTo?──▶ Assignment | Project | Exam | CourseMaterial | StudyTask
AppNotification ──courseId? / relatedTo?──▶ Course / Assignment | Project | Exam
Project ──milestones[]──▶ ProjectMilestone (embedded)
CourseMaterial ──summary?──▶ MaterialSummary (embedded)
Conversation ──context?──▶ Course (+ CourseMaterial)   ChatMessage (embedded) ──context?──▶ Course (+ CourseMaterial)
```

- `courseId` is the main foreign key. Everything belongs to a course.
- `relatedTo` is a typed reference `{ type: 'assignment' | 'project' | 'exam' | 'material' | 'task', id }`. A related item always belongs to the same course as the session/notification. The Study Planner treats an item as **scheduled** when at least one session points at it.
- IDs are readable and prefixed by entity: `course-cs301`, `asg-cs315-2`, `proj-cs340-1`, `exam-cs315-mid`, `ss-06`, `notif-03`, `mat-cs301-w10-slides`, `ms-cs340-1-3` (milestone), `task-cs301-1` (custom study task), `conv-2` (conversation), `msg-5` (chat message).
- `ChatContext` stores **IDs only** (`courseId`, optional `materialId`). The UI resolves them against the loaded courses/materials; a material that was deleted is simply ignored.

### Derived values (computed, never stored)

These are calculated from dates so they can never contradict the data:

| Value | Rule |
|---|---|
| Assignment/project **overdue** | `dueDate < now` and `status` is `not_started` or `in_progress` |
| Exam **upcoming/finished** | `date` vs now |
| Project **progress %** | completed milestones / total milestones |
| **Current-week study hours** | sum of `completed` study sessions this week |
| Study session **status** | set when mock data loads: past → `completed` (or `missed` if seeded as skipped), future → `planned` |
| A material's **effective estimate** (D-041) | `effectiveEstimate()`: each value of `estimateOverride` wins over `analysis`; difficulty = the analysis's score if still in the chosen band, else the band's middle (2/5/8) |
| A material's **planned time** in the Study Planner | `plannedMinutes()`: `studyPlan.estimatedMinutes` if the student set one, else the effective estimate |
| A course's **material workload** | `courseWorkload()`: sum of effective estimates, number of High, number not estimated yet |

These calculations live in `src/lib/` (generic: `isOverdue`, `calendarDaysBetween`, `toPercent`, date formatting) or in a feature's selectors file (page-specific), never inside components.

## Features (`src/features/<page>/`)

A page with several sub-components and its own data logic gets a feature folder. The page file in `src/pages/` stays thin: it loads data via the feature hook, derives view values with the selectors, and lays out the cards.

### Overview (`src/features/overview/`)

Layout and patterns: DESIGN_SYSTEM → Dashboard grid (D-033).

| File | Role |
|---|---|
| `useOverviewData.ts` | Loads student, courses, sessions, assignments, projects, exams, progress, the semester calendar (`calendar`, null without one) and materials (for the setup checklist) **in parallel through the services** (notifications come from the shared notification store). Exposes `setSessionStatus()` (optimistic → `updateStudySessionStatus`, reverts on failure) and `setTaskStatus(kind, id, status)` (optimistic → `updateAssignmentStatus` / `updateProjectStatus`; resolves to false and reverts on failure) and `updateSetup(changes)` (the checklist's "Looks good" and "Hide", D-046; also publishes the student with `setCurrentStudent`). |
| `overviewSelectors.ts` | Pure functions: `selectSetupSteps` (which of the 5 setup steps are done, D-046; courses since D-059), `selectFocusItems`, `selectWeekTimeline`, `selectStudyPlan`, `selectUpcomingExams`, `selectUpcomingDeadlines`, `buildOverviewSubtitle`, `selectUnreadReminders`. The course pace rows come from `lib/courseWeek.ts` (`selectCourseWeek`). |
| `overviewLayout.ts` | Grid classes (shared by the page and the skeleton). |
| `FocusCard`, `SetupSemesterCard`, `WeekTimeline`, `StudyPlanCard`, `NextExamCard`, `CoursePaceCard`, `RemindersCard` | Presentational cards (props in, no fetching). `SetupSemesterCard` is the "Set up your semester" checklist (D-046): courses added (D-059, "Add course" links to `/courses?add=1`), calendar imported, materials estimated, preferences checked, plan accepted; "N of 5 done"; shown until all are done or the student chooses Hide. |
| `OverviewSkeleton.tsx` | Static loading layout (timeline, the two columns, course pace). |

Derivation rules used by the Overview:
- **Focus card** (`selectFocusItems`): open assignments + projects past their due date, **oldest first** (same rule as the subtitle and Assignments). The first is shown; the rest are "+N more overdue" (→ `assignmentsTabPath('overdue')`). "Mark as submitted" (`HomePage`): `setTaskStatus(…, 'submitted')`, then the item's unread "overdue" notifications (`unreadOverdueNotificationIds`) are marked read; the toast's Undo restores the previous status and marks them unread again (`markNotificationAsUnread`).
- **This week** (`selectWeekTimeline`): the current Monday–Sunday week (`startOfWeek`, `addDays`, `isSameDay`); per day: `completed` hours (studied), `planned` hours, `missed` hours/count and `totalHours` = all three (sessions count on the day they start), and the deadlines that day: open assignments/projects (also overdue ones, on their due day) and exams; plus `dates`: semester calendar dates that **start** that day (a running period isn't repeated on every day). Week totals are the sums of the days, so "4 of 17 h studied" equals the planner's Completed / Planned tiles. Bars (D-036): outline = `totalHours`, fill = studied hours; all bars are scaled to the busiest day's `totalHours`, missed included (`maxDayHours`).
- **Today’s study plan:** sessions starting today (max 4). If fewer than 3, the next upcoming sessions are added under "Coming up" (labelled with their weekday; no completion toggle). The ring = completed ÷ today's sessions.
- **Next exam:** first exam whose start time is in the future. Days remaining = calendar days from today. With no exact exam ahead, the next exam period or exam day from the semester calendar that hasn't ended (`nextExamPeriod` in `lib/academicCalendar.ts`): its countdown (`countdownText`, "Starts in ~3 weeks", "In progress"), title and date text, a calm note for vague dates and "View in Semester calendar". Neither → the empty state.
- **Subtitle** (`buildOverviewSubtitle`, D-032/D-033): today's sessions part follows progress (none done: "Two study sessions today, about 2.5 hours."; some: "1 of 2 study sessions done, about 1 hour to go." (hours of the not-completed ones); all: "You finished both study sessions today."), then the number of **overdue** open assignments + projects (`selectUpcomingDeadlines(…, Infinity)`, `isOverdue`): "Nothing overdue. You’re on top of things." or "Two things need your attention." Counts 1–10 are spelled out (`spellCount`).
- **Course pace** (`selectCourseWeek` in `src/lib/courseWeek.ts`, rules in `src/lib/coursePace.ts`; shown with `components/course/PaceStatusTag`, the one pace-status display, also used by My Courses and Course Details), one row per course with a `StudyProgress` record:
  - *Hours done* = hours of `completed` sessions this week (Mon–Sun). *Target* = `StudyProgress.weeklyGoalHours`. Each course is measured against its own target. Updates live when a session is ticked.
  - *Expected by now* = target × fraction of the Mon 00:00 → Sun 24:00 week elapsed. Bar fill = done ÷ target; marker = expected ÷ target (both clamped 0–100%).
  - *Next deadline* (`selectNextDeadlines`, `NextDeadline.overdue`) = the oldest **overdue** open assignment/project if there is one, otherwise the earliest future item among open assignments, open projects and future exams. It drives the status and is shown on My Courses and Course Details (no longer in the Overview rows). An overdue item counts as `daysUntil ≤ −1`.
  - *Status* (`getPaceStatus`, D-032): On track if the gap (expected − done) is under 0.5 h, or less than 25% of the week has passed and nothing is due today/tomorrow or overdue. Otherwise Start today when the next deadline is ≤ 3 days away (or overdue), else Needs time. *Label* (`statusLabel` = `paceStatusLabel(status, now)`): "Start today" reads "Start tomorrow" from 20:00 (`PACE_LATE_HOUR`); `sessionDay` gives Course Details' "a session today/tomorrow helps".
  - *Order:* Start today → Needs time → On track, then by `riskScore = max(0, expected − done) / target × (1 + 7 / (daysUntil + 1))` descending. The card shows the first 3; "Show all" expands in place. All on track → one summary line.
  - Each row links to `/courses/:courseId`.
- **Reminders** (`selectUnreadReminders`): the 3 newest **unread** visible notifications, without "overdue" alerts (the focus card covers them; they stay in the bell). "N more in notifications" = total unread − shown; it opens the bell with `setTopbarPopover`. The card is hidden when nothing is shown.
- `useNow()` (`src/hooks/useNow.ts`) refreshes "now" every minute, so the greeting, date, countdowns and the 20:00 wording stay correct.

### My Courses (`src/features/courses/`)

| File | Role |
|---|---|
| `useCoursesData.ts` | Loads courses, sessions, assignments, projects, exams and progress **through the services** (in parallel). `addCourse(course, weeklyGoalHours)` shows a course just added. |
| `CourseFormModal.tsx`, `courseForm.ts` | Add course / Edit course (D-059): the form (code, title, instructor, credits, weekly study target (D-064), colour swatches, description, class-times rows) and its pure values/validation/conversion. `focusWeeklyGoal` opens it on the target ("Set a weekly target"). Also used by Course Details. |
| `courseFilters.ts` | Pure search/filter logic: `filterCourses(items, query, filter)`. Search uses the shared rule (`lib/search.ts`) over `courseSearchText`: code, title, instructor. Filter: `all` · `attention` (Needs time or Start today) · `on_track`. |
| `CourseCard.tsx`, `CoursesToolbar.tsx` | Presentational: one linked card per course; search field + pace filter (segmented buttons with counts). |
| `coursesLayout.ts`, `CoursesSkeleton.tsx` | Grid classes (1 column, 2 from `md`) and the loading layout. |

- Card values come from **`selectCourseWeek`** (`lib/courseWeek.ts`), so hours, status and next deadline are identical on the Overview and My Courses. The list is shown in enrollment order (not risk order). Every course appears (`everyCourse`): one without a weekly target has `hoursTarget` 0 and shows "No weekly target yet" (D-064).
- **Add course** (D-059): the header button, the empty state's button and `/courses?add=1` (`ADD_COURSE_PATH`, the Overview checklist) open `CourseFormModal`; closing removes the param with `replace`. Saved → toast "CS101 added." with **Open**.
- The count in the header is `courses.length` from `getCourses()`.

### Course Details (`src/features/courseDetail/`)

One page component serves every course: `useParams()` reads `courseId` and the hook loads only that course's data.

| File | Role |
|---|---|
| `useCourseDetailData.ts` | Loads the course, its progress, sessions, assignments, projects, exams and materials through the **`…ByCourse` / `getCourseById`** services (in parallel). Returns `{ state, replaceCourse }`: `state` is `loading` / `not_found` / `error` / `ready`; `replaceCourse` shows the course as just edited. The result is tagged with its `courseId`, so switching courses shows loading instead of the previous course's data. |
| `courseDetailSelectors.ts` | `selectUpcomingAssessments` (open assignments/projects incl. overdue + exams not yet started, soonest first, with status, complexity and an `overdue` flag), `selectCourseSessions`, `selectMaterials` (newest week first). Session badges, type labels and file sizes come from `lib/sessions.ts`, `lib/labels.ts` and `lib/materials.ts`. |
| `CourseDetailHeader`, `CourseOverviewCard`, `AssessmentsCard`, `StudyActivityCard`, `MaterialsCard`, `CourseDetailSkeleton` | Presentational. |

`MaterialsCard` shows the course's material workload in its header ("About 5 h of material · 1 high-complexity · Newest week first", `courseWorkload`, D-041) and each row's study estimate (`StudyEstimateMeta`).

`CourseDetailPage` passes `CourseOverviewCard` the course's row from `selectCourseWeek` (same status as the Overview and My Courses) and explains it in one sentence: hours studied, the hours that keep you on pace, then the overdue item ("… is overdue. Submitting it comes first.") or, for Start today, "A deadline is coming up, so a session today helps." Its "Next deadline" shows an overdue item first ("Overdue by N days").

- **Edit course / Delete course** (D-059) sit in the header before "Back to My Courses". Edit loads the student's courses (for the duplicate-code check) and opens `CourseFormModal`. Delete (courses the student added only) loads `getCourseDeletionImpact` and asks in a `ConfirmModal` that lists what goes with it (`courseDeletionLines`); then My Courses opens (`replace`) with "CS101 deleted." (`queueToast`). The header leaves out an empty instructor.
- **This week** (overview card) uses `selectCourseWeek` with this course's data, so hours, status and next deadline match the Overview and My Courses. Without a `StudyProgress` record the card shows an empty state.
- Assessment, session and material rows are **not links** (no detail pages). Card-level links go to the existing Study Planner and Study Materials routes; "All materials" opens Study Materials filtered to the course.
- Type labels for assignments/exams come from `lib/labels.ts` (`ASSIGNMENT_TYPE_LABEL`, `EXAM_TYPE_LABEL`), shared with the Overview, Assignments and search.

### Assignments (`src/features/assignments/`)

| File | Role |
|---|---|
| `useAssignmentsData.ts` | Loads courses, assignments, projects, exams, sessions and the semester calendar's events (for teaching weeks) **through the services** (in parallel). `setCoverage(examId, coverage \| null)` saves an exam's "Covers" weeks (D-044). Exposes `addItem()` (assignment, project or exam: saves, then appends the saved record), `editItem(ref, input)` and `deleteItem(ref)` (student items only; a delete also unlinks the page's copy of its sessions), and `setTaskStatus()` (optimistic, reverts on failure). |
| `lib/assessments.ts` | Shared with Course Details and search: `toAssessmentItems` (assignments + projects + exams → one item shape with category, type label, course, days remaining, derived status, complexity), categories with labels/icons, `ASSESSMENT_STATUS_BADGE`, `itemDateText`, `assessmentSearchText` (title, type label, course code and title). |
| `assignmentSelectors.ts` | `sortAssessments`, `selectSummary`, tabs (`ASSESSMENT_TABS`, `matchesTab`), filters (`matchesFilters`; search uses the shared rule over `assessmentSearchText`), `selectRelatedSessions`, `dueText`. |
| `assignmentForm.ts` | Form values for every kind, `NEW_ITEM_TYPE_GROUPS`, `itemKind`, `validateAssignmentForm(values, { now, original })` (parses the due date and topics internally), `toAssessmentInput`, `valuesFromItem` (edit prefill). |
| `AssignmentSummary`, `AssignmentsToolbar`, `AssignmentList`, `AssignmentFormModal` (add + edit), `AssignmentDetailsModal`, `ExamCoverageRow`, `CategoryIcon`, `AssignmentsSkeleton` | Presentational. `ExamCoverageRow` is the exam details' "Covers" row (midterms and finals not graded yet): "Weeks 1–11 (default) · Edit" → From / To week ("The last week" = open-ended), All weeks, Reset to default. |

Rules (DECISIONS D-021, D-030, D-066):
- **Categories:** Assignment = homework/problem set/lab/report · Quiz = quiz-type assignments + quiz exams · Project · Exam = midterm/final.
- **Status:** Completed = `submitted`/`graded` · Overdue = open and due date passed (derived) · otherwise the stored `not_started`/`in_progress`. Exams: Scheduled before the start time, Completed after.
- **Summary (always all items, ignoring filters):** Total · Due soon = upcoming and due within **3** calendar days (`DUE_SOON_WITHIN_DAYS`) · Overdue · Completed.
- **Tabs:** All · Upcoming (not started / in progress / scheduled) · Overdue · Completed. Tab counts follow the search and filters.
- **Filters:** title search (every word, case-insensitive), course, type. "Clear filters" resets them (not the tab).
- **Order:** overdue (oldest first) → upcoming (soonest first) → completed (newest first).
- **Details:** rows open a modal with course (link to Course Details), date, complexity, status, estimated time and weight (when set), description (exam: topics, location, duration, and for midterms and finals not graded yet the "Covers" weeks, D-044), grade ("17.5 / 20 (88%)", `formatGrade`), and related study sessions (`session.relatedTo` = this item). Assignments/projects that aren't graded get a status picker (Not started / In progress / Completed → `submitted`); graded ones say "Clear the grade to change the status." Every item has Edit (secondary) and Delete (ghost, danger) in the footer.
- **Add** (`AssignmentFormModal`, D-030): title, course, type: Assignment (homework, problem set, lab, report, online quiz) · Project · Exam (in-class quiz, midterm, final). The fields follow the type:
  - Assignments/projects: due date (due 23:59 that day, not in the past), complexity, optional estimated hours (0.5–100, whole or half hours; used as the To Schedule estimate and session length), optional weight (0–100 %), optional description. Empty estimate/weight = 0 = "not set"; a new item's priority follows complexity, and an edit keeps the stored priority (D-067; there is no priority field).
  - Exams: date + start time (not in the past), duration (30–180 min), optional location, optional topics (one per line), optional weight. No complexity, status or priority (exams stay date-driven).
  - Errors show after the first submit, focus moves to the first invalid field. After saving, tab and filters reset so the new item is visible, and a confirmation appears. New items get readable IDs (`asg-cs301-4`, `exam-cs315-1`) and appear on the Overview ("Next exam" too), Course Details, the planner's To Schedule and search.
- **Edit** (every item): the same form, prefilled, titled "Edit assignment / project / exam". The kind can't change (other kinds' options are disabled, with a hint); the type within a kind can. A date that has passed may stay as it is, but a changed date can't be in the past. Saving (or Cancel) returns to the item's details; a "Saved changes" toast confirms.
- **Grade** (D-066, Edit only): "Grade (optional)" and "Out of", both or neither. Out of > 0, 0 ≤ grade ≤ out of, decimals allowed. Entering one sets `graded`, clearing it sets `submitted`. For an exam the fields show only once it is over: its list status is Completed (`toAssessmentItems`, the app's `now`), and a graded exam can't be moved to a later date without clearing the grade.
- **Delete** (every item): a ConfirmModal ("Delete this assignment/project/exam?") that says how many study sessions will stay without the link. The sessions are kept and unlinked (`unlinkSessionsFrom`). Afterwards: a toast, focus moves to the results line, tab and filters stay. A link or notification to the deleted item shows the "no longer available" toast.

### Study Planner (`src/features/planner/`)

| File | Role |
|---|---|
| `usePlannerData.ts` | Loads courses, sessions, assignments, projects, exams, materials, custom tasks and the semester calendar's events (`events`, empty without a calendar) **through the services** (in parallel). Exposes `createSession`, `updateSession` (optimistic, reverts and re-throws on failure), `deleteSession`, `applyBatch` (a series edit/delete or an Undo, applied at once through `applyStudySessionBatch`, D-048), `addTask`, `editTask`, `deleteTask` (also unlinks the page's copy of its sessions), `removeMaterialFromPlan`. |
| `plannerTime.ts` | Pure calendar maths (re-exports `minutesOfDay`/`atMinutes` from `lib/dates`): hour range (default 07:00–22:00), 56 px per hour, 15-min snapping, block positions/clipping, `findConflicts`, `overlappingIds`, `overlapLabel`/`overlapWhat` (wording for session and class overlaps), `layoutLanes` (overlapping blocks side by side), week helpers. |
| `plannerSelectors.ts` | `selectPlannerItems` (the "To Schedule" items), filters/grouping, `defaultSessionMinutes`, `sessionsInWeek`, `selectWeekSummary`, the phone agenda helpers `selectAgendaDays` (chips: today, session count), `sessionsOnDay` (time order) and `agendaDay` (picked day if in the shown week, else today / Monday), `statusAfterReschedule`, `canDragSession`. |
| `useCalendarDrag.ts` | Drag and drop on **Pointer Events** (no library, D-022): panel item → calendar, move a block, resize a block's bottom edge. Snaps to 15 min, shows a drop preview, auto-scrolls near the window edge, Escape cancels. Touch (D-049): a 400 ms long press picks a block up (move, or resize from the bottom edge); moving more than 8 px first is a swipe; a tap opens the details; page scrolling is blocked only while a block is picked up (a non-passive document `touchmove` listener). "To Schedule" items are mouse/pen only. |
| `sessionForm.ts` | Add/Edit form values (incl. the repeat fields), `validateSessionForm` (weekdays, until within one semester), `valuesToSessionInput`, `valuesToRule`, `sameRule`, `startRepeating`, `withDate` (length choices: `DURATION_OPTIONS` in `lib/sessions.ts`). |
| `SeriesScopeChoice`, `SeriesScopeModal` | D-048: the "This session / This and following / All in the series" radio group with each choice's count and notes (`scopeNotes`), and the dialog that asks it after saving an occurrence (over the form; Cancel goes back to the form). Deletes use the radio group inside the details' delete confirmation. |
| `MoveSessionForm` | D-050: Move in the details (day: today + 13, start: 15-min steps); the page sends the result through the drag path (overlap dialog, toast, Undo). |
| `plannerLinks.ts` | D-051: `parseWeekParam` (a day → its Monday, `'invalid'`, or null). |
| `DayAgenda` | Phones (below `md`, D-034): week toolbar, 7 day chips, the selected day's sessions as cards (tap → `SessionDetailsModal`), empty day → `EmptyState` + Add session for that day. The page renders it in `md:hidden` and the `WeekCalendar` in `hidden md:block`; the picked day is page state (`pickedDay`, reset when the week changes). |
| `AllDayStrip`, `ClassBlock`, `AcademicEventModal`, `OverlapWarning`, `ShowClassesToggle` | D-039 (the toggle: pressed/unpressed styles, used by the week toolbar and the phone agenda): the week's dates as bands above the grid; a faint, non-interactive class block; the read-only date dialog with "Open in Semester calendar"; the warning box listing overlapping sessions and classes (form and details dialogs). |
| `usePlanReview.ts` | "Plan for me" (D-043): `preview(horizon, options?)` (runs `planStudy` on the loaded data), `run(horizon, options?)`, `applyFix(fix)` (runs again with the fix's options, for this plan only, D-045), the pending suggestions (page state only), `accept` (→ `createSession` with `isAutoGenerated` + `reason`, Undo deletes it and restores the suggestion), `acceptAll` (saved together, one Undo), `skip`, `close`. The first acceptance records `setup.planAccepted` (D-046). |
| `PlanForMeModal`, `PlanReviewPanel` (+ `SuggestionItem`), `ShortfallSummary`, `SuggestionBlock`, `suggestionText.ts` | The dialog (horizon, live summary, "Suggest sessions"); the review list above To Schedule (the shortfall summary, groups per target, Accept / Skip, Accept all, Discard); the one summary of what doesn't fit, with the fixes, the Settings link and "Show details" (D-045); the ghost block on the week grid; shared labels (`suggestionLabel`, `suggestionShortTitle`, `targetDateText`, `optionsText`, `toSessionInput`). |
| `WeekCalendar`, `CalendarBlock`, `ToSchedulePanel`, `PlannerSummary`, `SessionFormModal`, `SessionDetailsModal`, `CustomTaskModal`, `PlannerSkeleton`, `plannerLayout.ts` | Presentational. (`ConfirmModal` moved to `components/ui/` once Study Materials needed it, and `ToggleChip` once the repeat days needed it.) |

Rules (DECISIONS D-022):
- **To Schedule items** come from real records only: course materials the student **added from Study Materials** (`studyPlan` set) or that a session already covers (slides and lab sheets → Lecture, readings → Chapter, notes and past exams → Revision), open assignments (Assignment) and projects (Project), including overdue ones, exams that haven't started (Revision, session title "Exam prep: …") and custom tasks (Custom). Estimate = `estimatedHours` (assignments and projects, when > 0), the material's `plannedMinutes()` (its own planner time, else the study estimate, D-041) or the task's `estimatedMinutes`. Complexity shown for assignments/projects and materials (`plannedComplexity()`), priority for custom tasks and materials when set (D-023).
- **Custom tasks** have Edit (pencil: `CustomTaskModal` in edit mode) and Delete (trash, scheduled or not, D-030). Deleting asks first; if sessions cover the task, the dialog says they will stay without the link.
- **Removing a material** from the panel (✕, only while unscheduled): it only loses its `studyPlan` and stays in Study Materials.
- **Scheduled** = at least one session's `relatedTo` points at the item. Scheduled items are hidden from the panel unless "Show scheduled" is on, and the form lists them under "Already scheduled (adds another session)". Scheduling one of those is the explicit "another session" choice.
- **New session length** from an item: materials (D-041) split their planned time by the student's longest session (`sessionSplit`: "About 3 h: plan 2 sessions of 1.5 h", shown as the form's hint) and start at one session of it; other items: the estimate rounded to 15 min, capped at 2 h; otherwise 1 h. Allowed lengths: 15 min to 6 h, ending by midnight.
- **Past:** a session can't **start** in the past (drop, move or form), unless its start time isn't changing (resizing, editing notes) or it is already completed. Moving a **missed** session to a time that hasn't ended makes it **planned** again.
- **Completed sessions** can't be dragged or resized (so recorded hours don't change by accident). They can still be edited through the form and un-completed.
- **Classes and dates (D-039):** classes from `Course.meetings` (not on holidays/breaks or outside classes start–end; every week without a calendar), shown unless "Show classes" is off (`useStoredFlag('scholara-planner-classes', true)`). Class overlaps are computed from all classes even while they are hidden.
- **Overlaps** are never resolved silently. A drag that would overlap opens a "Keep both / Cancel" dialog; the form shows a live warning and its button becomes "Save anyway". Overlapping blocks are drawn side by side with a warning ring, and a notice above the calendar counts them.
- **Weekly summary** (for the week shown): Planned = all sessions starting that week · Completed = `completed` sessions (same rule as the Overview's weekly progress, so totals match) · Remaining = `planned` sessions (missed hours are mentioned in the hint) · Sessions = count.
- **Repeating sessions** (D-048, `lib/sessionSeries.ts`): the form's Repeat section (Every week / Every 2 weeks, the days, Until, "Skip holidays and breaks", a live summary and the series overlap lines) creates one occurrence per day, all sharing `repeat.seriesId` (`nextSeriesId`: `series-N`). Blocks and agenda cards show a `Repeat` icon and "Repeats every week" in their accessible name; the details show "Every Monday until 18 Dec". Editing an occurrence asks for the scope (`seriesEditBatch`), deleting too (`seriesDeleteBatch`); a drag, Move or a "This session" edit marks it `detached`, and series edits leave it alone.
- **Deep links** (D-051): `?week=YYYY-MM-DD` opens that week (kept until the week changes); `?session=<id>` opens its week and details (phones: its day), and closing the details removes it. Unknown or invalid values show this week and a warning toast.
- After a drag, a Move and every delete, a toast offers **Undo** (deletes and series changes undo through the batch's opposite). The visible hours (From/To) are adjustable, and a notice offers "Show all hours" when a session falls outside them.
- **Plan for me** (D-043): the header's secondary button (or `/planner?plan=1`, `PLAN_FOR_ME_PATH`) opens the dialog. Suggestions show as ghost blocks (week grid; study times run 08–22 so they fit the default view, D-047; any outside it are counted in the neutral "outside the visible hours" notice) and as cards in the phone agenda, and are listed in `PlanReviewPanel`. While suggestions are pending, the side column isn't sticky, and leaving the page asks "Leave without accepting the suggestions?" (`useUnsavedChanges`).
- Writes go through the services into the in-memory mock, so the Overview, My Courses and Course Details see the changes until reload.

### Plan for me: `lib/studyPlan.ts` (D-043–D-045)

`planStudy(input: StudyPlanInput): StudyPlan` is pure and deterministic. It takes no React or services, and `now` is passed in.

- **Input:** `now`, `horizon`, `preferences` (the student's `StudyPreferences`), `weekOne` (Monday of teaching week 1, `teachingWeekOne` with the current-week fallback), `courses`, `exams`, `events` (semester calendar), `assignments`, `projects`, `materials`, `sessions`, and `options?` (`PlanOptions`, the fixes the student chose for this plan: extra times or days, longer days).
- **Output:** `StudyPlan` (see Data model): the targets in deadline order, the suggestions in time order (ids `suggestion:<target key>:<n>`), the shortfalls, the summary, the options used and the `fixes`. The horizon filters one full plan.
- **Fixes:** `planFixes(input)` plans again with each candidate (an unused preferred time, a weekday that isn't a study day, longer days) and returns the best of each kind that covers at least 15 min, at most two, the biggest first. `planStudy` includes them, so the UI never guesses.
- **Exported rules, unit-tested:**
  - `defaultCoverage`, `examCoverage`, `coversMaterial`, `coverageText`;
  - `materialNeed` (review factors), `finalReviewMinutes`, `taskEstimateMinutes` (defaults by complexity), `readyBy`;
  - `freeSlots` (preferred times − busy ± 15 min), `studyDaysUntil`, `horizonEnd`, `spreadIndexes` (the even spread), `planSummary`, `planFixes`;
  - constants `REVIEW_FACTOR`, `GAP_MINUTES`, `STRETCH_FACTOR`, `URGENT_DAYS`, `DEFAULT_TASK_HOURS`, `MAX_TEACHING_WEEK`.
- **Reuses** `examWindow`/`earliestDate`/`teachingWeekNumber` (academic calendar), `classesOnDay` (timetable), `effectiveEstimate`/`sessionSplit`/`formatEstimate` (estimates), `STUDY_TIME_RANGES`/`STUDY_TIMES`/`STUDY_TIME_PLURAL`/`WEEKDAYS`/`WEEKDAY_LABEL` and the `lib/dates` helpers.
- **Backend later:** a server can implement the same contract (same input, same `StudyPlan` JSON), and the planner UI won't change.

### Study Materials (`src/features/materials/`)

| File | Role |
|---|---|
| `useMaterialsData.ts` | Loads courses, materials, sessions and the student's longest session **through the services**. Exposes `uploadFile`, `addLink`, `addNote`, `editMaterial`, `setStudyPlan`, `removeMaterial` (save first, then show the saved record; errors are thrown to the form), and the study estimate (D-041): `estimate(material)` (runs `aiService.analyzeMaterial` in the background and saves it; also after every add and edit; a newer run or leaving the page aborts it), `estimates` (`running` / `failed` per material ID), `setOverride(id, override \| null)`. |
| `estimateForm.ts` | "Edit estimate": `estimateFormValues`, `validateEstimateForm` (hours 0.25–40, chapters 0–99 or empty), `overrideFromForm` (stores only values that differ from the analysis, hours in 15-minute steps). |
| `StudyEstimateSection` | The "Study estimate" section of the details dialog (view, inline edit form, Re-estimate, Reset to estimate). |
| `materialSelectors.ts` | Filters (search with the shared rule over `materialSearchText` from `lib/materials.ts`: title, file name, type label, course code and title; format filter), counts per course, Study Planner status (`none` / `to_schedule` / `scheduled` from linked sessions). |
| `materialForm.ts` | Add/edit validation: title (≤ 120), file (via `lib/materialFiles`), web address (`normalizeUrl` from `lib/validation.ts`: http/https only, adds `https://`), note text (≤ 5000). |
| `lib/materials.ts` | Shared with Course Details and search: formats (`pdf`/`pptx`/`docx`/`note`/`link`) with labels and icons, `materialSearchText`, `sortMaterials` (newest first), `formatFileSize`, `linkHost`. |
| `MaterialsToolbar`, `MaterialList`, `AddMaterialModal`, `EditMaterialModal`, `MaterialDetailsModal`, `AddToPlannerModal`, `MaterialsSkeleton` | Presentational. |

Study estimates (D-041, D-042): every material has one (mock materials start estimated; new ones are estimated right after they are added, and again after an edit). The list, Course Details, the planner, search and (later) the plan generator all read `effectiveEstimate()`, so they show the same numbers. "Add to Study Planner" offers "Same as the study estimate" (stores no time: the planner follows the estimate, including later edits) or the student's own time (kept as it is).

Rules (DECISIONS D-023):
- **Filters:** search (title, file name, course code/title; every word must match), course (chips with counts from `md`, a select on phones; also `?course=` in the URL), type (PDF, PowerPoint, Word, personal notes, links). Course counts follow the search and type filter.
- **Upload:** PDF, PowerPoint (.ppt/.pptx) or Word (.doc/.docx), up to 25 MB, not empty, chosen with the file picker or dropped on the drop zone. The service also checks the first bytes (`%PDF`, ZIP or OLE header), so a renamed image is refused. Errors stay in the dialog ("Nothing was uploaded"); it only closes after the service saved the material. Title is suggested from the file name; category defaults to Lecture slides for PowerPoint, Reading otherwise.
- **Storage is honest:** uploaded files live in browser memory for this tab (`mockUploadedFiles`); the dialog, the success notice and the details say a reload removes them. Uploaded files can be opened (PDF) or downloaded through a temporary object URL. The demo materials have no real file, so their details say "File not stored yet. Upload again to open it." instead of offering a fake download.
- **Editing:** the student can rename/edit and delete every material. Deleting asks for confirmation; linked study sessions stay on the calendar but lose their link.
- **Add to Study Planner:** sets the material's `studyPlan` (estimated time required, priority and complexity optional). No copy is made: the planner lists the material itself and sessions link to it with `relatedTo: material`. The same dialog edits the details or removes the material from To Schedule (existing sessions are kept).

### AI Assistant (`src/features/assistant/`)

| File | Role |
|---|---|
| `useAssistantData.ts` | Loads courses, materials, conversations and the assistant status **through the services**. `send()` saves the student's message (creating the conversation on the first message), then asks `requestAssistantReply` in the background and saves the reply. Tracks waiting (`pendingIds`) and failed replies (`failedReplies`, with "Try again") **per conversation**, so switching conversations while one waits is safe. Also `changeContext` (optimistic, reverts on failure), `rename`, `remove`. |
| `assistantOptions.ts` | Labels (actions, response styles), `STUDY_TOOLS`, `toolOutcome()` (what a tool does), `SUGGESTED_PROMPTS`, `resolveContext`/`toChatContext`/`contextLabel`, `titleFromMessage`, `sortConversations`, `MESSAGE_MAX_LENGTH` (4000). |
| `useAssistantPanel.ts` | Whether the side panel is hidden from `xl` (D-036): `useStoredFlag('scholara-assistant-panel', true, { on: 'shown', off: 'hidden' })` (try/catch; blocked storage = shown, the choice lasts until reload). |
| `ChatWelcome`, `MessageList`, `MessageBubble`, `ChatComposer`, `ContextPanel`, `ConversationHistory`, `RenameConversationModal`, `AssistantSkeleton`, `assistantLayout.ts` | Presentational. |

Rules (DECISIONS D-024):
- **New conversation** = an unsaved draft (welcome screen + suggested prompts). It is created, titled from its first message (≤ 60 chars), only when the first message is sent, so empty conversations never appear in the history. "New conversation" keeps the current context.
- **Context** belongs to the conversation (the draft has its own). Changing it affects later messages; every student message stores the context it was sent with. Reopening a conversation restores its context.
- **Study tools:** typed text is always used as the request. Without text: Explain → "Explain the main ideas of “material”" (or asks for a concept), Summarize → "Summarize “material”" (needs a material), Quiz me → material, else course, else asks for a topic, Ask about this material → waits for a question (needs a material). "Waiting" = a removable chip with the tool's name above the box and a matching placeholder.
- **Suggested prompts** never send by themselves: they fill the box with a starter text (using the selected material/course when there is one) and set the action.
- **Response style** (Simple, Detailed, Exam-focused) is chosen per message (stored on it).
- Enter sends, Shift+Enter adds a line (ignored while an IME is composing). Sending is blocked while the conversation waits for its reply.
- **Honesty:** while `getAssistantStatus().connected` is false, the chat shows a permanent demo notice, and every demo reply carries a "Demo response" badge.
- Conversations are kept in memory until reload (the history card says so). They live in `conversationService` (the module's array), so search reads the same list through `getConversations()`.
- **Open conversation = the URL** (D-035): `AiAssistantPage` reads the open conversation from `?conversation=` (`ASSISTANT_CONVERSATION_PARAM`); choosing one in History sets it, "New conversation" and deleting the open one remove it (all `replace`, so Back leaves the page). An unknown ID (deleted, or lost on reload) removes the param and shows the warning toast "This conversation is no longer available.".

### Semester calendar (`src/features/calendar/`, D-037, D-038)

| File | Role |
|---|---|
| `useCalendarData.ts` | Loads the calendar, courses and student (for the current week) **through the services**; `addEvent`, `editEvent`, `removeEvent` save first, then show the saved record. |
| `calendarForm.ts` | Form values for one date (every precision keeps its own fields, so switching loses nothing), `validateEventForm`, `eventFromForm` (a one-day range becomes a day), `weekOptions` ("Week 8 · 16–22 Nov"), `monthOptions`, `vagueNote` ("Only the month is given. Scholara will plan for the start of November."). |
| `EventFormFields.tsx` | The fields of one date (name, type, how exact, date fields for that precision, optional course, optional note), shared by the import review and `EventFormModal`. |
| `MonthGrid.tsx` | Month view. From `sm`: week rows with dates as bands (`layoutBands`, max 3 lanes then "+N more"); the first segment of an event is the focusable button, later rows' segments are `aria-hidden` with `tabIndex -1`. Phones: 7×~44px grid with dots; a day with dates is a button that lists them. |
| `CalendarLists.tsx`, `EventListItem.tsx` | Coming up (next 5 not ended, with countdown), All dates (grouped by month), the selected day's dates. |
| `EventDetailsModal.tsx`, `EventFormModal.tsx` | Details (Edit, Delete) and add/edit. Details content is `components/calendar/AcademicEventDetails`, so the planner can reuse it. |
| `ImportChooser.tsx`, `ReviewList.tsx`, `reviewRows.ts` | Import step 1 (drop zone / choose file, or paste text) and the review rows (Keep checkbox, fields, "Found as" original text; rows added in the review can be removed). |
| `semesterDates.ts`, `SemesterDatesForm.tsx` | "Enter your semester dates" (D-070). `semesterDates.ts` (pure): the values, `semesterDatesValues` (filled in from a calendar), `splitCalendar` (the dates the form covers and the ones it keeps), `validateSemesterDates` (error keys = the field ids' suffixes), `semesterDateEvents` and `calendarFromSemesterDates` (the whole calendar to save; unchanged dates keep their records), `keptDateCount`. `SemesterDatesForm`: the four groups (the semester, classes, exams, breaks and holidays), fields `semester-dates-<key>`. |
| `CalendarSkeleton.tsx` | Loading placeholder. |

Rules:
- **Date-only values:** `start`/`end` are calendar days (`"YYYY-MM-DD"`), never ISO date-times, so time zones can't shift them. `end` is inclusive.
- **Vague dates** (week or month precision) are periods whose real dates are to be announced. Their `start` is the **earliest possible date** (`earliestDate`): planning must finish before it. An exact `Exam` overrides the vague period for its course (`examWindow`).
- **Teaching weeks:** week 1 is the Monday of the calendar's "Classes start" (else "Semester starts") date; without one, it follows the student's `currentWeek` (`teachingWeekOne`).
- **Import:** nothing is saved until the student checks the dates and clicks Save. Found dates are grouped by the month they were found in and never re-sorted while editing (the service sorts on save). Saving replaces the current calendar (the review says so and how many dates it has).
- **Countdown:** "today", "tomorrow", "in N days", "in N weeks", "in progress", "ends today", "ended"; vague dates use "starts in ~3 weeks" (days when under two weeks). Amber only when a date starts today or tomorrow (D-032); never red.

### Settings (`src/features/settings/`)

| File | Role |
|---|---|
| `useSettingsData.ts` | Loads the student and the semester calendar **through the services** (`retry` on error). `removeCalendar` (→ `clearAcademicCalendar`). `saveProfile` / `savePreferences` / `saveAvatar` / `removeAvatar` also call `setCurrentStudent` so the whole app updates. Notification settings are read and saved through the shared notification store instead (`useNotificationStore`, `saveNotificationSettings`), so the bell and Overview update at once. |
| `settingsForm.ts` | Pure form logic: values ↔ data, validation (profile, study preferences), `courseHoursNote` (courses' targets vs. study preferences, D-064), limits (name/email from `lib/validation.ts`, daily hours 0.5–8 in 0.5 steps, `SESSION_LENGTH_OPTIONS`), dirty checks. |
| `routes/settingsSections.ts` | Section IDs and labels in page order (used by the cards, the side nav and search). |
| `SettingsSection`, `ProfileSection`, `ProfilePhoto` (upload/remove photo), `AppearanceSection`, `StudyPreferencesSection`, `CalendarSection` (semester calendar: details, Open / Replace / Edit dates / Remove, or Upload / Enter the dates yourself), `NotificationsSection`, `SettingsNav` (sticky, scroll-spy), `SettingsSkeleton`, `settingsLayout.ts` | Presentational. |

Rules (DECISIONS D-026):
- **Save behaviour:** switches, the theme and the lead-day selects apply immediately with a "Saved" toast. Profile and Study preferences use Save changes / Cancel; errors appear after the first Save attempt.
- **Unsaved changes:** `SettingsPage` collects each form's dirty state (`onDirtyChange`) and passes it to `useUnsavedChanges`: in-app navigation is blocked (a "Leave without saving?" dialog) and the browser asks before a reload.
- **Profile** is typed in by the student. **Only first name, last name and email are required**; student number, university, faculty, major, year and semester are optional (2026-12-16), so a new account can save a preferred name or photo at once. An unset year is absent from `Student` (`academicYear?`; `null` in the database); the profile menu and sidebar leave empty parts out. `preferredName` is shown in the Overview greeting, the profile menu and the AI Assistant welcome (`displayFirstName` / `displayFullName` in `lib/student.ts`).
- **Time zone** (D-068): the last Profile field, saved with Save changes. A text field with a datalist (zone → "Berlin (GMT+1)"), so typing a city filters it; only names from `getTimeZoneChoices()` pass (`validateProfile`, "Choose a time zone from the list."). If the list can't load, the field is still checked by the database. Its value follows the saved zone when the Overview notice changes it.
- **Credit system** (Profile) and **Week starts on** (Study preferences), D-069: saved with their form's Save changes; `validateProfile` / `validatePreferences` check them. The Study days chips follow the week start being chosen. An unsaved new week start shows the note that past weeks keep their old start day.
- **Notifications:** overdue alerts and in-app delivery are always on (shown as disabled switches with a reason). The email choice is stored, but no reminder emails are sent yet.
- **Profile photo** (D-028) applies immediately, not with Save changes: checked (JPG/PNG/WebP by extension **and** file signature, ≤ 5 MB), center-cropped to a square and resized to 256×256 in the browser (`lib/avatarImage.ts`), stored as a WebP data URL (JPEG where the browser can't encode WebP).
- **Semester calendar** (D-037): with a calendar, semester, number of dates and source (`calendarSourceText` in `lib/academicCalendar`: "calendar.pdf, uploaded 2 h ago"; once a date was changed by hand "calendar.pdf, uploaded 12 Dec · edited 18 Dec"; typed in by hand "Entered by you, 18 Dec"; "Added by you" for a calendar from before edits were recorded, D-070); Replace and Upload open `/calendar/import`, Edit dates and "Enter the dates yourself" open `/calendar/dates` (D-070), with `state.from` = `/settings#settings-calendar`, so Cancel returns to the section. Remove asks first (`ConfirmModal`, danger) and empties the calendar everywhere.
- In mock mode everything is in memory until reload (including the photo and read states); in supabase mode it is saved. The theme is kept in `localStorage` in both.

### Notifications (`components/notifications/` + `components/layout/NotificationBell.tsx`)

| File | Role |
|---|---|
| `hooks/useNotifications.ts` | The shared store (see Data flow). |
| `lib/notificationTarget.ts` | `notificationTarget(n)`: the path a notification opens, or `null`. Type first: `schedule_update` → Study Planner. Then `relatedTo` → `itemPath()` (assignment/project/exam → Assignments details, material → Study Materials details, task → Study Planner). `new_material` with only a course → that course's materials. Otherwise (e.g. study tips) `null`. |
| `components/notifications/NotificationAction.tsx` | Makes a row clickable: a link (marks read + goes there), a "Mark as read" button (no destination, unread) or plain (no destination, read). Used by the bell panel and the Overview card. |
| `components/notifications/notificationStyle.ts` | `NOTIFICATION_TYPE_STYLE`: icon + tile colors per type, shared by both lists. |

### Sign-in pages (`src/features/auth/`, D-031)

| File | Role |
|---|---|
| `AuthLayout.tsx` | Frame for `/login`, `/signup`, `/forgot-password`, `/reset-password`: canvas, centered `Card` (max-w-md, padding lg) with the `Logo`, `h1` and subtitle, the compact theme control top-right, muted footer. Sets the tab title ("Sign in · Scholara"). |
| `PasswordInput.tsx` | `Input` + an icon-only Show/Hide button in its `trailing` slot. |
| `authForm.ts` | Pure validation: `validateSignIn` (presence + email format only), `validateSignUp` (names, email, password rule, confirm, terms), `validateResetEmail`, `validateNewPassword` (reset page: the sign-up password rules), `PASSWORD_RULE_HINT`, `AUTH_MAX_LENGTH`. Name/email limits and `EMAIL_PATTERN` come from `lib/validation.ts` (same as Settings → Profile). |
| `useFirstInvalidFocus.ts`, `authStyles.ts` | Focus the first `aria-invalid` field after a failed submit; shared link and error-box classes. |
| `RequireAuth.tsx`, `RedirectIfSignedIn.tsx` | The route guards (see Routing). |
| `ResendConfirmation.tsx` | "Resend confirmation email" (D-058) under "Confirm your email first." and on the sign-up "Check your email" screen; shows "Sent." or the rate-limit message. |
| `lib/authLinks.ts` | `authLinkProblem(hash)`: an email link that came back with `#error=…` (`expired` for an expired or used link). |
| `signOutNavigation.ts`, `SignOutOnArrival.tsx` | "Sign out" as a blockable navigation: the state marker, and the step that signs out once it arrives at `/login`. |

Rules: real `<form method="post" noValidate>` with `preventDefault` (a password can never end up in the URL); correct `type`/`autocomplete` (`email`, `current-password`, `new-password`, `given-name`, `family-name`); errors after the first submit, then live; focus on the first invalid field, or on the form-level `role="alert"` box for the generic sign-in error; submit disabled with a spinner while waiting; a failed sign-in keeps the email and clears the password. Passwords live only in the form's state and are never logged or stored. Sign-up goes to the Overview with "Welcome to Scholara, {first name}!" and a "Complete your profile" action (→ Settings → Profile), because the university fields are still the demo values.

### Search (`src/features/search/`, D-029)

The top-bar search looks through courses, assignments/projects/exams, study sessions (D-051), semester calendar dates, materials, AI Assistant conversations and the app's pages and Settings sections, entirely in the browser.

| File | Role |
|---|---|
| `lib/search.ts` | Pure, shared with the page search boxes: `normalizeText` (lowercase, accents removed), `searchWords`, `matchesQuery` (every word must appear), `matchRank`, `rankMatches`, `highlightRanges`, `MIN_QUERY_LENGTH` (2). |
| `searchEntries.ts` | `buildSearchIndex(data, now)` turns service data into entries (title, searchable text, course code, meta line, icon/tile, destination via `itemPath`), each list pre-sorted by its tie rule. Fixed entries for the sidebar pages and Settings sections (with keywords). `searchGroups(index, query)` matches, ranks and groups them (max 5 per group + a "See all N in …" option); `JUMP_TO_GROUP` for an empty query. |
| `useSearchIndex.ts` | Loads courses, assignments, projects, exams, materials, conversations, the semester calendar and study sessions **through the services** each time the field is focused (`load()`), so items added since appear; older results stay while it reloads. Once loaded, it also reloads after every announced write (`onDataChange`, D-060), so the first results after a change are already current (until the reload is done the old ones are gone and "Searching…" shows); more saves within 300 ms ("Accept all") share one more reload. |
| `SearchCombobox.tsx` | The field (shared `Input` with a `trailing` clear button / shortcut hint) and the combobox behaviour: keys, `aria-activedescendant`, live result count, closing rules, choosing a result (clears the field, blurs, navigates). |
| `SearchResults.tsx`, `SearchResultRow.tsx` | The dropdown (groups, "Searching…", "No results") and one option (icon tile, highlighted title, meta line, or a "See all" row). |
| `useSearchShortcut.ts` | The "/" and Ctrl/⌘+K listener and the `⌘K` / `Ctrl K` hint label. |

Rules:
- **Match:** every typed word must appear in the item's searchable text, which is the **same text its page's search box uses** (`courseSearchText`, `assessmentSearchText`, `materialSearchText`), so "See all N" opens a page showing N rows. Queries under 2 characters only match course codes by prefix (Courses group only, no "See all").
- **Rank within a group:** the query is the item's course code (spaces ignored) → title starts with the query → title contains it → matched only elsewhere. Ties: courses in enrollment order, assignments/exams by nearest date (before or after now), materials newest first, conversations most recent first, pages in sidebar order.
- **Groups**, in this order, empty ones hidden: Courses · Assignments & exams · Study sessions · Important dates · Materials · Conversations · Pages & settings. While the data loads, pages are already searched and a "Searching…" row shows.
- **Conversations** (D-035): matched on the title, course and material **and every message's text**; meta line "CS301 · 2 messages · Yesterday" (course code, message count, last activity); open with `conversationPath(id)`. No "See all" (the Assistant has no search box).
- **Important dates** (D-037): matched on the title, category label, date text ("Thu 10 Dec", "January (dates TBA)"), note and course; nearest first (running ones count as 0 days away); meta "Holiday · Thu 10 Dec"; open with `calendarEventPath(id)` (the Semester calendar with the details open). No "See all".
- **Study sessions** (D-051): the past 2 weeks and the next 4, matched on the title, course and linked item; upcoming first (soonest), then past (most recent); meta "CS301 · Thu 17 Dec, 19:00–20:30 · Planned" (+ "Repeats"); one row per series (its next occurrence); open with `sessionPath(id)`. No "See all".

### Auth in supabase mode (D-058)

Replaces the earlier plan for a cookie-based backend (D-031): `services/supabase/authService.ts` uses Supabase Auth, and the pages, guards and forms are the same in both modes. The details are under "The Supabase layer → Auth" below.

### Connecting a real AI provider

Only `src/services/assistantService.ts` changes:
The calendar extraction (`services/aiService.ts`, D-038) changes the same way: `extractAcademicCalendar()` sends the file or text to `POST /ai/calendar-extract` and returns the checked JSON; the review screen stays. So does the study estimate (D-041): `analyzeMaterial()` calls `POST /ai/material-analyze`; the server counts pages/slides/chapters itself, lets the LLM rate only difficulty, topics, reasons and confidence (JSON schema, validated), and computes the minutes with the `lib/materialEstimate` table. `documentLength.ts` and the keyword lists are then only needed for tests or as an offline fallback.

1. `getAssistantStatus()` → ask the backend whether a provider is configured (`connected: true` hides the demo notice).
2. `requestAssistantReply(request)` → `POST` the request (action, style, prompt, context IDs, history) to Scholara's backend and return `{ content, source: 'ai' }`. The backend loads the course/material content, calls the AI provider with its **secret API key**, and converts the answer to the plain-text shape above.
3. `conversationService.ts` stays as it is: in supabase mode the conversations are already saved.

**Never put an API key in this frontend**: all of its code is downloaded by every visitor. `demoAssistant.ts` can then be deleted.

## The Supabase layer (backend step 1, D-053–D-057)

**Backend step 1 is complete (parts 1–6):** every service has a Supabase implementation, chosen by `VITE_DATA_SOURCE`. Part 1: the schema, row-level security, the triggers, the generated demo seed, the browser client (`services/supabase/client.ts`), the row mapping (`services/supabase/rows.ts`) and the integration tests. Part 2: Supabase Auth, profile, preferences, notification settings, the security headers (D-058). Part 3: courses (D-059). Part 4: assignments, projects, exams, progress and the change signal (D-060). Part 5: study sessions, tasks and materials (D-061). Part 6: the semester calendar, notifications and conversations, the check of every page with an empty account, and the hosting (D-062, D-063; see "Putting Scholara online").

**Not in the database yet, in supabase mode too:** uploaded files (this tab's memory, until step 3) and the AI answers, study estimates and calendar reading (demos). The steps of the backend plan: PROGRESS → "Next up". There is no LMS connection, by design (D-066).

**Supabase builds contain no demo data (D-062):** `vite.config.ts` (`withoutMockData`) replaces every export of `src/data/mock` with `undefined`, and `tests/unit/services/dataSources.test.ts` fails if a service has no Supabase implementation.

**A new account is empty:** no courses, calendar, notifications or conversations. Every page must work like that. Forms that need a course show `NoCoursesNote` with a link to Add course (`tests/e2e-supabase/empty-account.spec.ts`).

### Tables (`supabase/migrations/20261215120000_initial_schema.sql`)

| Table | Holds (TS type) | Notes |
|---|---|---|
| `profiles` | `Student` (names, email, university, …) | One per student, made by the signup trigger. `teaching_week_one` (Monday of week 1) replaces the stored `currentWeek`; the service works out the week, from the semester calendar's start of classes when there is one. `avatar_url`: a small data URL (≤ 200 000 characters) until step 3 |
| `preferences` | `StudyPreferences`, `NotificationSettings`, `SemesterSetup` | One per student, made by the signup trigger with defaults (2 h a day, evenings, 60-min sessions, every day; all notification types on; lead days 2/4/7; email off) |
| `courses`, `class_meetings` | `Course`, `ClassMeeting` | |
| `assignments`, `projects`, `project_milestones`, `exams` | `Assignment`, `Project` (+ milestones), `Exam` (+ coverage as two columns) | Grades (D-066): `max_grade` > 0, 0 ≤ `grade` ≤ `max_grade`; an assignment or project has a grade exactly when its status is `graded` |
| `academic_calendars`, `academic_events` | `AcademicCalendar`, `AcademicEvent` | One calendar per student; dates are `date` |
| `materials` | `CourseMaterial` | Metadata only (file contents: step 3). `summary`, `study_plan`, `analysis`, `estimate_override` are `jsonb` (always read and written whole) |
| `study_tasks` | `StudyTask` | |
| `session_series`, `study_sessions` | `SessionRepeat.rule`, `StudySession` | The series id is made in the browser (`newSeriesId`), so the key is (user, id). Sessions store **only completion** (`completed_at`); planned/missed are worked out on read (D-054) |
| `study_progress` | `StudyProgress` | One per course, key (user, course); `weekly_history` is `jsonb` (D-056) |
| `notifications` | `AppNotification` | |
| `conversations`, `messages` | `Conversation`, `ChatMessage` | A new message moves the conversation's `updated_at` forward (trigger) |
| `error_reports` (D-065) | `ErrorReport` | Not the student's data: they can only add rows. Stays, without an owner, when the account is deleted |

### Rules every table follows

One exception: `error_reports` (D-065) has only an insert policy and column rights, and an optional owner. Its rules are tested in `tests/integration/errorReports.test.ts`.

- **Ownership:** every row has `user_id uuid not null default auth.uid()` and is deleted with the account.
- **Row-level security ON for every table** (no exceptions), with four policies (select, insert, update, delete) allowing only `user_id = auth.uid()`. The anonymous role has no table rights at all. A new table must get the same policies: `tests/integration/schema.test.ts` fails otherwise, and `rls.test.ts` must list it.
- **Children point at their parent with (parent id, user_id)**, so a student can only reference their own rows, even with a guessed id (D-054).
- **Naming and types:** snake_case; enums as check constraints or domains (`weekday`, `priority`, `complexity`, `task_status`); `timestamptz` (stored in UTC) for times, `date` for date-only values, `time` for class times.
- **Deleting:** a course deletes everything that belongs to it (D-055); deleting an item a session, notification or conversation points at only clears that link. `relatedTo` is one nullable column per type (`assignment_id`, `project_id`, `exam_id`, `material_id`, `task_id`, at most one set, D-056).
- **Everything belongs to the student (D-066):** no item is read-only, graded work included. The only rules on top of ownership are the checks (e.g. the grade rules above) and the profile email, which follows the account.
- **Only the public key in the browser** (D-053): the build refuses a service-role or secret key in any `VITE_` variable (`browserEnvProblems` in `lib/dataSource.ts`, run by `vite.config.ts`). The service-role key is used only by the integration tests, read from `supabase status`.

### Auth (part 2, D-058)

- **Email + password** with email confirmation (`enable_confirmations`, minimum 8 characters in `config.jsonc`; the app also asks for a letter and a number). Sign-up sends `first_name`/`last_name` as user metadata, which the signup trigger copies into the new profile.
- **Sign-up** shows "Check your email" (also for an email that already has an account: Supabase answers the same, so nothing is revealed). The link leads to `/login`, signs in (the tokens arrive in the URL hash; supabase-js stores them and clears the hash at once) and `RedirectIfSignedIn` opens the Overview. Links use the **implicit flow**, so they also work in another browser than the one that signed up. An expired link comes back as `#error=…&error_code=otp_expired`: `/login` shows a notice.
- **Sign-in:** a wrong email or password gives the one generic message. Supabase checks the password before the confirmation, so "Confirm your email first." (with "Resend confirmation email") only appears after the right password (integration-tested). Resending is limited by Supabase (see "Auth email limits" below).
- **Email limits (429) are never an error** and never reveal an account: sign-up answers "Check your email" as usual, the password reset shows its usual confirmation, and Resend shows a calm "Please wait a minute before asking for another email." with the button disabled for 60 s (`RESEND_WAIT_SECONDS`). Only a connection problem shows an error.
- **Password reset:** `/forgot-password` → an email link to `/reset-password`, which signs in for that purpose (`PASSWORD_RECOVERY`, or `type=recovery` in the hash on load → `useAuth().passwordRecovery`). Saving the new password (`updateUser`) clears the flag and opens the Overview. A used or expired link shows "This link can’t be used".
- **Email change** (Settings → Profile): `updateUser({ email })` emails links to the current and the new address (`double_confirm_changes`); the profile's email follows once both are opened (trigger), and until then the form shows "Changing to …". Students can't write `profiles.email` directly (migration `20261215180000_profile_email_follows_auth.sql`).
- **Sign-out:** `signOut({ scope: 'local' })`: this browser only; the session is removed first, then the refresh token is revoked. The shared stores are cleared (`onAccountChange`).
- **Session storage:** supabase-js keeps the access token (1 hour) and refresh token (rotated) in `localStorage['scholara-auth']`. The protections that go with it are in D-058; the most important is the CSP below.
- **Redirect URLs** the email links may use: `site_url` and `additional_redirect_urls` in `config.jsonc` (the dev server, `vite preview` and the two e2e ports). The hosted project needs its own (see "Putting Scholara online").

### Auth email limits

| Setting (`config.jsonc` → hosted dashboard) | Local and CI | Hosted default (Supabase) |
|---|---|---|
| Per address: `auth.email.max_frequency` (wait before another confirmation or reset email to the same address) | `1ms` (practically none) | 60 s |
| Per project: `auth.rate_limit.email_sent` (emails per hour) | 1000 | 2 per hour with Supabase's built-in email; set your own SMTP for real use, then the limit is yours to choose (e.g. 30) |

The local values are only for development and tests: the test suites send dozens of emails in a few minutes. Tests never depend on timing: those that need a real 429 set the address's `confirmation_sent_at` / `recovery_sent_at` an hour ahead (`holdEmails` in `tests/e2e-supabase/support.ts`, the "email limits" block in `tests/integration/services.test.ts`), and the repeated sign-up test sets it an hour back. The hosted project keeps its own values (see "Putting Scholara online", step 6).

### Security headers for the hosting (D-058)

The hosting must send these **as HTTP headers** with every response of the app (a `<meta>` CSP ignores `frame-ancestors`, and the other headers only exist as headers). Replace `your-project-ref` with the hosted project's reference. The `sha256` is the inline theme script in `index.html`: if that script changes, the hash changes (`scripts/securityHeaders.ts` computes it, and a unit test fails until this block is updated). **You don't copy these by hand:** every build writes them to `dist/_headers` with the right project address (from `VITE_SUPABASE_URL`), and Cloudflare reads that file (D-063).

<!-- security-headers:start -->
```text
Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-Tcx6fctvLIYNuILgiJ06ps+iHLA66M6R+6QM6tFze+I='; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://your-project-ref.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
X-Frame-Options: DENY
Cross-Origin-Opener-Policy: same-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Strict-Transport-Security: max-age=63072000; includeSubDomains
```
<!-- security-headers:end -->

- `vite preview` sends the same headers (with the local Supabase URL in supabase mode, without HSTS and `upgrade-insecure-requests` on http), so **every e2e test runs under the CSP**: a violation is a console error and fails the test. The dev server doesn't (Vite's hot reload needs inline scripts).
- To check after deploying: open a PDF material with "Open" (a signed link to Storage, D-071), check that the profile photo shows (a `blob:` image), and sign in once with the browser console open.

### Migrations, types and the seed

- **Database functions** (part 3): `public.save_course(p_course jsonb, p_meetings jsonb, p_id uuid default null) → uuid` saves a course, replaces its class times and sets its weekly target (`p_course.weekly_goal_hours`, D-064) in one step (migrations `20261216100000_save_course.sql`, `20261217120000_save_course_weekly_target.sql`). It is `security invoker` (row-level security applies), with execute for `authenticated` only. Any new function follows the same rules.
  - `public.apply_session_batch(p_series jsonb, p_put jsonb, p_remove uuid[], p_add jsonb) → jsonb` (part 5, migration `20261216140000_apply_session_batch.sql`) applies a study-session batch (D-048) all or nothing: saves the rules, puts, removes, adds, drops unused rules, and returns the rows before (for Undo) and after. The arguments and the result are mapped in `rows.ts` (`sessionBatchToArgs`, `toSessionBatchResult`).
  - `public.save_academic_calendar(p_events jsonb, p_file_name text default null, p_semester text default null, p_keep_upload boolean default false, p_file_path text default null)` (`p_file_path`: the imported file in Storage, step 3d) replaces the whole semester calendar, all or nothing; `p_semester` renames the profile's semester in the same step (1–30 characters), `p_keep_upload` keeps the earlier upload's time and file (step 3c, D-070, migration `20261220090000_semester_dates.sql`); `public.add_academic_event(p_event jsonb) → academic_events` adds one date and creates the calendar if there is none (part 6, migration `20261217090000_academic_calendar_functions.sql`).
- **A schema change is a new file** in `supabase/migrations/` (`npx supabase migration new <name>`); never edit an applied migration once the hosted project exists. Then `npm run db:reset` (re-creates the local database from the migrations and the seed) and `npm run db:types` (regenerates `services/supabase/database.types.ts`; CI fails if it is stale).
- **The seed** (`supabase/seed.sql`, D-057) is the demo student Lina (`lina.haddad@student.example.edu`, password `scholara-demo-local`, **local only**) with every value of `src/data/mock`. It is **generated**: after changing mock data, run `npm run db:seed` (a unit test fails while the file is stale). Its dates are relative to the moment it runs, like the mock's, so run `npm run db:reset` before a demo. Past sessions the mock doesn't mark skipped are seeded as completed; later ones become missed by themselves as time passes.

- **Week start and credit system** (D-069, migration `20261219090000_week_start_credits.sql`): `preferences.week_start` (`saturday | sunday | monday`, default Monday; sign-up metadata `week_start`, anything else → Monday), `profiles.credit_system` (`credit_hours | ects | none`), `courses.credits` `numeric(3,1)`, half steps 0–30 for every system; `save_course` reads credits as a number. The form applies each system's range (`CREDIT_RULES`).
- **Time zones** (D-068, migration `20261218100000_time_zone.sql`): `profiles.time_zone` (text, default `UTC`), checked by the trigger `private.check_time_zone` against `pg_catalog.pg_timezone_names`; `public.time_zone_names() → text[]` (execute for `authenticated` only) gives the list to the app. `handle_new_user` reads `time_zone` from the sign-up metadata and sets `teaching_week_one` to the Monday of the sign-up week in that zone; the column default uses UTC.

### Files in Storage (backend step 3d, D-071)

- **Buckets** (migration `20261222090000_file_storage.sql`), all **private**: `materials` (25 MB a file; PDF, PowerPoint, Word), `calendars` (10 MB; PDF, Word, .ics, JPG/PNG/WebP), `avatars` (512 KB; JPG/PNG/WebP). Every file is at `<user id>/…`; four policies on `storage.objects` let a signed-in student read, upload, replace and delete only in their own folder. Nobody else, and nothing signed out, reaches a file.
- **Paths:** materials `<user id>/<material id>.<ext>` (`materials.file_path`), the imported calendar file `<user id>/calendar-<uuid>.<ext>` (`academic_calendars.file_path`, replaced by the next import, kept by the dates form, removed with the calendar or by a pasted import), the photo `<user id>/avatar-<uuid>.<ext>` (`profiles.avatar_path`; a new photo gets a new path; `avatar_url`, the data URL from before, is still read). Check constraints keep every path in its owner's folder.
- **Order of writes:** the file is stored first, then the row that points to it; if the row can't be saved, the file is removed. A delete removes the row, then the file. A file whose removal fails is left behind (it still counts towards the quota): the service never throws for it.
- **The quota:** `private.storage_quota_bytes()` is the one place it is set (**500 MB**). Storage inserts a file's row once its bytes are stored, **with the exact size in `metadata.size`** (checked on the local stack; the upload policy itself only sees the request's `contentLength` in a trial insert that Storage rolls back), so the trigger `objects_check_storage_quota` (before insert or update of `metadata`) refuses a file that would take the student over it (error `53100`), counting every file in the three buckets except the one being replaced. An advisory lock per student stops two uploads at once from both slipping under. `public.storage_usage()` gives the signed-in student's `used_bytes` and `quota_bytes` for the message ("Your storage is full. You’re using 498.0 MB of 500.0 MB. …").
- **Opening and downloading:** signed URLs valid for **60 s** (`SIGNED_LINK_SECONDS`), made when the details dialog opens and renewed 10 s before they expire; the download link names the file. The photo is downloaded once per path and shown through an object URL (freed when the account changes); the study estimate downloads the file.
- **Helpers:** `services/supabase/storage.ts` (`uploadFile` with the content type from the extension, because the client sends a Blob's own type and browsers often give .ics and Office files none; `removeFiles`, `signedLinks`, `downloadFile`, `uploadErrorMessage`, `dataUrlToBlob`). The first-bytes checks (PDF `%PDF`, Office ZIP `PK\x03\x04`, old .doc/.ppt OLE `D0 CF 11 E0`, .ics `BEGIN:VCALENDAR`, images) run in the browser before any upload; Storage itself only checks the size and the declared type.
- **Not yet:** deleting an account doesn't remove its files (step 6, privacy and account tools); test cleanup removes them through the admin API.

### Running locally

Needs Docker. On this project's MacBook Pro (2017, Intel, macOS 13) Docker Desktop and OrbStack no longer install, so it uses **Colima** (a small free Docker engine) and the Docker CLI, installed from their release downloads into `~/.local` (no Homebrew):

1. Once: put `export PATH="$HOME/.local/bin:$PATH"` in `~/.zshrc`. (Colima 0.10, Lima 2.3 and the Docker CLI 29 are in `~/.local/bin`; with Homebrew: `brew install colima docker`.)
2. `colima start` (2 CPUs, 2 GB; about 1 min; the first start downloads the VM image).
3. `npm run db:start` (about 20–40 s; the first start downloads the images, about 12 min). The database, auth, the API, Storage (since step 3d, D-071; its image is about 1.2 GB more) and the local mail inbox run (Studio, realtime, edge functions and analytics are off in `config.jsonc`). **Storage takes about 2 minutes to start on this Mac**, longer than the CLI waits: if `db:start` or `db:reset` stops with "supabase_storage_scholara container is not ready", run `npx supabase start --ignore-health-check` and wait until `docker inspect supabase_storage_scholara --format '{{.State.Health.Status}}'` says `healthy` (after `db:reset` the database is already reset; only the wait failed).
4. `npm run db:status` shows the API URL and the public key for `.env.local`; the local inbox (sign-up and password emails) is http://127.0.0.1:54324.
5. When done: `npm run db:stop` and `colima stop` free the memory.

### Data sources and environment variables

| Variable | Mock mode | Supabase mode |
|---|---|---|
| `VITE_DATA_SOURCE` | `mock` or unset | `supabase` |
| `VITE_SUPABASE_URL` | unused | the API URL (local: `http://127.0.0.1:54321`) |
| `VITE_SUPABASE_ANON_KEY` | unused | the **public** key (publishable or legacy anon), never the service-role or secret key |

To try supabase mode locally: put `VITE_DATA_SOURCE=supabase`, the API URL and the publishable key from `npm run db:status` in `.env.local`, run `npm run dev`, and sign in as the demo student (`lina.haddad@student.example.edu`, `scholara-demo-local`) or sign up; emails arrive in the local inbox (http://127.0.0.1:54324). Everything the app shows then comes from the database (see "Not in the database yet" above for the exceptions).

Set them in `.env.local` (ignored by git; `.env.example` is the template) or in the hosting's build variables. A build on the hosting (`WORKERS_CI` is set) is refused unless it uses `supabase` and an `https://` project address (`hostedEnvProblems` in `lib/dataSource.ts`). Every `VITE_` variable is in the browser bundle.

## Putting Scholara online (D-063)

Step by step, for a first deploy. You need a GitHub account (the repository is already there), a free Supabase account and a free Cloudflare account. Nothing here needs a credit card, except a domain name for real emails (step 6). Menu names are from December 2026 and may move a little.

**The pieces:** Supabase runs the database and the sign-in. Cloudflare serves the built app (the files in `dist/`). The browser talks to both; there is no server of our own.

**Why Cloudflare (Workers static assets):**
- It supports both things the app needs: our own HTTP headers (a `_headers` file, for the CSP of D-058) and sending every path to `index.html`, so reloading `/planner` works.
- The build writes `_headers` itself, so the headers always contain the right Supabase address. With Vercel they would be typed by hand in `vercel.json`.
- Requests to static files are free and unlimited, and 3,000 build minutes a month are free. Netlify can do the same, but its free plan covers only about 20 deploys a month (300 credits, 15 per deploy).
- Cloudflare recommends Workers over its older Pages product for new sites.

The configuration is committed: [`wrangler.jsonc`](../wrangler.jsonc) (what to serve) and [`.nvmrc`](../.nvmrc) (the Node version). `dist/_headers` is generated by every build and not committed.

### Step 1. Create the Supabase project

1. Sign up at https://supabase.com and choose **New project**.
2. **Name:** `scholara`. **Database password:** generate one and keep it in a password manager. It never goes into the repository or a `VITE_` variable.
3. **Region: Central EU (Frankfurt), `eu-central-1`.** Supabase has no region in the Middle East; Frankfurt is a sensible choice for students in Jordan. **The region can't be changed later.**
4. Leave the Data API on: the app uses it. Row-level security comes with our migrations.
5. Note two values: the **project URL** (`https://<project-ref>.supabase.co`, in the **Connect** dialog) and the **publishable key** (`sb_publishable_…`, in **Settings → API Keys**). Both are public. **The secret key and the `service_role` key never leave the dashboard.**

Good to know: a free project **pauses** after about a week with little activity. Supabase emails a warning first, and you can resume it in the dashboard. Open it a few days before a demo or the defence.

**Which plan (D-071):** the **free plan is fine for your private test site**: 1 GB of file storage, 500 MB of database. **Before the beta with real students, move the project to the Pro plan** (Organization → Billing): 100 GB of file storage (the beta's 20–50 students at 500 MB each need up to 25 GB), no pausing, and daily backups (the free plan has none). Upgrading keeps the same project, URL and keys: nothing in the app changes.

### Step 2. Create the tables with `supabase db push`

In the project folder:

```bash
npx supabase login                          # opens the browser once
npx supabase link                           # choose the scholara project
npx supabase db push --remote --dry-run     # only shows what would run
npx supabase db push --remote               # applies the migrations; answer y
npx supabase migration list --remote        # every migration should be listed on both sides
```

- **`--remote` matters:** without it, this version of the CLI uses your local database.
- **Never put the demo data on the hosted project.** `supabase/seed.sql` creates a demo account whose password is in the repository. So never use `--include-seed`, never run `supabase db reset --remote` (it also **deletes everything**), and never paste `seed.sql` into the SQL editor.
- **Don't run `supabase config push`:** it would copy the local settings (localhost addresses, test email limits) to the real project. The settings are made by hand in step 3.

### Step 3. Sign-in settings (Supabase dashboard → Authentication)

1. **Sign In / Providers → Email:** Email is on, and **Confirm email is on** (the default). If the page shows them, set the minimum password length to 8 and keep "secure email change" on, as in the local setup.
2. **URL Configuration:** you need the app's address from step 4, so come back here in step 5.

### Step 4. Create the site on Cloudflare

1. Sign up at https://dash.cloudflare.com, open **Workers & Pages → Create application**, connect **GitHub** and choose the Scholara repository.
2. **Name: `scholara`**, exactly as in `wrangler.jsonc`. **Build command:** `npm run build`. **Deploy command:** `npx wrangler deploy` (the default). Production branch: `main`.
3. Save and deploy. If you couldn't enter variables yet, **this first build fails on purpose**: the build refuses to publish the demo version.
4. In the project, open **Settings → Build → Build variables and secrets** and add:

   | Variable | Value |
   |---|---|
   | `VITE_DATA_SOURCE` | `supabase` (always, for the real site) |
   | `VITE_SUPABASE_URL` | the project URL from step 1 |
   | `VITE_SUPABASE_ANON_KEY` | the **publishable** key from step 1 |

   They must be **build** variables. The other "Variables" page is for server code and has no effect here, because Vite writes the values into the files while building. After changing one, build again.
5. **Settings → Build → Branch control:** switch **preview builds off**. A preview of another branch would use the real students' database.
6. Run the build again (retry it, or push a commit). The address is `https://scholara.<your-subdomain>.workers.dev`.

From then on, **every push to `main` publishes a new version**. Cloudflare doesn't wait for the GitHub tests, so check that `npm test` passes before pushing.

### Step 5. Tell Supabase the app's address

In **Authentication → URL Configuration** (replace the address with yours):

- **Site URL:** `https://scholara.<your-subdomain>.workers.dev`
- **Redirect URLs:**
  - `https://scholara.<your-subdomain>.workers.dev/login` (sign-up confirmation)
  - `https://scholara.<your-subdomain>.workers.dev/reset-password` (password reset)
  - `https://scholara.<your-subdomain>.workers.dev/settings**` (email change; it ends in `#settings-profile`)

If an address is missing, the link in the email opens the Site URL instead of the right page. Don't add `localhost` here.

### Step 6. Real emails, before real students sign up

**Supabase's built-in email is only for testing:** it sends only to the members of your Supabase team, about 2 emails an hour. Other students would never get their confirmation email and couldn't sign in. Connect an email provider (SMTP) first:

1. **Get a domain name** you own (a yearly fee at any registrar). Providers only send to everyone from a domain you have verified; a `workers.dev` address doesn't count.
2. **Create an account at a provider.** Suggested: **Resend** (free: 100 emails a day, 3,000 a month).
3. **At the provider,** add the domain and copy the DNS records it shows (SPF, DKIM, and DMARC if offered) to the domain's DNS settings. They prove the emails are yours, so they don't land in spam. Wait for "verified", then create an API key.
4. **In Supabase,** open **Authentication → Emails → SMTP Settings**, switch on custom SMTP and fill in:

   | Field | Resend | Brevo (alternative) |
   |---|---|---|
   | Sender email | an address on your domain, e.g. `no-reply@your-domain` | the same |
   | Sender name | `Scholara` | `Scholara` |
   | Host | `smtp.resend.com` | `smtp-relay.brevo.com` |
   | Port | `465` | `587` |
   | Username | `resend` | the SMTP login Brevo shows |
   | Password | the API key | the **SMTP key** (not the API key) |

5. **Authentication → Rate Limits:** custom SMTP starts at 30 emails an hour. Raise it if a whole class signs up at once, but stay under the provider's daily limit.

**The SMTP password goes only into the Supabase dashboard**: never into the repository, `.env.local` or Cloudflare.

Until this is done you can still test with the email address of your own Supabase account.

### Step 7. Check after the first deploy

- [ ] The address shows the sign-in page, without the "demo" hint on it.
- [ ] **Sign up** with your own email: "Check your email" appears.
- [ ] **Confirm:** the link in the email opens the deployed app (not localhost) and you are signed in.
- [ ] **Reset the password:** sign out, "Forgot password?", open the link, choose a new one, sign in with it.
- [ ] **Add a course**, then **reload**: it is still there. Reload on `/planner` too: the page opens, not a 404.
- [ ] **Security headers:** `curl -sI https://scholara.<your-subdomain>.workers.dev` lists the seven headers from "Security headers for the hosting", and the `Content-Security-Policy` contains **your** project's address.
- [ ] **PDF under the CSP:** in Study Materials upload a small PDF, open its details and click **Open**: the PDF shows in a new tab. Do it before reloading: uploaded files last only as long as the tab until step 3.
- [ ] The browser console (F12) shows no red errors while you do all this.
- [ ] **Two accounts:** a second account sees none of the first one's courses.
- [ ] **An update reaches open tabs:** keep a signed-in tab open on the Overview without moving the mouse over the menu. Deploy a change to a page (for example Settings), wait until Cloudflare is done, then click that page in the old tab: it reloads once and opens the page in the new version.

### Step 8. Read the error reports

When a page crashes for a signed-in student, the app saves a report (D-065). In the Supabase dashboard: **Table editor → `error_reports`**, sorted by `created_at`, newest first.

- `kind`: `render` (a page crashed), `chunk` (a page's file couldn't load, even after a reload), `unhandled` and `promise` (an error outside a page).
- `route` is the page, `app_version` the commit it was built from (`git show <app_version>`). `message` and `stack` are cleaned: `[email]`, `[id]`, `[token]` and `[text]` stand for what was removed.
- Reports older than 90 days: run `select private.delete_old_error_reports();` in the **SQL editor** (it returns how many were deleted). Later it can run every night with the `pg_cron` extension; that is not set up yet.

### Changing things later

- **A new migration:** run `npx supabase db push --remote` (dry run first) **before** pushing the code that needs it. The other way round only for a migration that takes something away that the old code still uses (its first lines say so, e.g. `20261217180000_remove_lms.sql`): first put the new code online, then run it. Never edit a migration that was already applied: add a new one.
- **Order of the migrations so far** (`npx supabase db push --remote` applies them in file-name order, each once): `20261215120000_initial_schema` … `20261217180000_remove_lms` (step 1, 2 and D-066), then `20261218100000_time_zone` (D-068, only adds a column, two functions and a trigger, so it can run before or after the code that uses it; the old code just ignores the column), then `20261219090000_week_start_credits` (D-069: adds two columns, widens `courses.credits` and replaces `save_course` and the sign-up trigger with versions that still take the old input, so it can also run before the code).
- **Your own domain for the app:** add it to the Worker in Cloudflare, then update the Site URL and the redirect URLs (step 5).
- **If a secret key ever leaks:** replace it at once in Supabase → Settings → API Keys.

Sources: Cloudflare ([static assets and SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), [headers](https://developers.cloudflare.com/workers/static-assets/headers/), [build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [pricing](https://developers.cloudflare.com/workers/platform/pricing/)), Supabase ([regions](https://supabase.com/docs/guides/platform/regions), [migrations](https://supabase.com/docs/guides/deployment/database-migrations), [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [API keys](https://supabase.com/docs/guides/api/api-keys), [pausing](https://supabase.com/docs/guides/platform/free-project-pausing)), [Resend](https://resend.com/docs/send-with-supabase-smtp), [Brevo](https://developers.brevo.com/docs/supabase-smtp-integration), [Netlify credits](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/).

### Mock data (`src/data/mock/`)

| File | Contents |
|---|---|
| `student.ts` | 1 fictional student (Lina Haddad, 3rd-year CS, fictional "Northbridge University"), studies all 7 days by default, no preferred name |
| `notificationSettings.ts` | All notification types on, reminder lead days Low 2 / Medium 4 / High 7, email off |
| `courses.ts` | 5 courses: CS301 Data Structures & Algorithms, CS315 Database Systems, CS340 Software Engineering, CS360 Computer Networks, MATH250 Linear Algebra |
| `assignments.ts` | 13 assignments (2–3 per course): every status, every complexity, 1 overdue |
| `projects.ts` | 3 projects: team (in progress), individual (in progress), pair (not started) |
| `exams.ts` | 6 exams: 1 graded past quiz, 2 upcoming midterms, 3 finals |
| `studySessions.ts` | 12 sessions: Mon–Sun of the current week + next Mon/Tue (Thursday free), with no clashes with class times. `ss-01` and `ss-13` (lecture reviews) point at the slides they review via `relatedTo: material`. `mockSessionSeeds` (before the status is set, with the `skipped` flag) is also read by the seed generator |
| `studyTasks.ts` | Custom study tasks: **empty** at start (the student adds them in the planner) |
| `notifications.ts` | 9 notifications (5 unread): overdue, deadline/complexity reminders, exam reminder, new material (linked to the Week 11 slides), grade, schedule update, tip |
| `courseMaterials.ts` | 12 file materials (`kind: 'file'`, no real files behind them), 7 with summaries, 6 with a `studyPlan` (on the planner's To Schedule list; only the practice midterm has its own time, the others follow the estimate). Each has realistic length and structure (`MOCK_STRUCTURE`: pages/slides, sections, topics) and its `analysis` is built with the same demo formula as uploads (D-042): 3 Low, 6 Medium, 3 High. Links and notes are only created by the student. |
| `uploadedFiles.ts` | `Map` of material ID → the `File` the student uploaded in this tab. **Memory only**: empty at start, cleared by a reload. |
| `studyProgress.ts` | 1 progress record per course with 6 weeks of history |
| `conversations.ts` | 1 AI Assistant conversation (CS301 heaps, with the Week 10 slides as context) whose reply is a **demo** reply quoting the slides' saved summary. New conversations are kept in memory until reload. |
| `academicCalendar.ts` | The saved calendar: **null** at start (the student imports one). `sampleCalendarEvents(now)`: the FICTIONAL sample the demo extraction returns for PDF/Word/photos, built relative to today and the student's current week: semester/classes start, add/drop, a holiday on this week's Thursday, registration (week 12, week precision), midterm period (the month of the first midterm, month precision), withdrawal deadline, last day of classes, winter break (the week before finals), **final exams period (the month of the finals, month precision; week precision if the finals span two months)**, semester end. No course-specific dates. |
| `dateHelpers.ts` | `daysFromNow()`, `weekDayAt()`, `hoursAgo()`, used **only** by mock files |

**All dates are relative to the moment the app loads** (e.g. `dueDate: daysFromNow(2)`). Deadlines and exams always look upcoming, and the schedule always shows the current week. When adding mock data, always use these helpers, never hard-coded dates.

All people, IDs, emails (`example.edu`) and the university are **fictional**.
- State: use React's built-in state (`useState`, `useReducer`, Context) first. Adding a state library (Zustand, TanStack Query, …) is an architectural change: ask first and record it in DECISIONS.md.

## Conventions

- **Imports:** use the `@/` alias for anything in `src/` (`@/components/ui/Button`). Relative imports are fine within the same folder.
- **Components:** PascalCase file names, one component per file, `export default` for pages/layouts and named or default exports for components (stay consistent within a folder).
- **Types:** `type` imports must use `import type { … }` (`verbatimModuleSyntax` is on).
- **TypeScript:** `erasableSyntaxOnly` is on, so use union types or `as const` objects instead of `enum`s.
- **Styling:** Tailwind utility classes using design tokens only. See DESIGN_SYSTEM.md. Use the shared components in `src/components/ui/` (`Button`, `Input`, `Card`) instead of re-styling raw elements, and `cn()` from `@/lib/cn` for conditional classes.
- **Icons:** `lucide-react` only. Decorative icons get `aria-hidden="true"`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start dev server at http://localhost:5173 |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run oxlint |
| `npm test` | Unit tests, then the whole e2e suite |
| `npm run test:unit` | Vitest unit tests (`tests/unit/`) |
| `npm run test:e2e` | Playwright e2e tests (`tests/e2e/`); builds and serves the app itself |
| `npm run test:e2e:ui` | Playwright UI mode |
| `npm run test:smoke` | The `@smoke`-tagged e2e tests (about 15, one or two per area) |
| `npm run test:integration` | Integration tests against the local Supabase (`tests/integration/`; needs `npm run db:start`) |
| `npm run test:e2e:supabase` | Supabase-mode e2e tests (`tests/e2e-supabase/`, `playwright.supabase.config.ts`): a supabase build on port 4318 against the local stack; emails read from the local inbox. Needs `npm run db:start` |
| `npm run db:start` / `db:stop` / `db:status` | Start, stop or show the local Supabase stack (needs Docker: Colima on this Mac) |
| `npm run db:reset` | Re-create the local database from the migrations and the seed |
| `npm run db:seed` | Regenerate `supabase/seed.sql` from `src/data/mock` |
| `npm run db:types` | Regenerate `src/services/supabase/database.types.ts` from the local database |

## Testing (D-040)

All tests live in `tests/`, versioned with the code; `tests/README.md` explains how to run and add them.

- **Unit (Vitest, `tests/unit/`):** pure logic only: `lib/` modules (calendar parsing, academic calendar, course pace, countdowns, search, timetable, redirects, validation, study estimates, document lengths), feature logic (Overview selectors, search index, planner time/overlaps and items, the session, Settings, sign-in and estimate forms) and the demo `analyzeMaterial` (`tests/unit/services/`). Small binary files for the document tests are in `tests/unit/fixtures/`. Node environment, no DOM. Functions get `now` explicitly; `setup.ts` fakes `Date` at the frozen NOW because the mock data is relative to "now".
- **E2E (Playwright, `tests/e2e/`):** real flows in Chromium against the **production build** (`vite preview`), one spec per area, plus a light/dark × 4 sizes sweep of every route. `support/fixtures.ts` gives every test a **frozen clock** (`page.clock.setFixedTime`, default Wed 9 Dec 2026 09:00 Asia/Amman), the theme and session in `localStorage`, **no network** (Google Fonts stubbed, everything else aborted) and fails on any console error or warning.
- **Date independence:** expected values that follow "now" are computed with `tests/dates.ts`; `TEST_NOW=<ISO date> npm test` runs everything at another date.
- **Zone and locale** (D-068): tests run in Asia/Amman with the `en-GB` locale (Vitest sets `TZ`, `LANG`, `LC_ALL`; Playwright `timezoneId` and `locale`). `tests/unit/lib/timeZone.test.ts` and `tests/e2e/time-zones.spec.ts` cover Berlin, Los Angeles and Auckland (a deadline across midnight, a daylight-saving change, en-US formats); `tests/integration/timeZone.test.ts` the database side.
- **Not in the bundle:** nothing in `src/` imports from `tests/`, and `src/index.css` excludes `tests/` and the test configs from Tailwind's class scan (`@source not`), so the production build is identical with or without them.
- **Type-checked** by `npm run build` through `tests/tsconfig.json` (a reference of the root `tsconfig.json`).
- **Integration (Vitest, `tests/integration/`, D-054):** against the local Supabase stack, one file at a time: RLS for every table with two students and the anonymous key (`rls.test.ts`, which must list every table), the catalog rules (`schema.test.ts`), sign-up and its trigger (`signup.test.ts`), grades (D-066), deletes, links and session status (`rules.test.ts`), the seed (`seed.test.ts`: seeded at the frozen NOW, every value equals the mock data at NOW), and the Supabase services (`services.test.ts`: called through the app's own client with the public key; the demo student reads exactly like the mock, a new student's saves round-trip, an email change waits for confirmation).
- **Supabase-mode e2e (Playwright, `tests/e2e-supabase/`, D-058):** a supabase build against the local stack, real time (no frozen clock: Auth checks token times), one worker. Sign-up → confirmation email → signed in; "Confirm your email first." + Resend; the password reset and a used link; sign-out clearing the stores between two accounts; settings surviving a reload; every page with the demo student's data (`smoke.spec.ts`) and with a brand-new, empty account (`empty-account.spec.ts`). Emails are read from the stack's Mailpit inbox; accounts are made and deleted with the service-role key (tests only). Run with `npm run test:e2e:supabase`; not part of `npm test`. The seed's freshness and the date rules are unit tests (`tests/unit/seed/`).
- **CI:** `.github/workflows/test.yml` runs lint and the unit tests, the full demo-mode e2e suite in Chromium (3 shards, one merged report) and the time zone spec in WebKit on every push to `main`; a second job starts the local Supabase stack (Docker on GitHub's runners, no secrets), checks the generated types and runs `test:integration` and `test:e2e:supabase`.
