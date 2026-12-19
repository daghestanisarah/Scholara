# Tests

All of Scholara's tests live here, versioned with the code (D-040). Nothing in `tests/` is imported by the app, and `src/index.css` keeps `tests/` out of Tailwind's class scan, so none of it ends up in the production bundle (the build output is identical with or without the tests).

```
tests/
├── now.ts            # The frozen date (NOW) and time zone, shared by unit and e2e tests
├── dates.ts          # Date helpers for EXPECTED values (independent of the app's lib/dates)
├── tsconfig.json     # Type-checks the tests (part of `npm run build` through the root tsconfig)
├── unit/             # Vitest: pure logic (lib/, feature selectors, form validation)
│   ├── setup.ts      # Fakes Date at NOW (the mock data is relative to "now")
│   ├── factories.ts  # Builders for sessions, assignments, exams, courses…
│   ├── lib/          # One file per lib module
│   ├── pages/        # The branches of ErrorPage
│   ├── features/     # Feature logic: Overview selectors, search index, planner time and items, forms
│   ├── hooks/        # The auth store (account-change resets, password-recovery flag)
│   ├── scripts/      # The security headers (and that ARCHITECTURE.md lists them exactly)
│   ├── seed/         # The generated seed is fresh; its date rules
│   ├── services/     # The demo AI estimate; Supabase row mapping and Auth error mapping; every service has a Supabase implementation (`dataSources.test.ts`)
│   └── fixtures/     # Tiny hand-made files for the document tests (PDFs incl. a compressed object stream, .pptx, .docx)
└── e2e/              # Playwright: real browser flows against the production build
    ├── support/
    │   ├── fixtures.ts  # `test`/`expect`: frozen clock, theme, session, no network, no console errors
    │   ├── app.ts       # openPage, navigateInApp, waitForPage, SIZES, THEMES, APP_ROUTES, toast, overflow check
    │   └── calendar.ts  # importSampleCalendar (the PDF demo), calendar test files
    ├── files/        # Files for upload tests: calendars (.pdf, .ics, .txt, a renamed file), lecture-12.pdf (12 pages), photo.png (16×16)
    └── *.spec.ts     # One file per area (auth, deep-links, settings, planner, overview, calendar, …)
integration/          # Vitest against the local Supabase stack (see below)
e2e-supabase/         # Playwright against a supabase build and the local stack (see below)
```

## Running

| Command | What it runs |
|---|---|
| `npm test` | Unit tests, then the whole e2e suite. Run this before saying a task is done. |
| `npm run test:unit` | Vitest only (a few seconds). `npx vitest` watches. |
| `npm run test:e2e` | Playwright only. Builds the app and starts `vite preview` on port 4317 by itself. |
| `npm run test:e2e:ui` | Playwright's UI mode: pick tests, watch them, time-travel through each step. |
| `npm run test:smoke` | The ~15 tests tagged `@smoke` (one or two per area), about a minute. |

Useful options: `npx playwright test tests/e2e/planner.spec.ts`, `-g "Undo"` (by name), `--headed`, `--debug`. A failed test keeps a trace: `npx playwright show-trace test-results/<test>/trace.zip`.

