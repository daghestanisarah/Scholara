# Progress Log

Update this file after completing each major task. Newest entries at the top of "Done".

## Current status

**Phase:** All 4 planning work phases are **done**: 1 (the semester calendar, D-037 to D-039), 2 (study estimates for course materials, D-041, D-042), 3 ("Plan for me", the study-plan generator, D-043 to D-047) and 4 (repeating sessions, touch drag, Move, planner deep links and study sessions in search, D-048 to D-051; Inter self-hosted, D-052). All tests live in `tests/` (Vitest + Playwright, D-040); `npm test` runs them.

**Backend step 1 (Supabase) is done** (2026-12-17, parts 1–6, D-053 to D-063): in supabase mode the sign-in and everything the student enters is saved in the database, protected by row-level security. Uploaded files and the profile photo are stored in Supabase Storage since step 3d (D-071). Still demos: the AI features. **Scholara has no LMS connection, by design** (D-066): students enter or upload everything themselves, and every item is theirs to edit. The app is ready to go online but **not deployed yet**; the steps are in ARCHITECTURE → "Putting Scholara online".

## Next up

**The backend plan** (the step numbers used in the docs):

1. Accounts and database: **done** (D-053 to D-064)
2. Reliability basics: **done** (D-065)
3. Files, time zones and global basics, in four parts: **3a time zones and Intl formats: done** (D-068); **3b week start and credit system: done** (D-069); **3c "Enter your semester dates" form: done** (D-070); **3d files in Supabase Storage: done** (D-071)
4. Real AI
5. Reminders
6. Privacy and account tools
7. Full reliability

Then a beta with 20–50 students, then Launch (domain, real email, Arabic right-to-left). Later: study profiles per major, a personal development journey, a moderated question-and-answer community.

- [ ] **Apply `20261218100000_time_zone.sql`, `20261219090000_week_start_credits.sql`, `20261220090000_semester_dates.sql`, `20261221090000_calendar_edited_at.sql` and `20261222090000_file_storage.sql` to the hosted project** once it exists or if it runs an older version: `npx supabase db push --remote --dry-run`, then `npx supabase db push --remote` (all only add or widen, so before or after the code; D-068 to D-071). After the last one, check in the dashboard that the three buckets and the trigger `objects_check_storage_quota` on `storage.objects` exist
- [ ] **Stored files, follow-ups (D-071):** deleting an account must also remove its files (step 6); a file whose removal failed stays and counts towards the 500 MB, so a cleanup of files without a row would help; the Pro plan before the beta (ARCHITECTURE → "Putting Scholara online")
- [ ] **Error reports:** run the 90-day cleanup on a schedule (`pg_cron`), and mention the reports in the privacy text: they stay, without an owner, after an account is deleted (D-065)
- [ ] **Google sign-in** (a second way to sign in next to email and password)
- [ ] **Apply `20261217180000_remove_lms.sql` to the hosted project**, if it already runs an older version: first put the new code online, then `npx supabase db push --remote --dry-run` and `npx supabase db push --remote` (D-066)
- [ ] **First deploy** (you, in the dashboards): ARCHITECTURE → "Putting Scholara online", steps 1–7. Real emails (step 6) before real students sign up
- [ ] Repeating-session follow-ups (suggestions, not started): "Doesn't repeat" for a whole series (today: delete the following sessions); a series' details could list its occurrences; Plan for me could suggest a weekly series instead of single sessions
- [ ] Touch follow-ups (suggestions): dragging a To Schedule item by touch (today it has Schedule); a short vibration when a block is picked up, where the device supports it
- [ ] **Plan for me: quizzes** are not planned yet (D-044): quiz exams and quiz-type assignments are ignored by the generator
- [ ] **Plan for me: per-course coverage for exam periods:** a vague midterm/final period uses the default coverage for every course; only exact exams have the "Covers" override (D-044)
- [ ] Plan for me follow-ups (suggestions, not started):
  - On the narrowest ghost blocks (a 7-letter code like MATH250 at 1188px) the corner `Sparkles` gives way to the code; the dashed outline still marks them.
  - Switching the horizon in the dialog plans again with each fix: about 250 ms in the browser with the mock data. Memoising the per-day free slots would make it faster if real data is bigger.
- [ ] The study estimate is a demo until the backend exists (`POST /ai/material-analyze`, contract in `services/aiService.ts`, D-042): lengths are real where the browser can read them, difficulty comes from the type, course level and title words. Saved in supabase mode
- [ ] Material row follow-ups (suggestions, not started): with the file size hidden on narrow lists (2026-12-15), 1024px rows are all one height again, but on phones the meta line still takes 3 lines (format, category, estimate, planner badge), so rows are 113–157px. In the Course Details card at 1188px two CS301 rows stay taller because a title and the "Summary ready" badge wrap; the badge could move to the title line
- [ ] The calendar extraction for PDF, Word and photos is a demo (sample calendar) until the backend exists (`POST /ai/calendar-extract`, contract in `services/aiService.ts`)
- [ ] **Logo in dark mode:** the logo PNG has a white background and shows as a white box in the dark sidebar. Get a transparent/dark-background variant from the designer (the logo and its container were deliberately not changed)
- [ ] Get logo variants from the designer (transparent bg, horizontal, icon-only for the favicon)
- [ ] Make reminders actually use the lead days per complexity (enabled types already hide notifications in the bell and Overview); nothing creates notifications yet, so the bell of a real account stays empty (step 5)
- [ ] Add further UI components as pages need them and document them
- [ ] At 1024–1183px the To Schedule panel stays under the calendar (D-034); a side sheet was rejected because dragging from it would cover the drop target. Revisit only with a different drag design
- [ ] Study Materials follow-ups (suggestions, not started): summaries for uploads (needs the AI feature); sort options (name, course, size); upload several files at once
- [ ] **Connect a real AI provider** (needs the backend; the key must stay on the server): replace `requestAssistantReply()`/`getAssistantStatus()` in `services/assistantService.ts` (steps in ARCHITECTURE → "Connecting a real AI provider"). The backend also needs the materials' real content (the demo materials have no file) to answer about them.
- [ ] AI Assistant follow-ups (suggestions, not started): an "Ask AI" button on Study Materials / Course Details that opens the assistant with that material selected (e.g. `?material=` in the URL); streaming replies; copy/regenerate a reply; search in the history
- [ ] Search follow-ups (suggestions): show which message matched in a conversation result; a backend search endpoint could replace `useSearchIndex` once there is a real API
- [ ] Replace the default favicon once an icon-only logo file exists
- [ ] Notification follow-ups (suggestions): real-time arrival (needs a backend), "mark as unread", notifications for student-added items
- [ ] Colour-budget follow-up (D-032, suggestion): deadline-reminder tiles could follow the countdown once notifications carry a due date
- [ ] Overview height: 1.97 screens at 1440×900 while the "Set up your semester" checklist shows (D-046; it goes away once done or hidden). "Coming up" now only shows when today is free or done (2026-12-15)

## Done

### 2026-12-19: Backend step 3d: files in Supabase Storage (D-071)

- Uploaded study materials, the imported calendar file and the profile photo are stored in three private buckets (`materials` 25 MB, `calendars` 10 MB, `avatars` 512 KB), in the student's own folder. Materials open and download after a reload and on other devices, through 60-second signed links; the "kept in this browser tab" notes show in demo mode only.
- 500 MB per student, set in one place (`private.storage_quota_bytes()`) and enforced by a trigger on `storage.objects`; a full storage says how much is used. Settings → Semester calendar gets "Download file".
- Old .doc/.ppt must start like an Office file (OLE) and .ics with `BEGIN:VCALENDAR` before upload. Calendar files are limited to 10 MB (was 25 MB).
- Migration `20261222090000_file_storage.sql`; local Storage is on in `supabase/config.jsonc`.

### 2026-12-19: Two small calendar fixes after 3c (D-070)

- The empty Semester calendar page links straight to "Enter the dates yourself", next to "Import calendar".
- Settings → Semester calendar says "calendar.pdf, uploaded 12 Dec · edited 18 Dec" once a date was changed by hand, and "Entered by you, 18 Dec" when every date was typed in. Migration `20261221090000_calendar_edited_at.sql` (`academic_calendars.edited_at`, set by a trigger).

### 2026-12-18: Backend step 3c: "Enter your semester dates" (D-070)

- New page `/calendar/dates`: the semester's name, first and last day; optional classes start and end (teaching weeks or a date), the midterm and final exam periods in any calendar precision, and breaks and holidays as rows. Saves the same records as the import; opens filled in from the saved calendar; dates it doesn't cover (registration, course exam days…) are kept, and unchanged dates keep their records.
- Linked from the Overview checklist ("Enter dates"; the step is now "Semester calendar added"), the import page and Settings → Semester calendar ("Edit dates").
- Migration `20261220090000_semester_dates.sql`: `save_academic_calendar` also renames the profile's semester and can keep the earlier upload's time and file.

### 2026-12-18: Sign-in focus fix, a US sign-up test, the week start note

- **Focus fix:** the sign-in, sign-up, forgot and reset password pages focused their error or confirmation alert in a `requestAnimationFrame` after an `await`, which could run before React had rendered the alert (the flaky Supabase-mode "sign up, confirm the email, then sign in" test). `useFocusAfterRender` (`features/auth/`) focuses it in an effect after the render instead.
- **Test:** a Supabase-mode sign-up with locale en-US from America/New_York gets that time zone and a Sunday week start.
- **Settings → Study preferences:** while a new week start is unsaved, one muted line under the field says "Weeks you’ve already studied keep their old start day." No dialog.

### 2026-12-18: Backend step 3b: week start and credit system (D-069)