**Browser:** Chromium for everything; in CI also **WebKit** (Safari's engine) for `time-zones.spec.ts` (the Playwright project `webkit`, defined only when `CI` is set, because Playwright's WebKit doesn't support macOS 13 either). Locally the tests use the installed **Google Chrome** (`channel: 'chrome'`), because Playwright's own Chromium doesn't support macOS 13; in CI they use Playwright's Chromium (`npx playwright install chromium`). Set `PW_CHANNEL=chromium` (or another channel) to override.

**Workers:** half the CPU cores locally (2 on a 4-thread laptop was faster than 4), 2 in CI. On a small machine run Playwright with `--workers=2` and Vitest with `--maxWorkers=2` (keep the default `forks` pool: `--pool=threads` loses the en-GB locale the config sets), run the suites one after another, and while working only the tests related to the change. On a slow machine, keep it awake during long runs (`caffeinate -i npm test` on macOS): a sleeping Mac makes tests time out.

## The frozen-date rule

**No test may depend on the real date.**

- The default "now" is **Wednesday 9 December 2026, 09:00, Asia/Amman** (`tests/now.ts`).
- **E2E:** every page gets `page.clock.setFixedTime(now)` (Date is frozen, timers still run), `timezoneId: 'Asia/Amman'`. A test that needs another time sets it itself: `test.use({ now: someDate })` (e.g. 21:00 for "Start tomorrow").
- **Unit:** `tests/unit/setup.ts` fakes `Date` at NOW (the mock data in `src/data/mock/` is built relative to "now" when it loads). Functions that take a `now` get it **explicitly**, usually a fixed literal date.
- Expected values that follow "now" (weekday names, "Thu 10 Dec", months of the sample calendar) are **computed** with `tests/dates.ts`, never typed as text.
- Proof: the whole suite also passes with another date: `TEST_NOW=2027-03-17T09:00:00+03:00 npm test`.
- **Week start** (D-069): Monday everywhere in the tests (the `en-GB` locale's first day, the demo student's and the test accounts' default). `week-start.spec.ts` changes it in Settings; unit tests call `setWeekStart` and `resetWeekStart` after (`weekStart.test.ts` checks all three starts in four zones).
- **Zone and locale** (D-068): the student's zone is Asia/Amman (`TIME_ZONE` in `tests/now.ts`; the demo student and the test accounts use it) and the locale is `en-GB` (Vitest: `TZ`, `LANG`, `LC_ALL` in both configs; Playwright: `timezoneId`, `locale`). A test of another zone sets the **device** with `test.use({ timezoneId: 'Europe/Berlin' })` (`time-zones.spec.ts`) and changes the student's zone through the app; unit tests pass the zone to the `lib/timeZone.ts` helpers or call `setTimeZone` and reset it after. Date ranges from `Intl` have thin spaces around the dash in en-GB ("14\u2009–\u200920 Dec"): write them that way in expectations.

## Other rules

- **No fixed sleeps.** Wait for what the user would see: `expect(locator).toBeVisible()`, `toHaveURL`, `toHaveAttribute`… (they retry). `waitForPage` waits for the heading and for loading skeletons to disappear.
- **Instant controls save in the background.** A status or a switch shows its new value before it is saved. In supabase-mode tests, wait with `rowSaved(page, table)` before a reload; CI is fast enough to cancel the save otherwise.
- **No network.** Only the preview server is reachable. Google Fonts gets an empty stylesheet (the app falls back to the system font); every other external request is aborted.
- **No console errors.** Any `console.error`, `console.warning` or uncaught exception fails the test (the `_consoleCheck` fixture).
- **Locators:** prefer roles and labels (`getByRole('button', { name: 'Save changes' })`, `getByLabel('Email')`). Use CSS only for things without a role (the file input, the hatch overlay).
- **Mock data is in memory.** `page.goto` reloads the app and resets it. To keep data between pages (e.g. after importing a calendar), use `navigateInApp`.
- **Each test starts fresh** (its own browser context), so tests can run in parallel and in any order.
- **Sizes and themes:** `SIZES` (1440×900, 1188×593, 1024×768, 375×812) and `THEMES` from `support/app.ts`; `test.use({ theme: 'dark' })`, `test.use({ viewport: SIZES.phone })`.
- **Errors on purpose** (`errors.spec.ts`): the app has no crash switch. Replace a page's file with `page.route(/\/assets\/SettingsPage-…\.js$/)` (code that throws, an aborted request, or HTML), then check with `expectOnly` that the console has only the expected errors.
- **App bugs:** if a test finds a real bug, don't change the test to match it and don't fix the app silently. Mark it `test.fail()` with a comment explaining the bug, and report it.

## Adding a test

1. **Logic** (a pure function in `src/lib/` or a feature's `*.ts`): add `tests/unit/lib/<module>.test.ts` or `tests/unit/features/<name>.test.ts`. Import with `@/…`; build inputs with `factories.ts`; pass `now` explicitly.
2. **A flow in the browser:** add to the area's `tests/e2e/<area>.spec.ts` (or create one). Always import `test` and `expect` from `./support/fixtures`, open pages with `openPage`, and compute date text with `tests/dates.ts`.
3. Tag one or two key tests per area with `@smoke` in the title.
4. **Binary fixtures** (PDF, PowerPoint, Word): keep them tiny and made by hand or a small script, never real course files. The unit tests read them with `readFileSync(new URL('../fixtures/<name>', import.meta.url))`.
5. **A new service or page:** give the service a Supabase implementation (`dataSources.test.ts` fails otherwise) and add the page to `appPages` in `tests/e2e-supabase/support.ts`, so it is opened with the demo student and with an empty account.
6. Run `npm run lint`, `npm run build` (type-checks the tests) and `npm test`.

## Integration tests (the database)

`tests/integration/` tests the Supabase database itself (D-054) with Vitest: `npm run test:integration`, after `npm run db:start` (needs Docker; see the README). Since step 3d the stack runs Storage, which takes about 2 minutes to become healthy: if `npm run db:start` or `npx supabase db reset` stops with a health-check timeout, start it with `npx supabase start --ignore-health-check` and wait until `docker inspect supabase_storage_scholara --format '{{.State.Health.Status}}'` says `healthy` (a reset is applied anyway). They use real accounts (made and deleted with the service-role key, which the tests read from `supabase status`; it never goes into a file or `src/`) and run one file at a time.

- `rls.test.ts`: every table, two students and the anonymous key. **A new table must be added to `CASES`** (a test fails otherwise).
- `schema.test.ts`: RLS on, four own-rows policies and an owner column on every table; no rights for the anonymous role; no trace of an LMS connection (D-066).
- `signup.test.ts`, `rules.test.ts`: the signup trigger, email confirmation, grades and graded work (D-066: its owner edits and deletes it, another student can't), deletes and links, session status, conversation activity.
- `seed.test.ts`: reloads the demo seeded at the frozen NOW (`set scholara.seed_now`) and compares every value with the mock data at NOW, then reloads it at the real now.
- `services.test.ts`: the Supabase implementations of the student and notification-settings services, through the app's own client (`vi.stubEnv` gives it the local URL and public key).
- `items.test.ts`: the Supabase assignment, project, exam and progress services (D-060): seeded at the frozen NOW (`support/seed.ts`, shared with `seed.test.ts`), the demo student's items equal the mock data at NOW; every seeded item can be edited and deleted, graded work too, and grades can be entered, changed and cleared (D-066); a new student's add/edit/status/delete; another student sees and changes nothing.
- `planner.test.ts`: the Supabase study session, task and material services (D-061), with the clock set by a fake `Date`: at NOW the demo reads like the mock and "Plan for me" makes the mock's plan; accepted suggestions are saved once and not suggested again; status on both sides of now; `apply_session_batch` for "this / following / all" with detached sessions, exact Undo, all or nothing, and two students; links, notes, JSON columns and uploads of materials.
- `courses.test.ts`: the Supabase course service (D-059): the seed reads like the mock courses, add/edit/delete, class times replaced in order, the weekly target saved, changed and refused with the course (D-064), the delete impact and cascade, and `save_course` reaching only the caller's rows.
- `errorReports.test.ts`: the error reports (D-065), the one table students can only add to: own reports only, only the report columns, no reading, changing or deleting, nothing for the anonymous key; 20 an hour; the 90-day cleanup; a report outlives its account. `schema.test.ts` and `rls.test.ts` name it as their only exception.
- `storage.test.ts`: files in Supabase Storage (D-071): the three buckets and their limits and types; a material's file stored, opened by signed link, estimated again and removed with the material or its course; pre-3d materials; another student and the anonymous key can't read, list, add or remove; the 500 MB quota (made tiny for one test with `withQuota`, then put back) refuses an upload with "full" and still allows replacing a file; the calendar file follows saves, failed saves and clearing; the profile photo is stored, replaced and removed, and an old data URL still shows.
- `calendar.test.ts`: the Supabase calendar, notification and conversation services (D-062): the demo reads like the mock; replacing a calendar is all or nothing; the dates form's save (D-070) renames the semester in the same step, keeps the upload's time and file, and refuses an empty or too long name; `edited_at` follows changes by hand, not imports or a course's cascade; the current week follows the calendar; read states; messages, titles and context; another student sees and changes nothing.

The frozen-date rule applies: times are built from `NOW` (`tests/now.ts`), and session status is worked out with `NOW` passed in.

## Supabase-mode e2e tests

`tests/e2e-supabase/` (`npm run test:e2e:supabase`, after `npm run db:start`) builds the app in supabase mode into `dist-supabase/`, serves it on port 4318 with the security headers, and drives the auth flows (`auth.spec.ts`), course management (`courses.spec.ts`) and the demo's and a new account's assignments and exams (`items.spec.ts`), and the planner and materials (`planner.spec.ts`: accept → reload → still there, a series with Undo, what survives a reload), every page with the demo student's data and the built files without mock data (`smoke.spec.ts`), every page with a brand-new, empty account (`empty-account.spec.ts`), the semester dates typed in, saved and filled in again after a reload (`semester-dates.spec.ts`, D-070), the profile photo and the calendar file stored in Storage (`files.spec.ts`, D-071), and the report of a crash (`errors.spec.ts`) against the local stack. `deleteAccounts` removes each test account's files from the three buckets before the account. Emails (confirmation, reset, email change) are read from the stack's Mailpit inbox (`emailsTo`, `authLink` in `support.ts`). Exception to the frozen-date rule: these tests use the **real time**, because Supabase Auth checks token times against its own clock; they don't assert anything date-dependent. One worker, since the flows share the inbox and the auth rate limits. If `auth.spec.ts` fails with "issued in the future? Check the device clock", the computer's clock is behind the database's: switch "Set time automatically" off and on.

## CI

`.github/workflows/test.yml` runs on every push to `main`, in parallel jobs: `test` (`npm run lint`, `npm run test:unit`); `e2e`, the **full demo-mode suite** in Chromium split over 3 machines (`--project=chromium --shard=N/3`), merged by `e2e-report` into one HTML report (`playwright-report`, uploaded on every run); `webkit`, `time-zones.spec.ts` in WebKit (`playwright-report-webkit`). Each job installs only the browser it needs. `npm run test:smoke` is still there for a quick local check. A second job (`database`) starts the local Supabase stack on the runner (no secrets), checks that `database.types.ts` matches the migrations and runs `npm run test:integration` and `npm run test:e2e:supabase`.