- **Week start:** Saturday, Sunday or Monday (Settings → Study preferences; a new account gets the browser's). The planner week, the month grid, the Overview's week, weekly targets, the pace grace period, Plan for me's "This week", teaching weeks and every weekday list start on that day at 00:00 in the student's zone.
- **Credit system:** credit hours, ECTS or none (Settings → Profile). Credits in half steps; the course form's label, limits (12 / 30) and suggested target (1.5 h per credit hour, 0.75 h per ECTS, 3 h per course without credits) follow it. Switching keeps the numbers.
- Migration `20261219090000_week_start_credits.sql`. Tests: `weekStart.test.ts` (every week start in four zones: start of week, grace period, weekly hours, teaching weeks, month grid, daylight saving), credit rules in `courses.test.ts` and `courseForm.test.ts`, `tests/integration/weekStartCredits.test.ts`, `tests/e2e/week-start.spec.ts`.

### 2026-12-18: CI runs the full demo-mode e2e suite, and the time zone spec in WebKit

- `.github/workflows/test.yml`: the full Chromium suite on every push (3 shards, one merged HTML report), plus `time-zones.spec.ts` in WebKit (Safari's engine). Replaces the smoke-only step. Locally nothing changes (Chromium only). Failures also show as annotations on the run (`github` reporter).
- **Two app bugs it found, fixed:** Settings → Semester calendar's buttons were 12px too wide at 1024px on Linux (the row now wraps); "Find important dates" clicked before the student had loaded built the demo calendar as if it were week 1, so Plan for me skipped the finals (the import now waits for the student).
- Test fixes: WebKit-only browser notices (an unused font preload, no cross-origin isolation) don't fail the console check; the layout sweep names the element that overflows.

### 2026-12-18: Backend step 3a: time zones and Intl formats (D-068)

- **Every student has a time zone** (`profiles.time_zone`, checked by the database; set at sign-up from the browser; demo student: Asia/Amman). Today, this week, overdue, due tomorrow, teaching weeks, weekly targets, pace labels and Plan for me use it, not the device's zone. New accounts count teaching weeks from the Monday of their own sign-up week (was Amman's).
- **Settings → Profile → Time zone:** a searchable list of the zones both the browser and the database accept.
- **Overview notice** when the device is elsewhere: "Use Berlin" or "Keep Amman" (hidden on that device until its zone changes again). Never switches by itself.
- **Deadlines** stay the same moment after a zone change; date-only values never shift; daylight-saving days work (skipped hour moves forward).
- **Formats:** dates, times, ranges and numbers through `Intl` in the browser's locale (the fixed en-GB is gone). Hard-coded English words left are listed in D-068.
- Migration `20261218100000_time_zone.sql`. Tests: `timeZone` unit tests (Amman, Berlin, Los Angeles, Auckland), `tests/integration/timeZone.test.ts`, `tests/e2e/time-zones.spec.ts`.

### 2026-12-18: Edits keep the priority; red Delete buttons (D-067)

- **Priority:** editing an assignment or project keeps its priority (before, saving set it equal to the complexity, e.g. Lab 6 dropped from high to medium). A new item still gets its complexity as its priority. Mock and Supabase alike.
- **Delete buttons:** a new `danger-ghost` button style (red `danger` text, existing tokens) on every button that starts a delete: details windows, Settings' Remove buttons, "Delete course", the conversation trash icons and a custom task's trash. The details footers' "Delete" showed dark before.
- Tests: `itemPriority` and `buttonClasses` unit tests, a priority test in `tests/integration/items.test.ts`, the `delete-buttons` e2e spec (colour and AA contrast, light and dark).

### 2026-12-17: No LMS connection; every item is the student's; grades (D-066)

- **Moodle is gone** from the app, the data model, the database and the demo: Settings has no such section, and no label or rule says where an item came from. The demo student has the same courses, work and materials, as their own.
- **Nothing is read-only:** every course, assignment, project, exam and material can be edited and deleted, graded work too.
- **Grades:** the Edit form has "Grade" and "Out of". Entering a grade marks work as graded, clearing it marks it as completed; an exam's grade can be entered once it is over. Shown as "17.5 / 20 (88%)". The database checks the same rules.
- **Migration** `20261217180000_remove_lms.sql` drops four `source` columns, `moodle_course_id`, the `item_source` domain and the read-only triggers, and adds the grade checks. No row is changed or deleted. Online: new code first, then the migration.
- **Wording:** demo notifications and two notification settings no longer suggest that a university posts things in Scholara.
- Tests: unit 542 → 591, e2e 173 → 175, integration 165 → 167, supabase-mode e2e 23 → 23.

### 2026-12-17: Reliability basics: error screen, recovery after a deploy, error reports (D-065)

- **A crash no longer looks like "Page not found":** a calm "Something went wrong" screen with Reload; inside the app the sidebar and top bar stay.
- **Open tabs survive a deploy:** when a page's old file is gone, the tab reloads once and opens the page in the new version. Not while something is unsaved, not without a connection, and never in a loop.
- **Error reports** go to our own table `error_reports` (migration `20261217150000_error_reports.sql`), cleaned of personal data. Students can add reports but not read them; 20 an hour at most. How to read them: ARCHITECTURE → "Putting Scholara online", step 8.
- **One leave warning:** Settings, the planner's review and the calendar import share `useUnsavedChanges`; they behave as before.
- **No change to the security headers.** Cloudflare's default caching is right; a long cache for `/assets/*` would have been harmful (D-065).
- Tests: unit 489 → 542, e2e 157 → 173, integration 153 → 165, supabase-mode e2e 22 → 23.

### 2026-12-17: A weekly study target for every course (D-064)

- **Add/Edit course** has "Weekly study target (hours)", filled in with 1.5 h per credit (3 h without credits) and editable from 0.5 to 20 h. Moodle courses can change it too.
- **Course pace works for real students:** the target is saved with the course in `study_progress`, where the pace already reads it, in both modes (migration `20261217120000_save_course_weekly_target.sql`). The demo's targets are unchanged.
- **Courses without a target** show "Set a weekly target" on Course Details and "No weekly target yet" on My Courses, not an empty bar.
- **Settings → Study preferences** compares all targets with the weekly study time, in one neutral line.
- Tests: unit 463 → 489, e2e 156 → 157, integration 151 → 153, supabase-mode e2e 21 → 22.

### 2026-12-17: Backend step 1, part 6 of 6: calendar, notifications, conversations, empty accounts and the hosting steps (D-062, D-063). **Step 1 is done.**

- **The last three services in both modes:** the semester calendar, notifications and AI Assistant conversations. Replacing a calendar is one all-or-nothing database function (migration `20261217090000_academic_calendar_functions.sql`).
- **No service falls back to demo data any more.** A unit test fails if one does, and supabase builds no longer contain the demo data at all.
- **The current week follows the semester calendar:** after importing one, "Week 1" becomes the real week everywhere.
- **Every page checked with a brand-new, empty account. Fixed:**
  - Plan for me, Add assignment, Add session, Add task and Upload material were dead ends without a course. They now say so and link to Add course.
  - To Schedule said "All caught up" with nothing in it; it now says "Nothing to schedule yet".
  - Without a semester name, the Semester calendar said "Important dates for ." and the sidebar and Settings showed an empty line.
  - The AI Assistant said conversations are lost on reload (they are saved now), and looked courses up in the demo data.
  - Moodle showed the demo student's connection with 5 courses; a real account starts not connected.
  - The sample calendar of the demo import used the demo student's week and exams.
  - Notification and import texts talked about "a server"; they now say what doesn't work yet.
- **Ready for hosting:** `wrangler.jsonc` and `.nvmrc`; every build writes the security headers to `dist/_headers`; a hosted build with demo data or a local database address is refused. Checked with Cloudflare's local server: all headers present, `/planner` opens after a reload. A beginner's guide is in ARCHITECTURE → "Putting Scholara online", a summary in the README.
- **Nothing was deployed**, and no hosted project was created.
- **Search, found by the tests:** right after a save, the top-bar search could show the old results for a moment (longer on a slow connection). It now shows "Searching…" until the new ones are there.
- Tests: unit 432 → 463, e2e 156, integration 139 → 151, supabase-mode e2e 14 → 21.

### 2026-12-16: Backend step 1, part 5 of 6: study sessions, tasks and materials (D-061)

- **Three services in both modes:** `studySessionService`, `studyTaskService` and `courseMaterialService`. "Plan for me", the planner, Study Materials, the Overview and Course Details work unchanged on saved data.
- **Session status stays derived:** only completion is stored; tested on both sides of now.
- **The batch function** `apply_session_batch` (migration `20261216140000_apply_session_batch.sql`): a repeating session's "this / following / all", new series, deletes and Undo in one all-or-nothing step that runs as the signed-in student. Detached sessions keep their own time. Undo restores the exact rows, completion time included.
- **Plan for me:** accepted suggestions are saved as Scholara's with their reason, stay after a reload and are not suggested again.
- **Materials:** links, notes, estimates, the student's edit and the study plan are saved. The files are not until backend step 2: after a reload the details say "File not stored yet. Upload again to open it."
- **Search** follows sessions and materials too.
- **Bug fixed (both modes, older than this part):** the details of a session opened from the search or a `?session=` link came back after the first close. They now close at the first try.
- **Mock builds stay free of Supabase code:** a new smoke test checks the built files (a service object that called itself had kept its code in).
- The upload dialog no longer says "Scholara has no server yet"; it says uploaded files are kept in this browser tab only for now.
- Tests: unit 427 → 432, e2e 154 → 156, integration 114 → 139, supabase-mode e2e 11 → 14.

### 2026-12-16: Backend step 1, part 4 of 6: assignments, projects, exams and progress (D-060)

- **Four services in both modes:** `assignmentService`, `projectService` (with milestones, in order), `examService` (with coverage) and `studyProgressService` (read only). Each has an interface, a mock and a Supabase implementation, like the course service. No page changed; in supabase mode the Assignments page, the Overview, My Courses, Course Details and the planner read the student's coursework from the database.
- **D-030 in both places:** the refusals read the same in both modes (shared `lib/studentItems.ts`). The database also refuses them, and allows only an assignment's or project's status and an exam's coverage on Moodle items.
- **The seed keeps the mock's order** for assignments, projects and exams; regenerated with `npm run db:seed`.
- **Search follow-up:** the course, assignment, project and exam services announce every successful write (`services/dataChanges.ts`), and the top-bar search index reloads on it. A new, edited or deleted course or item is current in the very first results, without a reload. The e2e test for this fails when the signal is switched off.
- **Interim:** sessions, tasks and materials are still mock data in supabase mode until part 5.
- Tests: unit 406 → 427, e2e 153 → 154, integration 105 → 114, supabase-mode e2e 9 → 11.

### 2026-12-16: Backend step 1, part 3 of 6: courses and course management (D-059)

- **Course service in both modes:** `createCourse`, `updateCourse`, `deleteCourse` and `getCourseDeletionImpact` join `getCourses`/`getCourseById`. The shared rules are in `lib/courses.ts`. Supabase saves a course and its class times in one step with the new database function `save_course` (migration `20261216100000_save_course.sql`, `security invoker`, `authenticated` only). Deleting cascades in the database (D-055).
- **My Courses:** an "Add course" button (header and empty state). `/courses?add=1` opens it too. Every course is listed, also one without progress yet (0 of 0 hours).
- **Course Details:** "Edit course" for every course. "Delete course" for courses the student added, with a confirmation listing what goes ("3 assignments", "1 exam", …). Afterwards My Courses opens with "CS101 deleted.".
- **Moodle courses:** only the colour and class times can be changed, and they can't be deleted. Both the services and the database refuse other changes.
- **One form, `CourseFormModal`:** code, title, instructor, credits, colour swatches, description and weekly class times. It also refuses a code the student already has.
- **Overview checklist:** a first step, "Add your courses", so it now has five steps.
- **CI:** the supabase-mode Playwright report is uploaded on every run, not only on failure.
- **Interim:** in supabase mode, items (assignments, sessions, materials, …) are still mock data with mock course ids until part 4, so they don't appear under database courses.
- Tests: unit 371 → 406, e2e 149 → 153, integration 97 → 105, supabase-mode e2e 8 → 9.

### 2026-12-16: CI fix and calmer email limits after part 2; optional profile details

- **CI failure (runs #9–#12):** on GitHub's fresh stack the repeated sign-up in `signup.test.ts` hit Supabase's per-address email limit (429, `max_frequency` 1 s), so the supabase-mode e2e step never ran. Fixed:
  - test-friendly local/CI limits (`max_frequency` 1 ms, `email_sent` 1000/hour; the hosted defaults are documented separately in ARCHITECTURE → "Auth email limits");
  - the test sets the address's "sent at" time an hour back instead of relying on timing.
- **Email limits (429) never show an error or reveal an account:**
  - sign-up shows "Check your email";
  - the password reset shows its usual confirmation;
  - Resend shows "Please wait a minute before asking for another email." with the button disabled for 60 s.
  - Checked by unit tests (mocked client), integration tests (a real 429 caused by setting "sent at" an hour ahead) and an e2e test (the same, through the pages).
- **Settings → Profile:** only first name, last name and email are required; university, faculty, major and year are optional. The year can be unset (migration `20261216090000_optional_academic_year.sql`; new accounts start without one). The profile menu and sidebar leave empty parts out.
- Tests: unit 367 → 371, integration 93 → 97, supabase-mode e2e 7 → 8.

### 2026-12-15: Backend step 1, part 2 of 6: Supabase Auth, profile, preferences and notification settings (D-058)

- **Auth (supabase mode):**
  - Sign-up with a confirmation email ("Check your email" + Resend; the same answer for an existing email).
  - "Confirm your email first." + "Resend confirmation email", only after the right password.
  - Password reset through the new `/reset-password` (outside both guards; works once).
  - Email change with confirmation links to both addresses ("Changing to …" in Settings; the profile email can't be written directly, new migration).
  - An expired-link notice on `/login`. Sign-out for this browser only. Error messages are fixed (`AuthFailure`), never raw.
- **`useAuth`:** a `loading` state (the guards show nothing until the session is known), `userId`, `passwordRecovery`. `startAuth()` from `main.tsx`.
- **Shared stores cleared on sign-out** or when another account signs in (`onAccountChange`: `useCurrentStudent`, `useNotifications`); late loads for the old account are ignored.
- **Services moved:** `studentService` (profile, preferences, checklist, photo; `currentWeek` from `teaching_week_one`) and `notificationSettingsService`. Each service now has an interface, and the build picks one implementation with `IS_SUPABASE`. Mock bundles contain no supabase-js or Supabase service code (`bySource()` kept both; replaced).
- **D-031 amended by D-058:** supabase-js tokens in localStorage, with a strict CSP and other headers. The exact headers for the hosting are in ARCHITECTURE; `vite preview` sends them, so every e2e test runs under the CSP.
- **Mock mode unchanged** (same flag, same flows).
- **Tests** (`npm test`: 367 unit + 149 e2e, all green under the CSP):
  - unit 353 → 367: the auth store, link errors, Auth error mapping, the security headers and that the docs list them exactly, the new-password form;
  - integration 82 → 93: the services through the app's client; the demo student equals the mock; "confirm" only after the right password; a repeated sign-up reveals nothing;
  - new `npm run test:e2e:supabase`, 7 tests: the email flows through the local inbox, the store reset across two accounts, settings surviving a reload. It runs in CI's database job.
- **Config:** the auth redirect URLs are now `/**` patterns for the dev, preview and both e2e ports.

### 2026-12-15: Backend step 1, part 1 of 6: the database, RLS, the seed and the data-source switch (D-053 to D-057)

- **Local stack on this Mac:** Colima 0.10 + Lima 2.3 + the Docker CLI 29 in `~/.local` (Docker Desktop and OrbStack don't support macOS 13 any more). Only the database, auth, the API and the mail inbox run: about 400 MB in the VM (2.3 GB on the Mac with a 2 GB VM); `colima start` about 1 min, `npm run db:start` 20–40 s after the first download.
- **Schema** (`supabase/migrations/20261215120000_initial_schema.sql`): 18 tables (the requested ones + `study_progress`), RLS on all with own-rows policies, (parent, user) foreign keys, the signup trigger (profile + default preferences), the profile email following the account, D-030 guards, the course-delete cascade (D-055), links as nullable columns (D-056), conversation activity, session completion only (D-054).
- **Seed:** generated from the mock data (`npm run db:seed`, D-057); Lina signs in with `scholara-demo-local` (local only).
- **Switch:** `VITE_DATA_SOURCE` (`.env.example`), `services/dataSource.ts` (`bySource`), `services/supabase/client.ts`, generated `database.types.ts`, `rows.ts` (session status on read). The build refuses service-role/secret keys in `VITE_` variables. **No service uses Supabase yet**: supabase builds still run on mock data until parts 2–6.
- **Tests:** `npm run test:integration` (82 tests: RLS for all 18 tables × own/other/anonymous, catalog rules, sign-up, D-030, deletes, session status, seed = mock at NOW); unit tests for the seed's freshness and date rules, the browser-variable check and the row mapping (335 → 353). CI: a second job with the local stack. Existing unit and e2e suites unchanged, in mock mode.
- `mockSessionSeeds` is now exported from `data/mock/studySessions.ts` (the generator needs the `skipped` flag). ARCHITECTURE: the mock sessions count was stale (15 → 12, from the lighter demo week).

### 2026-12-15: Polish before the backend: flaky test, colour budget, Overview, material rows, lighter demo week

- **Flaky test fixed:** `navigateInApp(page, path, expectPath)` waits for the URL the page ends on. The Semester calendar `?event=nope` test now waits for `/calendar` (the page removes the unknown id with `replace`) and the toast. `deep-links.spec.ts` with `--repeat-each=20`: 360/360 passed.
- **Colour budget (D-032, no rule change):**
  - The Assignments **"Due soon"** tile still counts 3 days ("Within 3 days") but is amber only while something is due today or tomorrow (`dueTodayOrTomorrow`, the `countdownTone` rule); otherwise neutral. With the mock data one item is due tomorrow, so it stays amber.
  - The **bell's unread dot** is navy `primary-600` (periwinkle in dark), not red; the accessible label is unchanged.
- **Overview, Today's plan:** "Coming up" only when today has no sessions (up to 3) or all of today's are completed (at least 1). Page height (with the semester checklist showing):

  | Window | Before | After |
  |---|---|---|
  | 1440×900 | 1840px (2.04 screens) | 1775px (1.97) |
  | 1188×593 | 1840px (3.10) | 1775px (2.99) |
  | 375×812 | 2623px (3.23) | 2395px (2.95) |

  Part of the difference is the lighter demo day (1 session today instead of 2). Most of the remaining height is the "Set up your semester" checklist (D-046), which goes away once done or hidden.
- **Material rows:** a file's size hides where the list is narrow (container queries like "Added": Study Materials below 48rem, the Course Details card below 24rem); a link's site name always shows; the details keep the size.

  | Rows | Before | After |
  |---|---|---|
  | Study Materials 1440 / 1188 | 11×93, 1×92 | unchanged |
  | Study Materials 1024 | 9×93, 1×92, **2×117** | 11×93, 1×92 |
  | Study Materials 375 | 113–157 (3-line meta) | unchanged: the meta still wraps to 3 lines without the size (Next up) |
  | Course Details CS301, 1440 | 83, 87, 86 | unchanged |
  | Course Details 1188 | 99, 143, 122 | unchanged (title and "Summary ready" wrap, Next up) |
  | Course Details 1024 | 139, 179, 178 | 119, 159, 158 |
  | Course Details 375 | 99, 123, 122 | 99, 123, 102 |
- **Lighter demo week:** neither change alone got "Plan for me → This week" to 1–2 shortfalls (4 h target only: 7 suggestions, 4 short; removing sessions only: at best 8 and 3), so both: `dailyStudyHours` 4 and three planned sessions removed (ss-05 Wed, ss-07 Thu, ss-12 Sun; Thursday is now free). This week: **10 suggestions, 2 items short (about 5.5 h)**, neither due within 2 days; "Allow longer days (up to 6 h)" → 17 suggestions, 1 short; "Also use afternoons" → 19, everything fits. The week has 10 sessions, 12.5 h.
- **Tests:**
  - **Unit 335** (+4: the "Due soon" summary rule; "Coming up" for a busy, free and finished day; the mock plan re-pinned for every horizon and the This week fix chain).
  - **E2E 149:** the planner, Overview, Plan for me and planner-extras specs follow the new mock week (today's session is now MATH250 Homework 7 at 20:00; the class-drop test uses the CS301 lecture; the phone agenda shows "A free Thursday"). The Overview plan test checks that "Coming up" appears once today is done. The checklist test is `test.slow()` (it took 29.5 s of 30).
  - The amber "due within 2 days" shortfall line is no longer reached by the mock data in e2e; its urgency stays covered by the unit tests.
  - `npm test` green (unit 8 s, e2e 7.6 min); `test:smoke` 18 passed; `TEST_NOW=2027-03-17T09:00:00+03:00 npm test` green (335 + 149); lint clean; build without warnings.
  - Dev server: Overview, Assignments, Study Materials, Course Details and the planner in light and dark at 1440×900, 1188×593 and 375×812, no console errors.

### 2026-12-15: Planning phase 4: repeating sessions, touch drag, Move, deep links and search (D-048 to D-052)

- **Repeating sessions (D-048, `lib/sessionSeries.ts`):**
  - **The form:** "Repeat" (Doesn't repeat / Every week / Every 2 weeks), the "Repeat on" days (default: the session's day), "Until" (default: classes end, else semester end, else 8 weeks; at most one semester) and "Skip holidays and breaks" (on; the summary says how many were skipped and why).
  - **Overlaps** are one summary ("2 of 10 sessions overlap a class: Mon 4 Jan, Mon 11 Jan") with "Change time" and "Create anyway"; they never block.
  - **Occurrences** are ordinary sessions sharing a series id, so each can be completed, missed, moved or deleted on its own, and Plan for me counts them with no changes.
  - **Edit and delete** ask "This session / This and following / All in the series" (default "This session"). "All" keeps completed occurrences.
  - **Sessions the student changed themselves** (moved, resized, Move, or edited with "This session") are marked `detached`. Series edits leave them alone, and the dialog says "1 session you changed yourself keeps its own time". They stay in the series, so "All" deletes include them unless they are completed.
  - **Undo on every delete** (single ones too) and on series edits, through one batch API (`applyStudySessionBatch`).
  - **Icons:** a `Repeat` icon on blocks and agenda cards, and "Every Monday until 18 Dec" in the details.
- **Touch drag from `md` (D-049):**
  - A long press (400 ms) picks a block up; drag to move it or, from the bottom edge, resize it. Snapping, the overlap dialog and Undo are the same as with the mouse.
  - A tap opens the details, and a swipe still scrolls.
  - Coarse pointers show the resize grip on blocks at least 40 px tall.
- **Move (D-050):** in the details at every size: Day (today + 13) and Start time (15-minute steps), with the same overlap check and Undo. For a series, only that occurrence moves.
- **Deep links and search (D-051):**
  - `?week=YYYY-MM-DD` (normalised to Monday, kept until the week changes; an invalid one shows this week and a toast) and `?session=<id>` (its week and details; on phones, its day; an unknown id gets a toast). Built with `plannerWeekPath` and `sessionPath`.
  - **New search group "Study sessions"**, after Assignments & exams: the next 4 weeks and the past 2, one row per series with "· Repeats".
- **Inter is self-hosted (D-052):** the latin and latin-ext variable woff2 files with `OFL.txt` are in `public/fonts/`. The Google Fonts links are gone, and the e2e fixture now blocks every outside request.
- **Moved:** `ToggleChip` from `features/settings` to `components/ui` (the planner uses it too).
- **Tests:**
  - **Unit:** series expansion, the texts, overlaps, this/following/all edits and deletes, the detached rule (edit "All" after moving one; delete "following" after editing one), scope notes, series ids, Plan for me with a series, deep-link parsing, and search entries and order.
  - **E2E:** `planner-extras.spec.ts`:
    - create a series → edit "This and following" → delete "All" with Undo (@smoke);
    - touch at 768×1024 through CDP: long-press move and resize, tap, swipe;
    - phone Move;
    - search → the right week and details;
    - an unknown `?session`, and `?week`;
    - light and dark at 1188×593, 768×1024 and 375×812.
  - **Updated:** one search test (the "HÉAPS" query now also matches a study session).


### 2026-12-14: Plan for me: calmer shortfalls, sensible study hours, readable suggestions (D-043, D-045 amended; D-047)

A browser review of "Plan for me" (mock data, This week, 1188×593) found three problems with the calm design. Fixed as approved:

- **One shortfall summary with fixes that help (D-045, amended):**
  - The review panel opens with one neutral block: "5 items need more time than fits (about 14 h). Scholara can use more of your free time."
  - It offers only the fixes that would help, each with how much it covers ("Allow longer days (up to 4.5 h) · This covers about 5.5 h", then "Also use afternoons · This covers about 2 h"), and "Change study preferences" last.
  - The items are behind "Show details", one line each. Amber appears only on the lines due within 2 days.
  - The generator measures every fix by planning again (`planFixes`, `StudyPlan.fixes`, `PlanOptions`). "Also study on …" is never offered when every day is a study day. A fix applies to this plan only, and nothing is saved to Settings.
- **Longer days are opt-in (project owner's decision):**
  - The default plan stays within the daily target.
  - "Allow longer days" plans again with up to +50%, and only then does the "Longer day" badge appear.
  - Placement now uses a day's last free half hour or hour: the largest piece that fits, then the rest, instead of two halves.
- **Sensible study hours (D-047):** the study times are morning 08–12, afternoon 12–17, evening 17–21 and night 21–22 (were 06–12 and 21–24). They fit the planner's default 07:00–22:00 view, and the Settings hints follow. The "outside the visible hours" notice is neutral (`bg-canvas`, `Info`); the overlap notices stay amber.
- **Readable ghost blocks:** laid out like study blocks, course code first, then the title and time, with the dashed outline and a small `Sparkles` in the corner. "Suggested" stays in the accessible name and the tooltip. Checked at 1188, 1265 and 1440px and in the phone agenda.

**Before → after**, mock data, This week:

| | Before | After (default) | + longer days | + afternoons |
|---|---|---|---|---|
| Shortfall cards | 4 (1 amber) on This week, 6 (1 amber) until exams | **1 summary block**, 5 detail lines (2 amber) | 4 lines (1 amber) | 3 lines (0 amber) |
| Hours short | about 8.5 h | about 14 h | about 8.5 h | about 6.5 h |
| Suggestions | 13, 12 of them "Longer day" | 4, none "Longer day" | 11 (10 "Longer day") | 13 |
| Outside the visible hours | 5 (30 until exams), amber notice | **0** | 0 | 0 |
| Advice | "Add a study day or raise your daily target" on every card (all days were study days) | the fixes that help, with amounts | | |

- The default plan shows more hours short than before, because it no longer stretches days on its own. One click on "Allow longer days" brings back the old amount.
- The second detail line, "CS301 Lab 6: about 1.5 h short", is new: before, the automatic stretch covered it.

**Also:**
- The generator is about 4× faster: running day totals, each day's classes cached per run, and no piece bigger than the room left.
- With its fixes, a plan takes about 250 ms in the browser.

**Files:**
- **New:** `features/planner/ShortfallSummary.tsx`.
- **Changed:**
  - `lib/studyPlan.ts`, `lib/studyTimes.ts`, `types/studyPlan.ts`;
  - in `features/planner/`: `usePlanReview.ts`, `PlanReviewPanel.tsx`, `PlanForMeModal.tsx`, `SuggestionBlock.tsx`, `WeekCalendar.tsx` (the notice tone), `suggestionText.ts`;
  - `pages/StudyPlannerPage.tsx`.
- **Tests:** `tests/unit/lib/studyPlan.test.ts`, `tests/unit/lib/studyPlanMock.test.ts`, `tests/e2e/plan-for-me.spec.ts`.
- **Docs:** DECISIONS (D-043 and D-045 amended, D-047 new), ARCHITECTURE, DESIGN_SYSTEM.

- **Tests:**
  - `npm run lint` clean.
  - `npm run build` passes with no size warning (largest chunk 369 kB; StudyPlannerPage 80 kB).
  - **Unit 299** (+9): the new study times inside the default view; opt-in longer days; the fixes measured by planning again (best per kind, at most two, ties in the order of the day); no "Also study on …" when every day is a study day; the best extra study day; the one-line items and the summary sentence; nothing outside 08:00–22:00; the mock chain for This week (default → longer days → afternoons) pinned; the mock invariants now check the daily target without the stretch.
  - **E2E 134** (+5, in `plan-for-me.spec.ts`): one summary block with Show details (amber only on the two urgent lines); "Allow longer days" then "Also use afternoons" plan again and reduce the time short (14 → 8.5 → 6.5 h), not saved to Settings; the outside-the-visible-hours notice is neutral and doesn't appear with the mock data; ghost blocks show the course code first, never cut, at 1188, 1265 and 1440px. The existing tests now expect 4 suggestions this week.
  - `npm test` green: unit ~8 s, e2e 7.6 min. `test:smoke` 17 tests in 1.4 min.
  - With the clock at 17 Mar 2027 (`TEST_NOW`): unit 299/299, and the plan-for-me and planner e2e specs 38/38.
  - Checked in the dev server at 1188×593 (light), 1265×800 (dark) and 375×812: no console errors.

### 2026-12-14: Planning phase 3: "Plan for me", the study-plan generator (D-043 to D-046)
- **Generator** (`lib/studyPlan.ts`, pure, deterministic, `now` passed in; rules in D-044 and D-045):
  - **Targets:** exam windows (an exact exam, else the calendar period's earliest date) and open assignments and projects. Past, graded, submitted and completed items and quizzes are ignored.
  - **Coverage:** a midterm covers weeks 1 to the week before it, a final all weeks; the student can override it per exam.
  - **Review factors:** 1 / 0.5 / 0.25, at least 30 min. For a final, midterm prep counts as studied.
  - **Final review:** 1–2 h by weight, +30 min with High material.
  - **Defaults** by complexity, with projects counting only their open milestones' share.
  - **Readiness:** the day before an exam, 1–2 days before a due date, else 2 h before.
  - **Supply:** study days and preferred times minus classes and sessions, with a 15 min gap. The daily target counts existing sessions; the generator splits into shorter sessions before going past it, then allows up to +50% ("Longer day").
  - **Placement:** spread evenly (⌊(i + ½)·m / n⌋, nearest free day), earliest deadline first, final review last on the latest day, alternating courses.
  - **Shortfalls:** "…: about 2 h short. Add a study day or raise your daily target." Amber only when the deadline is within 2 days.
  - **Already planned time** is subtracted, so running again never duplicates work.
- **Data:** `StudySession.reason?`; `Exam.coverage?` (`examService.setExamCoverage`); `Student.setup?` (`studentService.updateSemesterSetup`); `types/studyPlan.ts`. `createStudySession` accepts `isAutoGenerated` + `reason`. `minutesOfDay`/`atMinutes` moved to `lib/dates.ts` (re-exported by `plannerTime`).
- **UI:**
  - **Planner:** "Plan for me" (secondary, Sparkles) → a dialog with the horizon and a live summary → ghost blocks on the week grid (dashed, "Suggested", accent edge, accessible names with day and time) and the review panel above To Schedule (shortfalls first, groups per target with reasons, Accept / Skip, Accept all, Discard; Undo on every accept). Phones list the day's suggestions in the agenda.
  - Accepted sessions keep "Suggested by Scholara: <reason>" in their details. Running again keeps accepted sessions and replaces the rest.
  - Leaving mid-review asks "Leave without accepting the suggestions?".
  - **Assignments:** the exam details' "Covers" row ("Weeks 1–11 (default) · Edit": From/To week, All weeks, Reset to default).
  - **Overview:** "Set up your semester" is now a 4-step checklist ("N of 4 done", Hide). Steps: calendar, materials estimated, preferences checked ("Looks good" or saved in Settings), plan accepted ("Plan for me" opens `/planner?plan=1`).
- **Sample plan for the mock data** (Wed 9 Dec 09:00, no calendar; pinned by `studyPlanMock.test.ts`):
  - **This week:** "1 exam, 5 assignments, about 17 h": 13 suggested sessions (Wed–Sun), 4 shortfalls. Wireshark Lab 30 min short (amber: due tomorrow); MATH250 Homework 7 4.5 h, CS340 UML 2 h and CS315 Normalization 1.5 h short (neutral).
  - **Next 2 weeks:** "3 exams, 7 assignments, 2 projects, about 53 h", plus 2 more shortfalls (CS315 midterm 2.5 h, CS301 Problem Set 5 4 h).
  - **Until exams:** "5 exams, 7 assignments, 3 projects, about 88.5 h". CS301 and CS315 finals have no date until the semester calendar is imported. With the sample calendar their vague "Final exams" period is planned for its start ("Final exams start ~1 Jan (dates TBA); covers all weeks").
  - The shortfalls come from the mock week already holding 2–3 h of sessions most days.
- **Tests:**
  - `npm run lint` clean.
  - `npm run build` passes with no size warning (largest chunk 369 kB; StudyPlannerPage 77 kB).
  - **Unit 290** (+34, in `studyPlan.test.ts` and `studyPlanMock.test.ts`): coverage defaults and overrides, review factors, the final review, task defaults and project milestones, readiness, free slots (classes, sessions, the 15 min gap, holidays), the daily target and the "Longer day" stretch, spreading, no same material twice a day, course alternation, deterministic ids, shortfalls and urgency, the final counting time studied before the midterm; the pinned mock summaries per horizon and the plan invariants.
  - **E2E 129** (+18, in `plan-for-me.spec.ts`): the dialog and summary (@smoke), shortfalls, Accept / Skip / Undo and the reason in Session details, Accept all / Undo, re-running keeps accepted sessions, Discard, the leave warning; editing an exam's Covers weeks; calendar finals; phone agenda Accept; light/dark at 3 sizes with no sideways scroll; the Overview checklist (import, Settings save, Hide).
  - `npm test` green: unit ~7 s, e2e 8.7 min. `test:smoke` 17 tests in 2.7 min.
  - With the clock at 17 Mar 2027 (`TEST_NOW`): unit 290/290, and `plan-for-me.spec.ts` 18/18.

### 2026-12-14: Planning phase 2: study estimates for course materials (D-041, D-042)
- **Data:** `CourseMaterial.analysis` (`MaterialAnalysis`: chapters, sections, pages or slides, topics, difficulty 1–10, complexity, estimated minutes, 2–4 reasons, confidence, date, demo) and `estimateOverride` (the student's complexity, time and chapters). `lib/materialEstimate.ts` gives the effective values everywhere (`effectiveEstimate`, `plannedMinutes`, `courseWorkload`, `sessionSplit`, `formatEstimate`). To Schedule follows the estimate unless the student set their own planner time (`MaterialStudyPlan.estimatedMinutes` is now optional).
- **AI boundary:** `aiService.analyzeMaterial(material, file, { signal, courseCode })`, with the backend contract (`POST /ai/material-analyze`; the LLM rates only difficulty, topics, reasons and confidence; minutes come from the same table on the server). Demo: real PDF page counts (also in compressed object streams), exact .pptx slide counts, Word's saved .docx pages (ignored when stale), note words, file-size fallback; difficulty from type, course level and title topics.
- **Difficulty tuned before the UI** (project owner's request): slides 3, +0.5 per level, one hard topic +3, a descriptive topic −1. The 12 mock materials split **3 Low, 6 Medium, 3 High** (High = Dynamic Programming, Normalization/BCNF, Eigenvalues), pinned by a unit test and recorded in D-042.
- **UI:**
  - **Study Materials rows:** the meter, "~2.5 h", chapters when more than one, "Edited", and "Estimating study time…" right after an upload or edit.
  - **Details:** a "Study estimate" section with reasons and confidence, "Estimated by AI (demo)" or "Edited by you", inline "Edit estimate" (complexity, hours 0.25–40, chapters), "Reset to estimate" and "Re-estimate" (keeps the edit).
  - **Course Details:** "About 5 h of material · 1 high-complexity" in the header, and each row's estimate.
  - **Add to Study Planner:** "Same as the study estimate (~1.5 h)" by default, plus the split ("About 3 h: plan 2 sessions of 1.5 h"). Times up to 40 h.
  - **Planner:** a material's To Schedule item shows "~3 h", and a new session starts at one part of the split (capped by the longest session, materials only). The session form shows the split as a hint.
  - **Search:** "~2.5 h" in material results.
  - **Screen readers:** every time is read as "about 2 and a half hours".
- **Row heights (measured against the previous build):**
  - **Study Materials list:** unchanged at 1440, 1280 and 1188 (all 12 rows). "Added …" now hides when the list is narrower than 48rem (a container query, a refinement of the approved "hide below `sm`" so 1024px is covered too). Still 2 of 12 rows grow 24px at 1024/768, and 3 of 12 grow 20px at 375 (Next up).
  - **Course Details card:** unchanged at 1440. The estimate sits on the second line; at 1188 and 375 the narrow card wraps it (+16px on 3 rows).
- Checked in light and dark at 1440×900, 1188×593 and 375×812 (screenshots: list, details, inline edit, Course Details, planner, Add to Study Planner).
- **Found and fixed while testing:** re-estimating a Moodle material (no file in the demo) at first fell back to the file size and changed its time. It now keeps the length and structure found before.
- **Tests:**
  - `npm run lint` clean.
  - `npm run build` passes with no size warning (largest chunk 365 kB).
  - **Unit 256** (+51): estimate formula, tables, levels, keywords, bands, the pinned mock distribution, override precedence, the planner default rule, split and time texts, workload; document lengths on 9 fixture files; the demo `analyzeMaterial` (PDF/.pptx/.docx, fallback, kept Moodle length, notes, links, abort); the estimate form; planner items.
  - **E2E 111** (+8, in `materials-estimate.spec.ts`): upload a 12-page PDF → "Estimating…" → "~2 h", High, real page count (@smoke); edit (validation, focus), Edited in the list, Re-estimate keeps the edit, Reset; Course Details workload; Add to Study Planner default, split, To Schedule and the session length; light/dark at 1188×593 and 375×812 with no sideways scroll.
  - `npm test` green: unit ~6 s, e2e 5.4 min. `test:smoke` 16 tests in 49 s.
  - With the clock at 17 Mar 2027 (`TEST_NOW`): unit 256/256, and the materials, estimate and planner e2e specs 26/26.

### 2026-12-14: Two fixes before phase 2
- **Pasted "Week N" kept its number:** the text parser now numbers teaching weeks from the text's own exact "Classes start" date (else "Semester starts"), the same rule as the review (D-037); without one it still uses the student's current week. The import review no longer shows a pasted "Week 3" as Week 4. The e2e test that documented the bug is now a regular regression test (its `test.fail` marker removed), plus 3 unit tests.
- **CI:** the workflow uses `actions/checkout@v7`, `actions/setup-node@v7` and `actions/upload-artifact@v7` (Node 24 runtime), which removes the "Node.js 20 is deprecated" warning.

### 2026-12-13: Tests in the repository (D-040)
- **Setup:** Vitest 5.1 (`tests/unit/`, pure logic) and @playwright/test 1.66 (`tests/e2e/`, Chromium only, against the production build that Playwright serves itself with `vite preview` on 127.0.0.1:4317). Scripts `test`, `test:unit`, `test:e2e`, `test:e2e:ui`, `test:smoke` (15 tests tagged `@smoke`). How to run and add tests, and the frozen-date rule: `tests/README.md`. No other dependencies.
- **Rules:** frozen clock (Wed 9 Dec 2026 09:00 Asia/Amman; unit tests pass `now`; expected dates are computed, and `TEST_NOW` runs everything at another date), no fixed sleeps, no network (Google Fonts stubbed), no console errors or warnings, role and label locators, 1440×900, 1188×593, 1024×768 and 375×812 in light and dark.
- **Bundle unchanged:** Tailwind v4 scans every project file, so `src/index.css` now excludes `tests/` and the two test configs (`@source not`); the only app change. `dist/` is byte-identical to the build before this task (42 files, SHA-256 compared).
- **CI:** `.github/workflows/test.yml` runs `npm ci`, lint, the unit tests and `test:smoke` on every push to `main` (Playwright's Chromium installed in the workflow). Locally the tests use the installed Google Chrome, because Playwright's Chromium no longer supports macOS 13.
- **Unit tests: 202** (about 5 s). lib: calendar parsing 60, academic calendar 30, auth redirects 19, course pace 12, academics 7, search 9, timetable 9; features: forms (sign-in, sign-up, password reset, Settings, study sessions, URLs and emails) 26, Overview selectors 11, search entries 11, planner time 7; harness 1.
- **E2E tests: 103** (about 5.3 min with 2 workers; smoke about 2 min). Rebuilt lost suites first: auth 9, deep links 18, Settings 9, planner 15 (incl. drag → Undo for schedule, move, resize and "Keep both"). Then Overview 8, Semester calendar 10, Assignments 4, Study Materials 3, bell 3, search 4, AI Assistant 4, theme 3, the light/dark × 4 sizes no-overflow sweep over every page 12, harness 1.
- **Results:** `npm test` green twice in a row, and again with the clock at Wed 17 Mar 2027 (`TEST_NOW`). The March run found two date-bound checks (fixed) and one **real app bug**, left unfixed and reported, covered by a `test.fail` test (fixed on 2026-12-14, see above).
- Replaces the ad-hoc suites that lived outside the repository. Tests need the machine awake: a sleeping laptop stalls the preview server (use `caffeinate -dis npm test` on macOS for long runs).

### 2026-12-13: Semester calendar, step 3: Overview, search and Settings (phase 1 complete, D-037)
- **Step 2 follow-ups (project owner):** rows that need a check stay open in the review (recorded in the step 2 entry below); the "Show classes" toggle now looks pressed when on (`ShowClassesToggle`: `bg-primary-50 border-primary-200 text-primary-700`, like the selected `SegmentedControl` option; neutral when off), checked in light and dark.
- **Overview:** a "Set up your semester" card (only while there is no calendar) with "Upload semester calendar" (the import's Cancel returns to the Overview); semester dates on the This week timeline on the day they **start** (category icon + "Holiday"/"Midterms", icon only on phones; "Dates: …" in the day's sentence); Next exam falls back to the next exam period when no exact exam is ahead ("Starts in ~3 weeks · Exam period · Final exams · January (dates TBA)", calm note, "View in Semester calendar").
- **Search:** "Important dates" group after Assignments & exams (title, type, date text, note, course; nearest first; meta "Holiday · Thu 10 Dec"; opens `/calendar?event=`), and the new Settings section under Pages & settings.
- **Settings:** "Semester calendar" section between Study preferences and Notifications (`#settings-calendar`): semester, number of dates and source, Open / Replace (Cancel returns to the section) / Remove (confirm; the calendar disappears from the planner, Overview and search); without a calendar, Upload.
- Tests: `npm run lint` and `npm run build` pass. New pure suite **31/31** (short labels, `nextExamPeriod`, timeline dates on the start day only, search entries/order/meta/links, the Next exam fallback rendered on the server since the mock always has an exact exam ahead). New browser suite **88/88** (setup card → import → Cancel back, save → card gone and Thursday marker + sentence, bars still aligned; search group, meta, opening the date, page + Settings results; Settings empty → Upload, details, Replace → Cancel back with the heading focused, Remove cancel/confirm and its effect on the Overview and calendar page; 1440×900, 1188×593, 1024×768 and 375×812 in light and dark, no sideways scroll or console errors). A probe confirmed unsaved Settings changes still warn before the new links leave the page.
  - Existing suites: calendar pure 112/112, calendar 154/154, planner 91/91 (incl. the toggle's pressed look), agenda 26/26, Overview 92/92, search 138/138, light/dark sweep 215/215, calm 43/43, bell 147/147, grace ALL PASS, manage 98/98, assistant 137/137, conversations 22/22.
  - Test maintenance: four checks of the calendar suites assumed today was 12 December (countdowns, today's date, amber now correctly shown for registration starting tomorrow, the sample's semester end) and now follow the real date; the search suite's unit setup passes the new `events` field. (These ad-hoc suites lived outside the repository; they have since been replaced by the versioned tests in `tests/`, D-040.)

### 2026-12-12: Semester calendar, step 2: Study Planner dates, holidays and classes (D-039), plus two step 1 fixes
- **Category fix:** "Fall Semester 2026 begins: 21 September 2026" was "Other"; it is now Semester starts. Start/end wording for the semester and classes: begins, begin, opens, commences, "first day of"; ends, closes, "last day of", with up to 3 words in between ("Fall Semester 2026 begins"). The more specific rules still win ("Last day to withdraw" → Withdrawal deadline, "Last day of classes" → Classes end). Added to the pure suite.
- **Compact review:** one collapsed row per date (Keep, category icon, name, "Mon 28 Sep 2026 · Classes start" / "November (dates TBA)" and the type) with an "Edit" button (`aria-expanded`) that opens the fields inline (3 columns from `sm`). Rows that need a check and rows added in the review start open; "Expand all / Collapse all"; Save opens rows with errors and focuses the first. Month groups, Add a date, Save, Cancel and the leave warning are kept. Page height for the 9-line pasted sample:

  | Window | Before (all cards) | After, 3 rows open | All collapsed | All open |
  |---|---|---|---|---|
  | 1188×593 | 4,137px (6.98 screens) | 1,736px (2.93) | 1,037px (1.75) | 2,942px (4.96) |
  | 1440×900 | 4,137px (4.60) | 1,736px (1.93) | 1,037px (1.15) | 2,942px (3.27) |

  The ~2-screen target at 1188×593 with 3 rows open is not met: an open row with its full labelled fields is ~285px. **Decided by the project owner (2026-12-13):** rows that need a check stay open by default, so their notes are visible; 2.93 screens is accepted because the notes matter more than the height target.
- **Planner (D-039):** the week's dates as bands above the grid (`AllDayStrip`) opening a read-only dialog with "Open in Semester calendar"; holiday/break columns hatched; faint class blocks from `Course.meetings` (not on holidays/breaks or outside classes start–end; every week without a calendar), decorative, with a screen-reader list per day; a remembered "Show classes" toggle (`hooks/useStoredFlag.ts`, also used by `useAssistantPanel` with no change); class overlaps warn in the form ("Save anyway"), on drag ("Schedule anyway" / "Keep both"), in the details dialog, and as a ring + notice ("1 session this week overlaps a class."), also while classes are hidden. The phone agenda lists the day's dates and classes above its sessions. New `lib/timetable.ts`, `AllDayStrip`, `ClassBlock`, `AcademicEventModal`, `OverlapWarning`.
- Tests: `npm run lint` and `npm run build` pass. Pure calendar suite 112/112; calendar suite 154/154 (collapsed rows, Edit/Expand all, vague rows open, Save re-opens invalid rows, Edit buttons fit at 375). New planner suite **89/89**: class blocks and their screen-reader list, toggle + persistence (stored only when off; the assistant key untouched), the class-overlap notice matching the ringed blocks, form warning and "Save anyway" (also with classes hidden), drag dialog and "Schedule anyway", the details warning, dates strip, Thursday holiday hatched without classes, keyboard (Enter opens the band, Escape returns focus), "Open in Semester calendar" opening the date, the phone agenda (dates ≥ 44px, classes above sessions, dialog fits), 1440×900, 1188×593, 1024×768 and 375×812 in light and dark with no sideways scroll or console errors.
  - Existing suites: agenda 26/26, planner Undo passed, manage 98/98, light/dark sweep 215/215, Overview 92/92, search 138/138, deep links 39/39, Settings 112/112, conversations 22/22, calm 43/43, bell 147/147, grace ALL PASS, assistant 137/137 on one of three runs. In the other two, "skeleton has the same width as the page when hidden" never caught the brief loading skeleton (`skel: null`, a polling race). A MutationObserver probe confirmed it on 3 of 3 loads: hidden panel → skeleton chat 1,120px = page 1,120px, no side panel.

### 2026-12-12: Semester calendar, step 1: calendar page and import (D-037, D-038)
- **Data model** (`types/academicCalendar.ts`): `AcademicCalendar` and `AcademicEvent` with date-only start/end (end inclusive), 13 categories, `precision` day / range / week / month (week and month = dates TBA), source (uploaded or added by the student), confidence and original text. Rules in `lib/academicCalendar.ts`: earliest-date rule (`earliestDate`), an exact exam overrides the vague period (`examWindow`), teaching weeks, date texts, countdowns, month grid bands.
- **Services:** `academicCalendarService.ts` (get → null at start, save/replace, add, update, delete, clear) and `aiService.ts` (`extractAcademicCalendar`: real parsing of `.ics` and pasted text in `lib/calendarParsing.ts`; PDF, Word and photos return the sample calendar after ~1.2 s, marked as a demo; cancel with an `AbortSignal`; backend contract in the comment). Upload rules in `lib/calendarFiles.ts` (reuse the material and avatar signature checks, 25 MB).
- **Sample calendar** (`data/mock/academicCalendar.ts`), relative to today (week 11): semester start 21 Sep, classes start 28 Sep, add/drop 9 Oct, holiday Thu 10 Dec, registration week 12 (week precision), **midterms December** (month precision, in progress; CS315/CS301 exact midterms override it), withdrawal 24 Dec, last day of classes 25 Dec, winter break 28 Dec – 3 Jan, **final exams January (dates TBA)** (month precision, confidence medium, "Only the month is given"; week precision if the finals span two months; MATH250, CS360, CS340 have exact finals, CS301 and CS315 fall under the period), semester end 15 Jan. Coming up reads "Final exams · January (dates TBA)" with "starts in ~3 weeks".
- **`/calendar` "Semester calendar"** (Workspace, after Study Planner, `CalendarRange`): month grid with bands (exact periods soft navy, vague periods dashed + "(dates TBA)", holidays/breaks hatched with the new `bg-hatch` utility, single dates as neutral chips with an icon, max 3 lanes then "+N more"), Coming up and All dates beside it from `xl` (under it below), details / edit / delete / add dialogs, `?event=` deep link (unknown ID → warning toast). Phones: a dot grid whose days list their dates. Amber only for today/tomorrow; no red.
- **`/calendar/import`:** choose or drop a file, or paste text → "Reading your calendar…" with Cancel → review: summary ("We found 11 dates. 3 need a quick check."), demo banner, rows grouped by month with Keep, name, type, how exact, date fields per precision (week select "Week 8 · 16–22 Nov", one "Month" select with the year), optional course, calm notes for vague dates and the original line; add/remove dates; a note when saving replaces the current calendar. Leaving with a choice or unsaved dates asks first; Cancel returns where the student came from; Save opens the calendar with a toast.
- Countdown for vague dates: "starts in ~3 weeks" from two weeks away; closer than that it counts days ("starts in 2 days"), because "~2 days" read oddly.
- Tests: `npm run lint` and `npm run build` pass (no bundle warning; `SemesterCalendarPage` 19 kB and `CalendarImportPage` 16 kB chunks).
  - New pure suite **92/92**: categories, every text date format, year inference, ranges across months, Week N, month only, junk lines, `.ics` (folded lines, all-day DTEND exclusive, timed events, RRULE warning, unreadable dates), file checks and signatures, date texts and countdowns, bands, form round trips, the sample calendar (incl. finals across two months → week precision) and `examWindow`.
  - New calendar suite **137/137**: sidebar order and active state; empty state; errors (wrong type, renamed PDF, empty paste, text without dates); `.ics`, paste and PDF-demo flows; review edits (untick, add, remove, required name with focus, edited title); save, replace note, Cancel at every step, Cancel while reading (no late result), leave warnings (Stay / Leave); calendar bands, continuation segments hidden from keyboard and screen readers, details, edit to month precision, delete, add; `?event=` and an unknown ID; keyboard (Tab to a band, Enter, Escape); 1440×900, 1188×593, 1024×768 and 375×812 in light and dark (no sideways scroll, panel beside/below, phone day buttons ≥ 44px, tapping a day lists its dates), no console errors.
  - Existing suites: Overview 92/92, calm 43/43, grace ALL PASS, bell 147/147, light/dark sweep 215/215, manage 98/98, search 138/138 (expected Jump-to list updated to 8 pages), Settings 112/112, deep links 39/39, planner Undo passed, agenda 26/26, conversations 22/22, assistant 137/137, auth 76/76, cold loads on the production preview 551/552 (the one failure is a Google Fonts `ERR_NAME_NOT_RESOLVED` on /settings at 375 dark, during the same DNS outage). (A first run hit a DNS outage for the Google Fonts request; agenda, conversations, assistant and Undo were rerun once it resolved.)

### 2026-12-12: Week bars as outline + fill, bigger AI Assistant chat (D-036)
- **Overview "This week":**
  - Each bar is a solid `primary-500` outline as tall as the day's scheduled hours (completed + planned + missed), filled with `primary-600` from the bottom up to the hours done. Past days keep the empty part, with the amber dot as the only missed signal.
  - One scale for all bars: the busiest day's total, missed included. `selectWeekTimeline` gained `totalHours` per day.
  - Legend "Outline = planned · Filled = done". New sentences, e.g. "Tuesday 8 December: 1.5 of 2.5 hours done, 1 hour missed."
  - Mock week (Saturday 12 December): Mon–Fri outlines 2.5 / 2.5 / 2.5 / 1.5 / 2.5 h (40/40/40/24/40px), filled except Tuesday (1.5 of 2.5 h, 23 of 38px inside the border, amber dot). Today 3 h (48px) and Sunday 2.5 h are empty outlines. The header reads "10.5 of 17 h studied", matching the planner. Checked in light and dark at 1440, 1188 and 375.
- **AI Assistant:**
  - No upper height limit. From `xl`, a 20rem side panel with a remembered Hide/Show panel toggle.
  - One-line demo notice with "Details". Study tools in one row: on phones it scrolls sideways, with edge fades, and a focused tool scrolls into view. Disabled tools give their reason through `title` and the accessible description.
  - Keyboard hint beside the tools, visually hidden on phones and short windows. Compact welcome screen. Messages at most 80% wide. Textarea up to 6 lines.
  - On phones and short windows the page header is visually hidden and "New conversation" sits in the chat header.
  - Message area (the scrolling list, px; open conversation / new conversation):

  | Size | Before | After |
  |---|---|---|
  | 1440×900 | 427 / 405 | **525 / 525** |
  | 1265×593 | 160 / 138 | **290 / 290** |
  | 1188×593 | 160 / 138 | **290 / 290** |
  | 1024×768 | 281 / 273 | **393 / 393** |
  | 375×812 | 187 / 183 | **403 / 421** |
  | 375×667 | 42 / 48 | **258 / 276** |

  The composer ends 16–20px above the window bottom at every size. On phones, an open conversation's message box is 18px taller because its placeholder ("Ask about “Week 10: …”") wraps to two lines; that was the same before.
- Tests: `npm run lint` and `npm run build` pass.
  - New assistant suite **137/137**: the sizes above in light and dark; composer on screen; the h1 kept; one visible New conversation; hint visible or visually hidden as intended; panel toggle by keyboard (Enter/Space), remembered after reload, back under the chat below `xl`, and the skeleton keeps the same width; Details by keyboard; the disabled tools' accessible description; textarea 6 lines then scrolls; Shift+Enter adds a line and Enter sends; messages ≤ 80%; phone fades and focus scrolling in light and dark; New conversation in the chat header.
  - Overview 92/92 (new bar and sentence checks, partial fill after ticking a session), conversations 22/22, calm 43/43, grace ALL PASS, bell 147/147, light/dark sweep 215/215, manage 98/98, search 138/138, Settings 112/112, deep links 39/39, planner Undo passed, agenda 26/26, auth 76/76.

### 2026-12-11: Cleanup: feature boundaries, code splitting, conversation links (D-035)
- **Feature boundaries:** new rule in ARCHITECTURE (features import only from `lib/`, `components/`, `hooks/`, `services/`, `types/`, `data/`, `routes/`). Shared helpers moved to `lib/` (`labels`, `courses`, `courseWeek`, `sessions`, `assessments`, `materials`, `validation`, `toDateInputValue` in `dates`). `CourseLabel` and `PaceStatusTag` moved to `components/course/`, the notification row and styles to `components/notifications/`, and `settingsSections` to `routes/`. Search imports only from `lib/`, and `DURATION_OPTIONS` (with the session length limits) moved to `lib/sessions.ts`, so no feature imports another. Three places where the shell or router composes a feature are listed with their reasons.
- **Code splitting:** every page except the Overview and the 404 page loads on demand (React Router `lazy`). On a cold load the shell renders at once with a blank content area, then the page's skeleton. Chunks preload on sidebar hover/focus and on the active search result. Production build, no size warning:

  | Chunk | Before (raw / gzip) | After (raw / gzip) |
  |---|---|---|
  | Main (`index`, incl. Overview, shell, search) | 665.3 / 195.3 kB (everything) | **334.5 / 104.4 kB** |
  | Shared (React Router + UI, preloaded at start) | — | 110.5 / 37.1 kB |
  | Shared `Badge` (preloaded) | — | 8.2 / 3.2 kB |
  | Study Planner | — | 58.1 / 17.0 kB |
  | Study Materials | — | 33.9 / 10.4 kB |
  | Settings | — | 31.7 / 10.6 kB |
  | AI Assistant | — | 29.7 / 9.5 kB |
  | Assignments | — | 28.5 / 9.2 kB |
  | Course Details | — | 16.3 / 5.2 kB |
  | My Courses | — | 7.4 / 2.9 kB |
  | Sign up / Sign in / Forgot password | — | 3.4 / 1.5 · 2.6 / 1.3 · 2.1 / 1.1 kB |
  | CSS | 56.1 / 10.4 kB | 55.7 / 10.4 kB |

  JavaScript at start: 665 → 453 kB raw (195 → 145 kB gzip). The other chunks are small shared pieces (`Select`, form helpers, icons, …), all under 4 kB.
- **Conversation links:** `/assistant?conversation=<id>` opens a conversation. History and "New conversation" update the URL with `replace`. An unknown ID shows the welcome screen and "This conversation is no longer available.". Search has a **Conversations** group (titles and message text; "CS301 · 2 messages · Yesterday").
- **Tidy-ups:** deleted `PlaceholderPage`, the unused `MaterialKind` type and the empty `features/notifications/` folder. Made module-private (exported but unused elsewhere): `PROFILE_MAX_LENGTH`, `parseAcademicYear`, `MOODLE_USERNAME_MAX_LENGTH` (settingsForm); `TOPIC_MAX_LENGTH`, `MAX_TOPICS`, `parseDueDate`, `parseTopics` (assignmentForm); `isDueSoon` (assignmentSelectors); `missingPasswordRules` (authForm); `spansOverlap` (plannerTime); `parseDateInput`, `parseTimeInput` (sessionForm); `RESULTS_PER_GROUP` (searchEntries); `matchesSearch` (courseFilters); `TOAST_TIMEOUT_MS` (useToast); `SESSION_STORAGE_KEY` (useAuth); `setThemePreference` (useTheme); `isTypeEnabled` (useNotifications). ARCHITECTURE now matches the code (folder tree, routing, moved files). Colour-budget follow-ups untouched (no visual changes).
- Tests: `npm run lint` and `npm run build` pass. **Cold loads 528/528 + 24/24** (production build, cache off, Fast 3G): every route and deep-link param (`?item=`, `?tab=`, `?q=`, `?material=`, `?course=`, `?conversation=`, Settings anchors), the 404 and the sign-in pages, in light and dark, at 1440 and 375. The signed-out pages at 375 in dark were run separately afterwards (24/24). The shell never moves, no console errors, no sideways scroll. The largest layout shift was 0.035 (sign in at 375), well under the 0.1 "good" threshold. It varies between runs: the same page measured 0.0003 in one light run and 0.035 in the next. **Conversations 22/22** (open by URL, switching and New update the URL with replace, unknown ID shows the toast, search by title and by message text, group order). Overview 88/88, calm 43/43, grace ALL PASS, bell 147/147, light/dark sweep 215/215, manage 98/98, search 138/138, Settings 112/112, deep links 39/39, planner Undo passed, agenda 26/26, auth 76/76. Several suites checked the page right after a click, before React had committed it (headless Chrome renders only when a frame is forced). Their waits were fixed; the bell suite still missed a row once in five runs.

### 2026-12-11: Layout fixes for short windows and phones (D-034)
- **Sidebar:** `short:` height variant (≤ 640px tall) compacts the nav and turns the semester card into one line ("Fall 2026 · Week 11", week from the student record). Every item incl. Settings visible at 1265×593 and 1188×593 (Settings ends at 468px, card from 544px); fits down to ~530px tall, below that the nav scrolls with a bottom fade only while there is more (checked at 520, 460 and the 375×500 drawer). Logo and its header untouched.
- **AI Assistant:** chat card height `h-chat` (dvh clamp, measured offsets), `PageHeader compact`. Composer bottom vs. window: 852/900 (1440×900), 553/593 (1265×593 and 1188×593), 776/812 (375×812), 641/667 (375×667). With the on-screen keyboard (375×667 → 380px tall) the composer scrolls back into view (textarea 306–346px).
- **Planner docking:** custom `dock` breakpoint (1184px), fixed panel 272px (320px from `xl`). Day columns: 74.0px at 1184, 74.6 at 1188, 85.6 at 1265, 79.7 at 1280, 102.6 at 1440; panel under the calendar at 1183 and below. Course codes in blocks are never cut (checked at 1184–1440, 1024, 768; block padding 6 → 4px).
- **Phone day agenda** (`DayAgenda`, below `md`): day chips, today marked, dots for days with sessions, cards in time order, tap → details, empty day → `EmptyState` + Add session prefilled with that day. New agenda suite 26/26 (375 and 360).
- **375px overflow fixed** (removed from Next up): the week grid's sr-only "(today)" escaped the sideways scroller (2px on Wednesdays, 81px on Fridays). The scroller is now `relative`; no overflow at 375/360 on four dates, light and dark.
- **Overview:** Next exam "Then" right under the details (16px), cards still equal height (392/392 at 1440 and 1188, 432/432 at 1024). The missed dot sits 2px right of the date at 1440, 1188, 1024 and 375.
- Tests: `npm run lint` and `npm run build` pass. Overview 88/88, calm 43/43, grace ALL PASS, bell 147/147, manage 98/98, search 138/138, Settings 112/112, deep links 39/39, planner Undo passed, agenda 26/26, auth 76/76. Light/dark sweep 215/215. Its planner drag/Undo checks were intermittent in headless Chrome: in some runs the "dark" drag missed its target because the page scrolled after the target was measured. The same drag behaves identically on the previous commit, and the sweep's waits now force frames and measure after scrolling. The previous commit fails the same sweep only on the 81px planner overflow fixed here.

### 2026-12-10: Overview redesign (D-033)
- **New order:** greeting → **focus card** (only while something is overdue) → **This week** timeline → Today's plan + Next exam → **Course pace** → **Latest reminders** (only while something is unread).
- **Focus card:** the oldest overdue item in amber ("CS315 · Due yesterday · About 3 h of work"), secondary "Open" (details via `itemPath`) and "Mark as submitted" (success toast with Undo; also marks its overdue alert read, Undo restores both), "+N more overdue" → Assignments on the Overdue tab (new `?tab=` param).
- **This week:** 7 day columns (studied solid, planned dashed, deadline markers with course accents, exams as a cap, missed-session dot, today highlighted), each a link to the planner with a full sentence for screen readers.
- **Today's plan:** progress ring + "0 of 2 done". **Next exam:** compact. **Course pace:** top 3 at risk, expand in place, labels only when not On track, "All 5 courses are on pace this week." when calm. **Reminders:** 3 newest unread, no overdue alerts, "N more in notifications" opens the bell (shared top-bar popover store).
- **Wording:** the subtitle follows today's progress ("1 of 2 study sessions done, about 1 hour to go.", "You finished both study sessions today."); "Start today" reads "Start tomorrow" from 20:00 on every page (one helper).
- **Measured** (clock frozen at Wed 9 Dec 09:00):

  | Viewport | Before | After |
  |---|---|---|
  | 1440×900 | 1861 px = 2.07 screens | 1489 px = 1.65 screens |
  | 1265×593 | 1881 px = 3.17 screens | 1489 px = 2.51 screens |
  | 1024×768 | — | 1529 px = 1.99 screens |
  | 375×812 | 2556 px = 3.15 screens | 2080 px = 2.56 screens |

  | Overview colours | Red | Amber |
  |---|---|---|
  | Before (after D-032) | 2 | 3 |
  | After | **0** | 4 (focus card, "Start today" ×2, Tuesday's missed-session dot) |
- **Verified:** `npm run lint`, `npm run build`.
  - New Overview suite **88/88**, three runs in a row: focus card (content, amber only, Open → details, Mark as submitted by keyboard → card gone, subtitle "Nothing overdue…", bell 5 → 4, service status; Undo restores all; two overdue → oldest first + "+1 more overdue" → Assignments Overdue tab; no overdue → no card); timeline (all 7 day sentences, Thu CS360 / Fri CS301 / Sat MATH250 / Sun CS340, SQL Lab on Tuesday, today highlight, missed dot, bar scale, totals = planner's Planned 17 h / Completed 4 h, keyboard focus + Enter → planner); course pace (risk order, keyboard expand/collapse, all-on-track line after completing the week's sessions); reminders (3 unread, "2 more" opens the bell with focus, hidden when all read); subtitle progress wording; "Start tomorrow" at 21:00 and "Start today" at 09:00 on the Overview, My Courses and Course Details; no red, 4 amber; light/dark × 1440/1024/375 without overflow; at 1024 Next exam's title, date, location, duration and "Then" line each fit on one line; no console errors.
  - Regression: D-032 calm suite 43/43, pace agreement at four times ALL PASS, bell 147/147 (updated for the new reminders card), light/dark sweep 213/215 (the 2 failures are the existing planner 375px overflow above, identical on the previous commit), manage 98/98, search 138/138 (twice), Settings 112/112, deep links 39/39, auth 76/76, planner Undo passed.
  - **Search suite timing (checked, no app change):** its 375px "/" check failed intermittently. In headless Chrome, the details dialog can take 0.7–8 s to close after Escape (React 19 runs the close effect after a paint, the same quirk as the deep-link check), and "/" is deliberately ignored while a dialog is open. Measured on the previous commit and on this change with the same result; a bisect showed the Overview's extra code only shifts that timing. The suite now waits for the dialog to close before pressing "/".

### 2026-12-09: Calmer screens (D-032)
- **Colour budget:** red only for overdue, form errors, destructive actions, failed saves; amber only for due today/tomorrow (exams included), missed sessions and "Start today"; green only for completed/submitted/graded and success toasts; everything else neutral. One signal per fact: overdue rows (Assignments, details modal, Course Details) keep the red countdown and drop the red "Overdue" badge. One countdown rule (`countdownTone`) everywhere.
- **Complexity:** new neutral `ComplexityMeter` (three bars + "Medium complexity") replaces the green/amber/red badges (`COMPLEXITY_TONE` removed). Priority only when High, as a neutral badge with a `Flag`.
- **Pace:** On track / Needs time / Start today in one `PACE_STATUS_TONE` + `PaceStatusTag` (Overview, My Courses, Course Details); bars always navy; no status before 25% of the week unless something is due today/tomorrow or overdue; a gap under 0.5 h is on track. Course Details explains the status in a sentence and shows an overdue item first under "Next deadline". Overview deadline lines follow the countdown rule.
- **Neutral now:** Planner "Remaining" tile, "Scheduled" badges (To Schedule, Materials), deadline-reminder tiles; Assignments "Due soon"/"Overdue" tiles tinted only above 0.
- **Overview subtitle:** "Two study sessions today, about 2.5 hours. One thing needs your attention." (counts 1–10 spelled out).
- **Light contrast:** `ink-muted` `#687282` → `#646E7E`, `success` `#2F7D5B` → `#2C7757`; every light pair now ≥ 4.5:1 (table in DESIGN_SYSTEM). Removed from Next up.
- **Red / amber elements in `<main>`** (Wed 9 Dec 09:00, 1440px, nested elements counted once):

  | Page | Red before → after | Amber before → after |
  |---|---|---|
  | Overview | 7 → 2 | 8 → 3 |
  | My Courses | 2 → 1 | 2 → 3 |
  | Course Details (CS315) | 3 → 2 | 4 → 2 |
  | Assignments | 8 → 3 | 12 → 3 |
  | Planner | 4 → 1 | 7 → 1 |

  My Courses amber +1: "Due tomorrow" on a card now follows the countdown rule (it was uncoloured).
- **Verified:** `npm run lint`, `npm run build`.
  - Grace checks at Mon 10:00, Tue 18:00, Wed 09:00, Thu 12:00: 20/20 course statuses identical on Overview, My Courses and Course Details; Monday morning all On track; no console errors.
  - New calm suite **42/42**: SQL Lab red once on Assignments (the countdown, no badge), details modal opened by keyboard without the badge, "Overdue" first in CS315 Next deadline and named in the sentence, counted in the subtitle ("One thing needs your attention."), complexity as text with the bars `aria-hidden`, status in the cards' accessible names, all progress bars navy; 6 pages × light/dark × 1440/375 without horizontal scroll; no console errors.
  - Regression: **theme sweep 215/215** (was 193/215; the light contrast failures are gone), manage 98/98, bell 146/146, search 138/138, Settings 112/112, deep links 39/39, auth 76/76, planner Undo passed.

### 2026-12-09: Checked same-page deep links (no app change)
- **Question:** the bell suite once failed "project → modal" / "grade → assignment modal" (a bell row clicked while already on Assignments). Could `?item=` / `?material=` be read only when the page loads?
- **Finding: no app bug.** Both pages read the param on every render, and the committed page state was always correct. Opened by a link, the details are shown from the URL; closing removes the param with `replace`. The delay came from headless Chrome: after a native `<dialog>` closes on Escape, it may not paint again until something forces a frame, and React 19 runs a transition's effects (here Modal's `showModal()`) only after a paint. The suite's waits polled without forcing frames. A visible browser paints every frame, so real users don't see this. An experimental Modal change was reverted, since it wasn't needed.
- **Permanent checks** (new headless-Chrome suite with trusted mouse/keyboard input, two rounds, **39/39**): on Assignments and on Study Materials (incl. starting from `?course=`), a bell row and a top-bar search result open the details with no dialog open; after Escape, ✕ or an item opened from the list, the next link opens the new item; with details open, a click on the bell hits the backdrop and closes them (URL cleaned), then the bell or search opens the other item (the page behind a dialog is inert, so a link can't replace open details directly); Escape and ✕ remove `?item=` / `?material=`; Back closes the details without reopening closed links, Forward opens them again. No console errors.
- The test suites now force a frame while waiting. **Re-runs:** bell 146/146 (twice), auth 76/76, manage 98/98, search 138/138.

### 2026-12-09: Sign out respects unsaved Settings changes (D-031 follow-up)
- "Sign out" is now an in-app navigation to `/login` with a sign-out marker (`features/auth/signOutNavigation.ts`); `RedirectIfSignedIn` signs out on arrival (`SignOutOnArrival.tsx`) and drops the marker from history. So Settings with unsaved changes shows its usual "Leave without saving?" first: **Stay** keeps you signed in on Settings with your edits, **Leave** signs out (toast on `/login`). Without unsaved changes it signs out straight away, as before.
- **Verified:** `npm run lint`, `npm run build`; auth suite extended to 76 checks, **76/76**: confirm appears, still signed in while it is open, Stay has focus, Stay keeps the session and the edit and returns focus to the account button, signing out again shows the confirm again, Leave → plain `/login` + toast + session key removed, the marker isn't left in history, untouched Settings signs out without a confirm.

### 2026-12-09: Mock sign-in, sign-up and sign-out (D-031)
- **Routes:** `/login`, `/signup`, `/forgot-password` (outside the app shell, `ROUTES.LOGIN/SIGNUP/FORGOT_PASSWORD`). Every app route needs a session: signed out → `/login?redirect=<exact URL>` (`RequireAuth`); signed in on a sign-in page → the safe redirect or the Overview (`RedirectIfSignedIn`, `lib/authRedirect.ts`). The 404 page works in both states.
- **State:** `hooks/useAuth.ts` (shared store; only `localStorage['scholara-session']` is stored; follows other tabs). **Service:** `services/authService.ts` (`signIn`, `signUp`, `requestPasswordReset`, `signOut`, `getDemoSignInEmail`) with a comment block on what the backend will do.
- **Screens:** `AuthLayout` (logo card, theme control, footer), `PasswordInput` (Show/Hide), `authForm.ts` validation; sign-in with the demo notice (email read from the service) and one generic error; sign-up with the password rule, confirm and terms; forgot password with the same confirmation for any email.
- **Sign out:** last item in the profile menu (after a divider), no confirmation → `/login` with "You’ve signed out.". **After sign-up:** Overview with "Welcome to Scholara, {name}!" + "Complete your profile" → Settings → Profile. `queueToast()` carries both toasts across the navigation.
- Small supporting edits: `EMAIL_PATTERN` exported from `settings/settingsForm.ts` (reused); the Overview renders a `Toast`.
- **Verified** (`npm run lint`, `npm run build`, headless-Chrome suite 67/67):
  - Signed out, all 9 tested app URLs (incl. `/courses/course-cs301`, `/assignments?item=asg-cs315-2`, `/materials?course=…`) open `/login` with the exact `redirect` (none for `/`); signing in lands on that exact URL with the details dialog open. Unsafe redirects (`//evil.com`, `https://evil.com`, `javascript:…`, `/\evil.com`, tab/newline tricks, `/login`) → Overview.
  - Sign-in: empty fields, invalid format, wrong email, short password (same generic message), focus to the first invalid field or the alert, email kept and password cleared, Enter submits, loading state (disabled, aria-busy, "Signing in…"), Show/Hide (label, aria-pressed, type), keyboard order; email trimmed and case-insensitive.
  - Reload keeps the session; sign out → plain `/login` + toast, key removed, reload and Back stay signed out. `localStorage` holds only `scholara-session` (+ theme). `/login` and `/signup` while signed in → Overview.
  - Sign-up: every rule (empty fields, each missing password part, mismatch, terms), autocomplete values; new name in the greeting, profile menu and Settings; welcome toast + its action; the new email then signs in.
  - Forgot password: empty → error; unknown email → the same confirmation, focused.
  - The test password never appeared in any URL, console message or storage. Light + dark at 1440 and 375 px for all three pages: no horizontal overflow, theme control works. No console errors.
  - Regression (the test browser now starts with the session flag): manage 98/98, search 138/138, Settings 112/112, bell 146/146, light/dark sweep 193/215 (all 22 failures are the known light-mode contrast issues in Next up). See the next entry for why the bell suite first showed 144/146.

### 2026-12-08: Manage student-added items (D-030)
- **Source field:** `ItemSource` (`moodle | student`) on `Assignment`, `Project`, `Exam`; all mock items `moodle`, everything created in the app `student`. `Project.estimatedHours` added (0 = not set). "Added by you" badge in the Assignments list, details, Course Details → Upcoming assessments and the search meta line.
- **Add form → `AssignmentFormModal`** (renamed from `AddAssignmentModal`): exams can be added (In-class quiz, Midterm, Final: date, start time, duration, location, topics one per line, weight); assignments/projects get optional estimated hours and weight. The assignment quiz is labelled "Online quiz" in the type list.
- **Edit / delete** student items (not graded) from the details modal; Moodle items show "From Moodle. Only the status can be changed here." New services `createExam`, `updateAssignment/Project/Exam`, `deleteAssignment/Project/Exam` (refuse Moodle and graded items), `updateStudyTask`; `unlinkSessionsFrom(ref)` used by every delete (incl. materials, replacing its inline loop). Deleting keeps linked sessions, unlinked; the confirm says how many.
- **Planner:** custom tasks get Edit (pencil) and can be deleted when scheduled (sessions stay, unlinked); project estimates feed To Schedule and the session length.
- **Details modal** now also shows estimated time and weight when set, and the source; exam durations read "45 min" / "2 h" (`formatDuration`).
- Shared helpers: `linkedSessionsText`, `ADDED_BY_YOU_LABEL` (`lib/academics.ts`), `findStudentItem` (`services/mockApi.ts`).

**Verified**
- `npm run lint` ✅, `npm run build` ✅.
- New suite (headless Chrome), 98/98:
  - Services: all mock items are `moodle`; update/delete of Moodle assignments, projects and exams refused; graded student items refused.
  - Add lab (1.5 h, 5 %), problem set, project (12 h), in-class quiz, midterm, final through the form: rows, "Added by you", type badges, total and Upcoming counts (+6), category filters (quiz → Quiz, midterm/final → Exam, project → Project), exam details (location, 45 min, 3 trimmed topics).
  - Elsewhere: tomorrow's student midterm becomes the Overview's Next exam; Course Details lists the new project and midterm with the badge; To Schedule shows the lab (1 h 30 min), the project (12 h) and the exams as Revision; the session form prefills 90 min and the title; search shows the project with "Added by you".
  - Validation: empty form (5 errors, focus on Title), past due date, estimate 0.3 / 2.3 / 150, weight 150 / −5, exam date/time/duration required, exam time already passed today, past exam date; type list groups.
  - Edit: prefilled, "Edit assignment / exam / project", other kinds disabled with a hint, can't move into the past, unchanged past date may stay; title/course/type/date/estimate, exam type/time/location/topics, clearing an estimate, weight; Cancel/Escape returns to the details; changes show on Course Details (new course, gone from the old), To Schedule and search.
  - Delete each kind: confirm titles; "2 study sessions…" / "1 study session…" / no sentence without sessions; Cancel returns to the details; sessions stay with their titles and no link; toast; focus on the results line; tab kept; a link to a deleted item → "no longer available" toast; Overview, planner, Course Details, bell and search fine.
  - Moodle items: no Edit/Delete, "From Moodle" line, status picker, Source "Moodle"; graded and Moodle exams too.
  - Custom tasks: edit (title, estimate, priority), delete unscheduled (no sessions sentence), delete scheduled ("1 study session will stay…", session kept unlinked); scheduled Moodle materials still have no remove button.
  - Keyboard: Enter opens the form with focus in Title, Enter submits, Tab reaches Edit/Delete. Light + dark at 1440 and 375: details, edit form and exam form fit without horizontal scroll. No console errors.
- Regression: bell 146/146, Settings 112/112, search 138/138. Theme sweep 192/215: the only failures are the known light-mode contrast issues on existing success/muted text (4.27–4.44:1, see Next up) and the occasional planner Undo timing flake. None involve the new UI.

### 2026-12-08: Top-bar search
- **Search dropdown** (`features/search/`, D-029): replaces the visual-only fields (desktop and the mobile search row). WAI-ARIA combobox on the shared `Input` (new `trailing` slot: "Clear search" ✕ button, `⌘K`/`Ctrl K` hint). Groups Courses · Assignments & exams · Materials · Pages & settings (max 5 each, "See all N in …" beyond), icon tiles, highlighted title (`<mark>`), meta line (course · type · date · Overdue in danger), "Jump to" pages on an empty focus, "Searching…" while loading, "No results for “…”" with a hint, polite live result count. 480px under the field on desktop; full width under the search row on phones.
- **Keyboard:** ↑/↓ (wrapping), Enter, Escape closes then clears, Tab leaves; "/" and Ctrl/⌘+K focus it from anywhere (not in fields, dialogs or the open menu drawer; on phones they open the search row). Choosing a result clears and blurs the field, closes the mobile row and navigates. Closes on outside click and route change; exclusive with the bell and profile menu (Topbar's popover state).
- **Data:** loaded through the services on every focus (`useSearchIndex`), so added assignments and uploaded materials appear without a reload.
- **Shared matching** (`lib/search.ts`): every word must appear, case and accents ignored. Ranking: course code → title starts with → title contains → elsewhere; ties by enrollment order / nearest date / newest. 1-character queries match course codes only.
- **Page searches now use the same rule and the same text as the dropdown** (`courseSearchText`, `assessmentSearchText`, `materialSearchText`): Assignments now also matches type and course (was title only), My Courses also matches the instructor. `?q=` (`SEARCH_QUERY_PARAM`, `searchPagePath`) opens My Courses, Assignments and Study Materials with the search filled and tab/filters reset (`hooks/useSearchQueryParam.ts`).
- **Shared destination helper** `lib/itemPath.ts`, used by `notificationTarget` and search. `SETTINGS_ANCHOR` gained appearance, study and moodle. `ASSESSMENT_CATEGORY_ICON` moved to `assignmentSelectors.ts` (shared by list rows and search).

**Verified**
- `npm run lint` ✅, `npm run build` ✅ (619 kB, existing size warning).
- New suite (headless Chrome), 138/138:
  - Unit checks of `lib/search.ts` + the index: "cs315" ranks the CS315 course first (and its assessments by code); "heap" finds the CS301 lab and the heaps slides; "database midterm" finds only the CS315 midterm; "normalization" finds the slides and the exercise; "theme" → Settings › Appearance; "xyz" → nothing; extra spaces, caps and accents don't matter; rank tiers; highlight ranges (incl. accented titles); 1-character rule; max 5 + "See all".
  - Every kind opens the right place: course page (Enter), assignment and exam details, material details, Settings › Appearance (focused), a page.
  - "See all" count = rows on the page for "database midterm", "cs315" and "lab" in all three groups; "See all" while on Assignments with the Overdue tab and a course filter → search filled, tab and filter back to All, N rows; typing on the page and closing a dialog don't re-apply `?q=`; `?q=` on Materials resets course/type; instructors searchable on My Courses.
  - A new assignment (service and the real Add form) and an uploaded material show up without a reload; the uploaded one opens.
  - Jump-to list on empty focus; "Searching…" then results; no-results message; clear button keeps focus.
  - Keyboard only: "/", Ctrl+K, ⌘+K, arrows with wrapping, hover sets the active option, Escape twice, Tab; "/" in another field types a slash; shortcut ignored in a dialog and with the drawer open.
  - Attributes: `role=combobox`, `aria-expanded`, `aria-controls` → listbox, `aria-autocomplete=list`, `aria-activedescendant` + `aria-selected`, labelled groups, live count, `aria-keyshortcuts`, `role=search` wrapper.
  - Light + dark at 1440, 1024 and 375: dropdown inside the screen (480px right-aligned; 8px margins on phones), no horizontal scroll; contrast mark ≥ 8.5:1, muted text on the active row 4.53:1 light / 6.34:1 dark. Search ↔ bell ↔ profile menu exclusive; outside click and route change close it. No console errors.
- Regression: bell suite 146/146 (one earlier run stopped on a timing race at a row click; two re-runs passed fully), Settings suite 112/112, light/dark sweep 192/215: the failures are the known light-mode contrast issues (same 4.44 / 4.33 / 4.27–4.35 values) plus the planner Undo timing flake (passed 3/3 on its own).

### 2026-12-08: Notifications in the bell panel, richer profile menu, profile photo
**A. Notifications page removed → bell panel (D-027)**
- Deleted `NotificationsPage`, its route, `ROUTES.NOTIFICATIONS`, `NAV.notifications`, the sidebar's unread badge and `useUnreadNotificationCount`. `/notifications` now shows the 404 page; the sidebar's Account group holds only Settings; the profile menu has no Notifications link.
- New `components/layout/NotificationBell.tsx`: bell (`aria-expanded`/`aria-controls`, count in the label, red dot) toggling a panel with "N unread", Mark all as read, All/Unread filter, rows grouped Today/Earlier (type tile, bold unread title, 2-line message, course code + accent dot, relative time, unread dot and tint), empty state and a "Notification settings" footer link. 384px anchored right; full width under the top bar on phones; `max-h-popover` utility. Top bar keeps one popover open at a time; any navigation closes it.
- Shared store `hooks/useNotifications.ts` (notifications + notification settings); `markNotificationRead` / `markAllNotificationsRead` services. Bell, panel, Overview card and Settings → Notifications all read and write through it. Types switched off are hidden; overdue always shows.
- `lib/notificationTarget.ts` (type first: schedule updates → planner) used by the panel and the Overview card (rows now clickable via `features/notifications/NotificationAction.tsx`; "View all" removed; shared `NOTIFICATION_TYPE_STYLE`). notif-05 now links to the Week 11 slides.
- Deep links: `?item=<id>` on Assignments and `?material=<id>` on Study Materials (with `?course=`); closing removes the param (replace); unknown IDs → auto-hiding warning toast (`Toast` got `autoHide`). The Materials course filter now also follows `?course=` changes while on the page.

**B. Profile menu:** larger header (photo or initials, name, email), details list (student number, university, faculty, major, year, semester; empty hidden; tooltips), Theme row, "Profile & settings" and "Change photo" (lands on the upload button via `/settings#settings-photo`). 288px.

**C. Profile photo (D-028):** `Avatar` got `src` (falls back to initials) and `xl`. Settings → Profile: upload (hidden input), remove (confirmation), hint, inline errors, "Processing…" state. `lib/avatarImage.ts` checks extension + signature + 5 MB, center-crops and resizes to 256×256 and exports WebP (JPEG fallback). `updateStudentAvatar` / `removeStudentAvatar` publish through the student store, so the top bar, menu and Settings update at once. Applies immediately, outside the form's Save rule.

**Verified**
- `npm run lint` ✅, `npm run build` ✅ (608 kB, existing size warning).
- New suite (headless Chrome), 146/146:
  - Target helper for every type.
  - `/notifications` shows 404; no sidebar item or menu link remains.
  - Bell count 5 matches the services; panel contents, size and position.
  - Open/close by click, Escape (focus returns), outside click and route change; bell ↔ profile menu exclusive; All/Unread filter.
  - Overdue/exam/project/grade rows open the Assignments details (even with a hiding tab); the material row opens the Materials details; schedule update → planner; read study tip not clickable.
  - Closing a deep-linked modal cleans the URL; Back returns to the Overview without reopening it.
  - Unknown `?item=` / `?material=` → toast that auto-hides, URL cleaned (course param kept).
  - Overview rows open targets and mark read; Mark all as read updates badge, panel and Overview together.
  - Switching Deadline/Exam reminders off in Settings drops the bell to 3 → 2 at once and hides them from the panel and Overview (overdue stays); switches reflect the store after navigating; back on → 5.
  - "Notification settings" lands on the focused section.
  - Profile menu shows every detail and the theme row works; "Change photo" focuses the upload button.
  - Photo: GIF, renamed text file and 6 MB file rejected with messages; PNG 400×200 → 256×256 WebP, center crop verified by pixel colors, shown in top bar, menu and Settings (80px); JPG and WebP also upload; the form doesn't become dirty; Remove with confirmation brings the initials back.
  - Keyboard: Enter opens, Tab reaches the rows, Escape returns focus, Enter on a row navigates.
  - Light + dark at 1440 and 375: panel and menu inside the screen (panel 8px margins on phones), unread tint in both themes, no horizontal scroll. No console errors.
- Contrast on the unread tint: `ink-muted` 4.53:1 (light) / 6.28:1 (dark); title ≥ 12:1; unread dot ≥ 7:1.
- Regression: Settings suite 112/112; light/dark sweep 194/215. The 20 failures are the existing light-mode contrast issues; the one other failure (dark planner Undo) was a timing flake, and a re-run with polling passed 3/3.

### 2026-12-08: Dark mode + Settings page
**Part A: dark mode (D-025)**
- `:root[data-theme='dark']` block in `index.css` redefines every color token (`primary` scale inverted, dark canvas/surface, lighter status and course colors, black shadows). Components don't use `dark:` classes. `@custom-variant dark` exists for exceptions (none used).
- New tokens: `primary-fill` / `danger-fill` (+ hover/active) for filled backgrounds with white text (Button, Avatar, sidebar count badge, Today's-plan "Now" item, planner today pill, user chat bubble), and `backdrop` (Modal + mobile drawer). In dark mode, buttons stay navy with white text, and `primary-600` becomes the periwinkle link/active-text color.
- Preference Light / Dark / System (default System), stored in `localStorage` (`scholara-theme`); no-flash inline script in `index.html`; `color-scheme` follows the theme. `lib/theme.ts` + `hooks/useTheme.ts` (shared store; follows OS changes live; syncs tabs). `RootLayout` keeps System in sync on every page.
- Profile menu: compact Theme row (Sun / Moon / Monitor). `SegmentedControl` got optional `icon` and `iconOnly`.
- Logo untouched (white box in dark mode → Next up).
- Contrast table added to DESIGN_SYSTEM.md.

**Part B: Settings page (D-026)**
- `SettingsPage` (`/settings`) replaces the placeholder: Profile, Appearance, Study preferences, Notifications & reminders, Moodle connection; sticky scroll-spy section nav from `lg`; loading skeleton; error state with "Try again".
- Save rule: switches, theme and lead-day selects apply immediately ("Saved" toast, revert + danger toast on failure); Profile and Study preferences use Save changes / Cancel with errors after the first attempt; "Leave without saving?" dialog (`useBlocker`) and `beforeunload` warning.
- Profile entered by hand (with note), optional **preferred name** used in the Overview greeting, profile menu and AI Assistant welcome right after saving (shared student store). Academic year 1–6 + Postgraduate.
- Study preferences: daily target 0.5–8 h (half hours), time-of-day chips with hour ranges (`lib/studyTimes.ts`), longest session 30–120 min, study days Mon–Sun (default all 7), at least one time and one day.
- Notifications: grouped switches (overdue alerts locked on), lead days per complexity (2/4/7) with a live example, In-app (always on), Email (stored; "Sent once Scholara is connected to a server").
- Moodle (demo): status, site, username, last synced + course count; Sync now (loading → toast); Disconnect (confirmation); Connect (site + username, demo notice). **No password field anywhere.**
- New: `Switch`, `Toast` + `useToast` (extracted from the planner; Undo still works), `types/notificationSettings.ts`, `types/moodle.ts`, two mocks, `notificationSettingsService.ts`, `moodleService.ts`, write functions in `studentService.ts`, `lib/student.ts`, `features/settings/` (14 files). **No new dependencies.**

**Verified**
- `npm run lint` ✅, `npm run build` ✅ (596 kB, existing size warning).
- Contrast script: every dark token pair ≥ 4.5:1 for text (table in DESIGN_SYSTEM.md); white on fill tokens 4.61–14.16:1.
- Light/dark sweep (headless Chrome), 195/215: every route incl. Settings and a 404, light + dark, 1440 + 375 px; profile menu, drawer, assignment details/add modals, material details, planner drag preview, overlap dialog, toast + Undo, Settings errors/toast/Moodle dialogs. Dark mode passes everything (contrast, no white boxes except the logo, no overflow, visible focus). No flash on reload; System follows a live OS change; theme syncs between Settings and the profile menu; persists across reloads. The 20 failures are all the **existing light-mode** contrast issues listed in Next up (unchanged by this work).
- Settings suite, 112/112: every Profile/Study path (Save disabled when clean, errors only after submit, focus to the first invalid field, live re-validation, max lengths, half-hour step, no time/day, Cancel restores), preferred name in greeting + menu + assistant straight after saving, unsaved-changes dialog (Stay, Escape, Leave discards) and `beforeunload`, switches/selects persisting across navigation, locked switches, lead-day example line, Moodle sync/disconnect/connect + validation + no password input, scroll-spy + nav focus, Tab reaches every control with a visible focus ring, Space toggles a switch, Enter submits; light + dark at 1440 and 375 px with no overflow; no console errors.

### 2026-12-04: AI Assistant
- `AiAssistantPage` (`/assistant`) replaces the placeholder:
  - **Header:** "AI Assistant", "Ask questions, get explanations and practice with your own course material.", primary "New conversation".
  - **Chat (≈ 2/3 from `xl`):** conversation title + context line, response style (Simple · Detailed · Exam-focused), Rename/Delete; a permanent **demo notice**; welcome screen with the student's name and 4 suggested prompts (Explain a difficult concept, Summarize my lecture, Create practice questions, Help me prepare for an exam); message history (student right in navy, assistant left with a "Demo response" badge); "Preparing a response…" indicator; "Try again" if a reply fails; composer with Explain / Summarize / Quiz me / Ask about this material, Enter to send and Shift+Enter for a new line.
  - **Side panel:** Context card (course select, material select of that course incl. the student's own uploads, "Currently selected" box, Clear, link to Study Materials) and Conversations card (history, most recent first, reopen, delete with confirmation, spinner while a reply is pending).
  - Responsive: below `xl` the panel moves under the chat with "Change context" / "History" jump links; on phones the style picker gets its own row.
- **AI preparation (D-024):** `services/assistantService.ts` is the only place replies come from (`requestAssistantReply`, `getAssistantStatus`); today it uses `services/demoAssistant.ts`, which says it is a demo and only quotes real data (course description, the material's saved summary). No API keys, no provider SDK, no backend.
- New: `types/assistant.ts` (`Conversation`, `ChatMessage`, `ChatContext`, `AssistantAction`, `ResponseStyle`), `data/mock/conversations.ts` (1 earlier conversation), `services/conversationService.ts`, `services/assistantService.ts`, `services/demoAssistant.ts`, `features/assistant/` (hook, options, 7 components, layout). **No new dependencies.**
- Docs: ARCHITECTURE (route, services, data model, AI Assistant feature, "Connecting a real AI provider", mock data), DESIGN_SYSTEM (AI Assistant patterns), DECISIONS D-024.
- Verified: `npm run lint` ✅, `npm run build` ✅ (564 kB bundle, existing size warning). Headless-Chrome test (DevTools protocol, real key presses), 97/97 checks ✅:
  - Empty state: welcome with name, demo notice, 4 prompts, seeded history entry, two columns at 1440 px; Summarize/Ask disabled without a material; Send disabled when empty.
  - Sending: Shift+Enter adds a line without sending; Enter sends; input clears; loading indicator, send blocked while waiting; demo reply with badge; conversation created and titled from the first message, first and active in the history.
  - Context: course select lists only that course's materials (CS301: 3); the selection box, chat header and placeholder update; Clear resets both selects and disables Summarize.
  - Tools: Summarize sends "Summarize “Week 10: Heaps and Priority Queues”." and the reply quotes the real saved summary as a 4-item list; Quiz me with Exam-focused; Explain with typed text (Detailed); Ask about this material shows a chip, placeholder and focus, then sends with that action. User messages show action · style · context.
  - Conversations: reopen restores messages and context (context saved per conversation); rename (prefilled, empty title rejected, header + history updated); New conversation shows the welcome and adds nothing to history; suggested prompts fill the box (with and without context); the draft's context is carried into the new conversation; switching away while a reply is pending → spinner in history, the reply lands in the right conversation; delete from the header (Escape cancels) and from a history row (confirmation names the conversation and its message count); conversations survive leaving and returning to the page.
  - Responsive: no horizontal overflow at 1440, 1280, 1024, 820 and 375 px; composer usable everywhere; jump links only below `xl`; at 375 px rename/delete stay inside the card and "Change context" jumps to the panel.
  - Overview, My Courses, Course Details, Study Planner, Assignments, Study Materials, Notifications and Settings still render. No console errors or warnings.

### 2026-12-02: Study Materials
- `StudyMaterialsPage` (`/materials`) replaces the placeholder:
  - **Header:** "Study Materials", "Keep your course resources organized in one place.", primary "Upload material".
  - **Filters:** search (title, file name, course), course chips with material counts and course accents (a select on phones; also `?course=` in the URL), type filter (PDF, PowerPoint, Word, personal notes, links), "Clear filters", result count. Empty states for no materials, an empty course and no matches.
  - **Library:** newest first; each row shows the format icon on the course-accent tile, title, course code + name, format, category, size or link site, date added, "From Moodle", and the Study Planner status.
  - **Upload material** dialog: upload a file (picker or drag onto the drop zone), add a link, or write a note, for a chosen course. Files are checked for type, size, emptiness and real content (a renamed image is refused). Errors stay in the dialog and nothing is saved; it only closes after saving.
  - **Details:** open (PDF) or download an uploaded file, open a link, read a note; facts, summary, linked study sessions. Rename/edit and delete (with confirmation) for the student's own materials; Moodle materials are read-only.
  - **Add to Study Planner** (row button or details): estimated time plus optional priority and complexity. The material appears in the planner's To Schedule list, and sessions stay linked to it. The same dialog edits or removes it.
- Honest storage: uploads are kept in browser memory for this tab; the upload dialog, success notice and details say a reload removes them. Mock Moodle materials have no real file, and the details say so.
- Model (D-023): `CourseMaterial` is now a `file | link | note` union with optional `week` and `studyPlan`; 6 mock materials are on the To Schedule list at start. New services: `uploadMaterialFile`, `createLinkMaterial`, `createNoteMaterial`, `updateMaterial`, `deleteMaterial`, `setMaterialStudyPlan`, `getMaterialFile`. New `lib/materialFiles.ts`, `data/mock/uploadedFiles.ts`, `formatDate()` in `lib/dates.ts`, `materialsPath()` in `paths.ts`.
- Study Planner: To Schedule lists materials the student added (or already scheduled) instead of all materials, uses the material's estimate/priority/complexity, links to Study Materials, and can remove a material from the list (✕). `ConfirmModal` moved to `components/ui/`.
- Course Details: materials card handles links and notes, and "All materials" opens Study Materials filtered to the course. Nav description updated (no automatic summaries yet).
- Tested (headless Chrome, real file selection via DevTools): Study Materials 67/67 (layout, counts, search, filters, URL filter, every upload error, PDF/Word/PowerPoint/.doc upload, drag-and-drop file, open/download the real bytes, rename, link validation + edit, notes, Moodle read-only, Add to Study Planner → appears in the planner with its estimate → scheduled via the form and linked → removed from To Schedule, delete with confirmation unlinks sessions, Course Details link, keyboard, no overflow at 1440/1280/1024/820/375 px, no console errors). Study Planner suite 62/62 (updated for the 90 min estimate on "Week 11: Dynamic Programming I"), other pages 11/11. `npm run lint` and `npm run build` pass.

### 2026-12-01: Study Planner
- `StudyPlannerPage` (`/planner`) replaces the placeholder:
  - **Header:** "Study Planner", "Plan your study sessions around your schedule.", primary "Add session".
  - **Weekly summary:** Planned, Completed, Remaining (+ missed hours) and Sessions for the week shown, calculated from the session records. Completed uses the Overview's rule, so the totals match.
  - **Weekly calendar** (≈ 70% from `xl`): Mon–Sun, 07:00–22:00 by default (From/To selects, "Show all hours" when a session is hidden), ‹ Today › navigation, today highlighted with a "now" line, past time shaded. Blocks show course code, title, times, duration and status in muted course colors. Completed, missed and overlapping sessions each look different.
  - **Drag and drop:** drag a To Schedule item onto a day/time, move a block, resize its bottom edge. 15-min snapping, a live drop preview (red where not allowed), edge auto-scroll, Escape cancels, Undo toast. Drops that would overlap ask "Keep both / Cancel"; starts in the past are refused.
  - **To Schedule panel** (≈ 30%, sticky): real materials, open assignments/projects, upcoming exams (as Revision) and custom tasks, grouped by course (collapsible), with type, estimate, complexity/priority and due/overdue info. Search, type filter, "Show scheduled", Add task, a Schedule button per item, delete for unscheduled custom tasks. Items disappear once a session links to them.
  - **Forms:** clicking an empty slot (or Add session / Schedule) opens Add Study Session (course, material or own topic, date, start time, duration, notes) with validation and a live overlap warning ("Save anyway"). Clicking a block opens details: mark completed / not completed, Edit (or Reschedule for missed), Delete with confirmation.
  - Responsive: below `xl` the panel moves under the calendar (with a jump button) and the calendar scrolls sideways inside its card.
- Data: `RelatedItem` + `material`/`task`; new `StudyTask` type, `studyTasks` mock (empty) and `studyTaskService`; `StudySessionType` + `other`; services `createStudySession`, `updateStudySession`, `deleteStudySession`. `ss-01`/`ss-13` now link to the slides they review. Helpers `addDays`, `formatDuration`; `COURSE_ACCENT[…].soft`; `SESSION_TYPE_LABEL.other`.
- New: `src/features/planner/` (2 hooks, 3 logic files, 9 components, layout). **No new dependencies** (own Pointer Events drag and drop, D-022).
- Docs: ARCHITECTURE (route, services, data model, Study Planner feature, mock data), DESIGN_SYSTEM (Study Planner patterns, accent `soft`), DECISIONS D-022.
- Verified: `npm run lint` ✅, `npm run build` ✅. Headless-Chrome test with real mouse events, 62/62 checks ✅:
  - Summary equals an independent recount from the services (17 h planned / 4 h completed / 12 h remaining / 13 sessions this week); every session drawn; next week recalculates.
  - Dragged "Week 11: Dynamic Programming I" to next Wed 10:00 → 10:00–11:00 session linked to the slides, item left the panel, preview shown while dragging. Moved it to Thu 14:00 (duration kept), resized to 15:30 (planned hours +0.5).
  - Overlap: drop onto Mon 18:30 → dialog listing the other session; Cancel changes nothing; Keep both keeps both (notice, rings, label); Undo restores. Drop into the past → red preview, refused with a warning. A drag never opens details afterwards. Escape cancels a drag.
  - Completing a current-week session added 1.5 h to Completed; the Overview then showed the same CS315 hours and the same total (5.5 h). Changes persisted after leaving and returning.
  - Add form from an empty slot (date + 09:00 prefilled), errors for empty fields, past start and past-midnight end; created a custom-topic session with notes. Edit moved it to Sat 13:00–15:00 and cleared notes; editing into an overlap shows the warning and "Save anyway". Complete → not completed → delete (with confirmation).
  - Schedule button prefills course/material/topic (2 h from the 2 h estimate); scheduled items move to "Already scheduled" in the form and show under "Show scheduled". Search, no-results + Clear, type filter, collapse/expand. Custom task: validation, badges, delete with confirmation, drag → 45-min session.
  - Keyboard: Enter on a block opens details, Escape closes and unlocks scroll. Hour range hides/shows sessions.
  - No horizontal page overflow at 1440, 1280, 1024, 820 and 375px; at 375px the "To schedule" button jumps to the panel and the form fits. Overview, My Courses, all 5 Course Details pages and Assignments still render; Lab 6 still lists its session. No console errors.

### 2026-11-30: Assignments page
- `AssignmentsPage` (`/assignments`) replaces the placeholder:
  - **Header:** "Assignments", subtitle, primary "Add assignment" button.
  - **Summary cards:** Total, Due soon (≤ 3 days), Overdue, Completed, all calculated from the data.
  - **Tabs:** All / Upcoming / Overdue / Completed with counts. **Filters:** title search, course, type (Assignment, Project, Quiz, Exam), Clear filters.
  - **List:** every assignment, project and exam with title, course code + name (accent dot), type, due date + days remaining, complexity, status. Empty, no-results, loading and error states.
  - **Details modal:** course (links to Course Details), due date, complexity, status, description (exams: topics, location, duration), grade, related study sessions, and a status picker for assignments/projects that aren't graded.
  - **Add modal:** title, course, type, due date, complexity, optional description, with validation. Saves an `Assignment` or `Project` to the in-memory mock.
- New services: `createAssignment`, `updateAssignmentStatus`, `createProject`, `updateProjectStatus`, `nextMockId`. New type `StudentTaskStatus`.
- New UI: `Modal`, `Select`, `Textarea`, `SegmentedControl` (extracted from the My Courses toolbar, same look), `Field` (shared by `Input`, which looks unchanged).
- New: `src/features/assignments/` (hook, selectors, form logic, 7 components). No new mock data, no new dependencies.
- Docs: ARCHITECTURE (route, services, Assignments feature), DESIGN_SYSTEM (new components, Assignments patterns), DECISIONS D-021.
- Verified: `npm run lint` ✅, `npm run build` ✅. Headless-Chrome test, 46/46 checks ✅:
  - Summary counts and every tab count match an independent recount from the services (22 items: 3 due soon, 1 overdue, 6 completed).
  - Search (case-insensitive, no-results state), course filter, all 4 type filters (alone and combined with a course), tab counts under filters, Clear filters.
  - Details: Lab 6 shows its linked session; marking it Completed saves `submitted` + `submittedAt` and updates the counts; back to In progress clears it. Graded item shows its grade and no picker; exam shows topics/location and no picker. Escape and backdrop click close; scroll unlocks.
  - Add form: empty submit shows 5 errors and focuses Title; past date and whitespace-only title rejected. A lab was saved once as `asg-cs301-4` and shown as Due soon (Total +1, confirmation shown); a project was saved as `proj-cs340-2`. The form opens empty again. The new lab also appears on CS301 Course Details and survives navigation.
  - No horizontal overflow at 1440, 1024, 820 and 375px (tabs become a 2×2 grid on phones); modals fit at 375px. My Courses filter still works. No console errors.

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
