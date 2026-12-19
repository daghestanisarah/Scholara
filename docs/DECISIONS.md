# Technical Decisions

Record every important technical decision here: new dependencies, new patterns, deviations from the docs. Newest first. Keep entries short.

Template:

```
## D-XXX: Title (YYYY-MM-DD)
**Decision:** what was chosen
**Why:** reasoning
**Alternatives considered:** what was rejected and why
```

---

## D-071: Files in Supabase Storage (2026-12-19)
**Decision:**
- **Three private buckets** (migration `20261222090000_file_storage.sql`): `materials` 25 MB a file, `calendars` 10 MB, `avatars` 512 KB, each allowing only its file types. Every file is at `<user id>/…`; policies on `storage.objects` limit reading, uploading, replacing and deleting to the student's own folder. The calendar limit in the app drops from 25 to 10 MB to match.
- **What is stored:** uploaded study materials (`materials.file_path`), the imported calendar file (`academic_calendars.file_path`; Settings gets "Download file") and the profile photo (`profiles.avatar_path`; the old data URL column is still read for earlier photos). The file is stored before its row and removed if the row fails; deletes remove the row, then the file; deleting a course removes its materials' files.
- **Quota: 500 MB per student**, set in one place: `private.storage_quota_bytes()`. On the local stack, Storage inserts a file's row only after its bytes are stored, with the exact size in `metadata.size`; the upload policy only sees the request's length in a trial insert that is rolled back. So a trigger on `storage.objects` (`objects_check_storage_quota`) enforces it, counting all three buckets without the file being replaced, under a per-student advisory lock. The app shows "Your storage is full. You’re using … of 500.0 MB." (`public.storage_usage()`).
- **Signed links of 60 s** for Open and Download, renewed by the details dialog while it is open; the download link names the file. The photo is downloaded once per path into an object URL.
- **First-bytes checks** stay in the browser, before any upload: PDF, Office ZIP, old .doc/.ppt as OLE (`D0 CF 11 E0`), .ics starting with `BEGIN:VCALENDAR`, images. Storage checks only size and type, so the app always sends the content type from the extension (browsers often give .ics and Office files none).
- **Hosting:** the free Supabase plan is fine for the private test site; the beta needs the **Pro plan** (100 GB of storage, no pausing, daily backups), noted in ARCHITECTURE → "Putting Scholara online".
**Why:** Until now a material's file lived only in the browser tab, so after a reload it couldn't be opened or estimated again, and the photo filled the profile row. Private buckets with one folder per student follow the same rule as every table (only the owner), and a database trigger is the one place a quota can't be skipped by a client.
**Alternatives considered:** A quota check in the upload policy (it only sees the request's length, and not reliably the final size). A settings table for the quota (one SQL function is simpler and just as central). Public buckets with unguessable names (anyone with the link could open a student's files forever). Longer signed links (a copied link would keep working). Checking file bytes on a server (an Edge Function; the project has no server code, and the browser check already stops renamed files).
**Not yet:** deleting an account doesn't remove its files (step 6). A file whose removal fails stays and counts towards the quota.

## D-070: "Enter your semester dates": the calendar typed in by hand (2026-12-18)
**Decision:**
- **The page** `/calendar/dates` (`ROUTES.CALENDAR_DATES`, `SemesterDatesPage`): one form for students without a calendar file. Required: the semester's name (saved to the profile too), its first and last day. Optional: classes start (empty = with the semester), classes end (not known yet / a number of teaching weeks / its date), the midterm period and the final exam period (not known yet, or any calendar precision: week, day, range, month; the midterms offer the week first, the finals the range), and breaks and holidays as rows to add (name, break or holiday, first day, optional last day).
- **Same records as the import** (D-037), saved through `saveAcademicCalendar`. The logic is pure, in `features/calendar/semesterDates.ts` (unit-tested): `semesterDatesValues` (the form from a calendar), `validateSemesterDates`, `calendarFromSemesterDates`. Week numbers count from the student's week (D-069) that contains classes start, else the semester's start.
- **What the form covers:** the first semester start, semester end, classes start, classes end, midterm period and final period that aren't course-specific, and every non-course holiday and break. **Everything else is kept** when it saves (registration, add/drop and withdrawal from an imported file, course exam days, a second midterm period). A date saved unchanged keeps its record (an imported date stays marked as imported, with its original text); a changed or new one is the student's. A changed date keeps its title.
- **Checks:** the end after the start; classes start, classes end, the midterms, the finals and every break inside the semester (a week or month only has to touch it); classes end after classes start; 1 to 30 teaching weeks that end by the semester's last day. Errors use the form-error style; Save focuses the first one.
- **Replacing:** with a calendar already saved, the page says, like the import, "Saving replaces your current calendar (N dates)", and how many dates it doesn't cover stay as they are.
- **Not an upload:** `SaveCalendarInput` gets `semester` and `keepUpload`. `save_academic_calendar` (migration `20261220090000_semester_dates.sql`) takes `p_semester` (1–30 characters after trimming, else 22023; renames the profile's semester in the same transaction) and `p_keep_upload` (keeps the earlier upload's time and file; a new calendar has none, so Settings says "Added by you"). The old two-argument call still works.
- **Entry points:** the Overview checklist ("Enter dates" next to "Upload semester calendar"; the step is now "Semester calendar added"), "No calendar file? Enter the dates yourself" on the import page, and Settings → Semester calendar ("Edit dates", or "Enter the dates yourself" when there is none), and the empty Semester calendar page ("Enter the dates yourself" next to "Import calendar").
- **"Edited" in Settings:** `academic_calendars.edited_at` (migration `20261221090000_calendar_edited_at.sql`), the last change by hand. A statement trigger on `academic_events` (`private.mark_calendar_edited`, only at trigger depth 0, so a cascade from deleting a course or the calendar doesn't count) sets it on every add, change and delete; `save_academic_calendar` clears it for an import and sets it for the dates form. Settings shows "calendar.pdf, uploaded 12 Dec · edited 18 Dec", or "Entered by you, 18 Dec" when nothing was uploaded (the year only when it isn't this one). Cancel and Save return where it was opened (the Semester calendar by default).
**Why:** Many universities publish their calendar only as a web page or not at all, and the AI that reads files isn't connected yet; a student should be able to get "Plan for me" ready in a minute. Reusing the calendar's records and service keeps one source of truth for every page that reads the calendar.
**Alternatives considered:** A wizard over several steps (more clicks for five or six dates). Replacing the whole calendar (would drop registration and other imported dates the form can't show). Saving the semester's name with a second request (a failure could leave half a save). A separate "manual" flag on the calendar (`uploaded_at` empty already means that).

## D-069: The student's week start and credit system (2026-12-18)
**Decision:**
- **Week start:** `preferences.week_start` (`saturday | sunday | monday`, default Monday; migration `20261219090000_week_start_credits.sql`). Sign-up sends the browser's first day of the week (`Intl.Locale` week info: `getWeekInfo()` or `weekInfo`); a browser without it, or a first day outside the three (the Maldives' Friday), gets Monday. Editable in Settings → Study preferences ("Week starts on"). Like the time zone (D-068) it is a module-level active setting (`lib/weekStart.ts`, remembered in `localStorage` `scholara-week-start`), read by `startOfWeek` in `lib/dates`.
- **Everything weekly follows it, at 00:00 on that day in the student's zone:** the planner week, the month grid's columns, the Overview's "This week", weekly targets and hours done, the pace (the 25% grace period is the first 25% of the student's week, measured with the week's real length across a daylight-saving change), Plan for me's "This week", teaching weeks ("Week 8" and the current week) and the order of every weekday list (study days, "Repeat on", the class-time select, "Also study on …").
- **Teaching week 1** is the student's week that contains "classes start" (else "semester starts"). A stored `teaching_week_one` (a Monday, set at sign-up) is any day of week 1: `teachingWeekNumber` and `teachingWeekBounds` move it to the start of its week. Saved dates are never rewritten: a "Week 8" saved before keeps its days, and the weekly history keeps its Mondays.
- **Credit system:** `profiles.credit_system` (`credit_hours | ects | none`, default credit hours; Settings → Profile). `courses.credits` becomes `numeric(3,1)`, half steps from 0 to 30 for every system; the form applies the system's range (credit hours 0–12, ECTS 0–30). `save_course` reads credits as a number (it cast to integer). Labels: "3 credit hours", "1 credit hour", "6 ECTS"; with `none` the credits field and the Course Details label are hidden and the saved value stays.
- **Suggested weekly target:** 1.5 h per credit hour (D-064), **0.75 h per ECTS credit** (1 ECTS ≈ 27.5 h of work, about half of it self-study, over ~15 weeks; 6 ECTS = 4.5 h, the same as 3 credit hours), 3 h per course with `none` or 0 credits. It only fills the course form.
- **Switching** the credit system never converts numbers or targets; switching the week start changes only how weeks are counted from then on.
- **Demo mode:** the demo student keeps Monday and credit hours (the mock week is built from Monday, like the seed).
**Why:** Many universities in the Middle East start the week on Saturday or Sunday, and European ones count ECTS. A Monday-only week put Sunday classes at the end of the week and made the Monday grace period meaningless for a student whose week started two days earlier. The database can't tie a course's credits to the profile's system without a trigger that would also block switching, so the wide range lives there and the system's range in the form.
**Alternatives considered:** Every weekday as a possible start (only these three occur in practice; `Intl` reports Friday only for the Maldives). Converting credits on a switch (2 ECTS per credit hour is only a rule of thumb; a wrong conversion would silently change every course). Passing the week start as a parameter everywhere (the same reason as the zone in D-068).

## D-068: Every student has a time zone; dates, times and numbers through Intl (2026-12-18)
**Decision:**
- **The zone:** `profiles.time_zone` (IANA name, default `UTC`, migration `20261218100000_time_zone.sql`). A trigger (`private.check_time_zone`) accepts only names in Postgres's `pg_timezone_names` (error 22023 "Unknown time zone"). Sign-up sends the browser's zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) in the metadata; `handle_new_user` stores it (UTC if missing or unknown) and sets `teaching_week_one` to the Monday of the sign-up week **in that zone** (the old default used Asia/Amman; the column default is now UTC). The demo student uses Asia/Amman.
- **One rule for "today":** a `Date` stays an instant. Every calendar step (start of day/week, add days, days between, minutes of day, weekday, a date-only value, a typed date and time) goes through `lib/timeZone.ts` in the **student's zone** (`getTimeZone()`, set from the profile, remembered in `localStorage` for the next load). So today, this week, overdue, due tomorrow, teaching weeks, weekly targets, pace labels and Plan for me all follow it, whatever zone the device is in. `Intl` only, no library; offsets are cached per 15-minute slot so Plan for me stays as fast as before.
- **Deadlines** are fixed instants: "23:59 on 20 Dec" is 23:59 in the zone the student had when saving it; after a zone change it shows at the same moment in the new zone. Date-only values (calendar dates, all-day events) are days, never shifted. On daylight-saving days a skipped time moves forward (02:30 → 03:30) and a repeated time takes the first one.
- **Choosing the zone:** Settings → Profile → "Time zone", a searchable field (datalist) of names **both** the browser (`Intl.supportedValuesOf`) and Postgres (`public.time_zone_names()`, for signed-in users only) know, so a choice can't fail to save. Anything else gets "Choose a time zone from the list." The mock checks against the browser's list.
- **The notice** (Overview): "Your device is set to Berlin (GMT+1). Scholara uses Amman (GMT+3)." with "Use Berlin" and "Keep Amman". It never switches by itself. Keep hides it on that device until the device zone changes again (`localStorage` `scholara-time-zone-kept`, in try/catch: blocked storage shows the notice again on the next load).
- **A zone change re-mounts the page** (`AppLayout` keys the `<Outlet>` on the zone, except on Settings), so every derived value is computed again.
- **Formats:** dates, times, ranges and numbers use `Intl` with the browser's locale (`formatDateWith`, `formatDateRange`, `formatTimeRange`, `formatClock`, `lib/numbers.ts`). The fixed `en-GB` locale is gone. Tests pin `en-GB` (Vitest `LANG`, Playwright `locale`).
**Why:** Before, everything used the device's zone, so a student in Amman on a laptop set to Berlin saw the wrong "today", and every new account counted teaching weeks from an Amman Monday. A single active zone keeps the many `startOfDay(now)` calls simple instead of threading a zone through every function. Showing only zones both sides accept was the user's condition: the lists differ by version (e.g. renamed zones).
**Alternatives considered:** A date library (`date-fns-tz`, Luxon): a new dependency for what `Intl` already does. Passing the zone as a parameter everywhere: hundreds of call sites. Switching zone automatically when the device changes: a travelling student would see deadlines jump without asking. Storing deadlines as wall times plus a zone: they would move to another instant after a zone change.
**Hard-coded formats left (listed, not changed):** the words around dates are English ("Due tomorrow", "in 3 days", "Good morning", `formatDuration`'s "1 h 30 min", "GMT+3"), and the relative texts (`formatRelativeTime`, `countdownText`) are built by hand, not with `Intl.RelativeTimeFormat`. They belong to the Arabic/translation step at Launch.

## D-067: An edit keeps an item's priority; one danger style for delete buttons (2026-12-18)
**Decision:**
- **Priority:** a new assignment or project still gets its complexity as its priority (the form has no priority field). An edit no longer touches the priority, in the mock and in Supabase (`assignmentInputToRow` / `projectInputToRow` send no priority; `newAssignmentRow` / `newProjectRow` add it on insert). This also holds when the complexity changes: nothing in the form is meant to set the priority. Where it is read: only the Overview's deadline list, to order items due at the same time (overdue first, then due date, then priority). To Schedule and Plan for me use a material's or custom task's own priority, never an assignment's or project's.
- **Delete buttons:** a `danger-ghost` Button variant (`text-danger`, `hover:bg-danger-soft`, no fill), made of the existing D-032 tokens, for every button that starts a delete or removes saved data: the item, material, event and session details footers, Settings' calendar and photo Remove, "Delete course", the conversation trash icons and a custom task's trash in To Schedule. Contrast: light 5.58 on `surface`, 5.21 on `canvas`, 4.90 on the `danger-soft` hover; dark 7.00 / 6.55 (AA). The filled `danger` stays for the confirm button.
**Why:** Saving an edit set priority = complexity, so editing Lab 6 (medium complexity, high priority) quietly lowered it to medium. The details footers asked for red text with `className="text-danger …"`, but `cn` doesn't resolve Tailwind conflicts and the ghost variant's `text-ink` won, so "Delete" showed dark. A variant can't conflict with itself.
**Alternatives considered:** Letting priority follow a changed complexity (an edit would still silently move a priority the student never saw). Adding `tailwind-merge` to `cn` (a new dependency for one case). Red icons on the form-row remove buttons (calendar review rows, class rows): they only change the unsaved form, so they stay neutral; so does ✕ "Remove from To Schedule", which keeps the material.

## D-066: No LMS connection, by design; every item belongs to the student (2026-12-17)
**Decision:**
- **Scholara never connects to Moodle or any other LMS.** Students enter everything themselves, or upload their calendar and materials (the AI reads them later, step 4). The demo connection in Settings, its service, types and mock data are removed.
- **No record says where it came from.** Without synced items, `source` on assignments, projects, exams and materials had only one value left, so the field and the column are gone, with `moodleCourseId`, `ItemSource`, `MaterialSource` and the "Added by you" badge. `source` stays where it still has a meaning: calendar dates (uploaded or typed in) and chat replies (demo or AI).
- **Replaces D-030:** every item can be edited and deleted, **graded work included**. The triggers `guard_synced_item` and `guard_milestone` are dropped; row-level security still keeps everyone to their own rows. What stays of D-030: the add and edit form, and that deleting an item keeps its study sessions, unlinked.
- **The student enters grades** ("Grade" and "Out of", in the Edit form). `graded` stays a status, with its colours and pace rules, but it follows the grade: entering one sets `graded`, clearing it sets `submitted`. The status buttons are hidden meanwhile ("Clear the grade to change the status."). A cleared grade leaves "out of" in the database as it was.
- **An exam takes a grade once it is over**, by the rule the app already uses for "Completed" (its start time is not after the app's `now`).
- **The database checks grades too:** "out of" above 0, the grade from 0 to "out of", and for assignments and projects a grade exactly when the status is `graded`. Both directions, because graded work without a grade would have no way back in the app.
- **Migration `20261217180000_remove_lms.sql`:** only drops and checks, no row is changed. Online the new code goes first: the old code writes the dropped columns, the new code works with and without them.

**Why:** A connection needs every university's cooperation, API access and a different setup per school, and would hold students' university credentials or tokens. Scholara should work for any student anywhere on the first day. With nothing synced, locking items made no sense: it only stopped students from correcting their own data, and graded work could not even be entered.
**Alternatives considered:** Keeping `source` with the one value `student` (a constant that says nothing). A separate "graded" button next to the status (two things that can contradict each other). Keeping graded work locked (a typo in a grade could never be fixed). Importing from an LMS export file (not needed: the calendar and material uploads cover it).

## D-065: An error screen, recovery after a deploy, and our own error reports (2026-12-17)
**Decision:**
- **Error screen vs 404:** `ErrorPage` is the error element of the root and of every page slot. Only a 404 shows "Page not found"; anything else shows "Something went wrong" with Reload and "Go to Overview", without technical details. A crash inside a page keeps the sidebar and top bar. There is no class `ErrorBoundary`, because `main.tsx` renders nothing outside the router.
- **Old page files:** after a deploy an open tab asks for files that are gone. When a page that was **opened** can't load, the app checks that it can reach its own address (same origin, past the cache, 4 s at most) and reloads once. No reload for a page that is only being preloaded (a hovered link), without a connection (other text, not reported), or with unsaved changes.
- **Loop guard:** the time of the last automatic reload is in `sessionStorage`: never twice within 10 seconds. On a slow connection a reload takes longer than that, so a tab that was just reloaded automatically must also load one page before it may do it again. Without `sessionStorage` there is no automatic reload.
- **Detection by the error's text**, because browsers give no code: the wordings of Chrome, Firefox and Safari for a failed file and for HTML instead of JavaScript (Cloudflare answers a missing file with `index.html`, status 200).
- **No long cache for `/assets/*`:** the rule would also apply to that `index.html` answer, so after a rollback a browser could keep the wrong file for a year. Cloudflare's default (`max-age=0, must-revalidate` with an ETag) is right for every file; a unit test keeps `Cache-Control` out of `_headers`.
- **Error reports go to our own table `error_reports`** (migration `20261217150000_error_reports.sql`). Signed-in students may only insert, only the six report columns, and only as themselves; nobody reads them through the API. The database skips the 21st report of a student within an hour without an error, and cuts long texts. `private.delete_old_error_reports()` deletes reports older than 90 days; nothing runs it yet.
- **Cleaned in the browser before sending:** emails, tokens, ids, query strings, quoted text (JSON errors quote the data they failed on) and database values are removed; the route is its pattern. The same message on the same route is sent once per page load. Signed out or in mock mode nothing is sent.
- **Privacy (for step 6): reports stay after an account is deleted**, with `user_id` set to null and the text already cleaned in the browser. They are deleted only by the 90-day cleanup, so the privacy text must mention them and the cleanup must be scheduled.
- **The version is the commit, in a `<meta>` tag** (`app-version`), not a Vite `define`: the commit inside a file would rename the app's files on every deploy, and open tabs would reload even when no code changed.
- **No crash switch in the app:** the e2e tests replace a page's file on its way to the browser, so they test the real production build.

**Why:** A crash looked like "Page not found", every deploy could break open tabs, and nobody would have told us. Our own table needs no new account, keeps the data in Frankfurt and leaves the CSP as it is.
**Alternatives considered:** Sentry or another SDK (a third party gets the data, a bigger app, a looser CSP). Always reloading after an error (loops, lost input). Reporting every recovered reload (each deploy would fill the table with things that worked). `?__crash=1` for tests (test code in the app).

## D-064: A weekly study target per course, suggested from its credits (2026-12-17)
**Decision:**
- **Every course gets a weekly study target** (self-study hours) when it is added. The suggestion is **1.5 h per credit**, in half hours (3 credits → 4.5 h), and **3 h for a course without credits**. The student can change it: 0.5–20 h, in steps of 0.5. While adding a course it follows the credits until the student types their own; a saved target is never replaced.
- **Stored in `study_progress.weekly_goal_hours`**, where the course pace already reads it (D-056), not on the course. `save_course` (migration `20261217120000_save_course_weekly_target.sql`, same signature and rules) saves it in the same step as the course and its class times, and refuses a value outside the rule. An input without a target leaves it as it is.
- **Moodle courses** can change it too: it is the student's planning, like the colour and class times. The D-030 guard is on `courses`, so nothing had to be loosened.
- **A course without a target** (added before this) shows "No weekly target yet" instead of an empty bar with "On track": Course Details offers "Set a weekly target" (Edit course with that field focused) and keeps the next deadline; My Courses says it on the card and lists the course only under "All".
- **Settings → Study preferences** compares all targets with the daily target × study days in one neutral line, only when they differ by 1 h or more. It never blocks or warns.
- **"Plan for me" doesn't use the target**: it plans from deadlines and estimates.

**Why:** Nothing set a target, so a real student's course pace stayed empty. A common guideline is about 2 h of self-study per credit; 1.5 h is a gentler start, close to the demo's 4–6 h for 3-credit courses, and five such courses add up to a realistic 22.5 h a week.
**Alternatives considered:** A column on `courses` (the same number in two places, and the Moodle guard would need an exception). Asking for the target without a suggestion (one more thing to decide in the form). Filling in targets for existing courses automatically (a goal the student never saw). Dividing the weekly study preferences over the courses (every target would change with each new course).

## D-063: The app is hosted on Cloudflare Workers, static files only (2026-12-17)
**Decision:**
- **Cloudflare Workers static assets** serve `dist/`; there is no server code. The config is `wrangler.jsonc` (with `single-page-application`, so `/planner` gets `index.html` with status 200). Cloudflare builds and deploys every push to `main`; preview builds of other branches stay off, because they would use the real database.
- **The build writes `dist/_headers`** (`scripts/securityHeaders.ts`), so the D-058 headers on the hosting are the same code that `vite preview` and the e2e tests use, with the project address from `VITE_SUPABASE_URL` and the current hash of the theme script.
- **A build on the hosting is refused** (`WORKERS_CI` is set) unless `VITE_DATA_SOURCE` is `supabase` and the database address is `https://`. A forgotten variable can't put the demo version online.
- **The database** is a Supabase project in Frankfurt (`eu-central-1`; none in the Middle East). Migrations go up with `supabase db push --remote`; the seed never does.
- Steps for a first deploy: ARCHITECTURE → "Putting Scholara online".

**Why:** Custom headers and the fallback to `index.html` are both needed, and both are config files here. Static requests are free and unlimited, and Cloudflare recommends Workers for new static sites.
**Alternatives considered:** Netlify (same features; the free credits cover only about 20 production deploys a month). Vercel (the headers would be a hand-written copy in `vercel.json`, with the project address in it). GitHub Pages (no custom headers, so no `frame-ancestors`). Cloudflare Pages (Cloudflare points new projects to Workers). `wrangler` as a dev dependency (not needed: the hosting runs it with `npx`).

## D-062: Calendar, notifications and conversations in supabase mode; a new account is empty; no demo data in supabase builds (2026-12-17)
**Decision:**
- **Same pattern (D-053):** `academicCalendarService`, `notificationService` and `conversationService` each have an interface, a mock and a Supabase implementation. Every service has now moved.
- **Saving a calendar is one database function** (`save_academic_calendar`): the old dates go and the new ones come, or nothing changes. `add_academic_event` creates the calendar if the student has none. Both are `security invoker`, `search_path = ''`, for `authenticated` only.
- **The current week follows the semester calendar:** week 1 is the Monday of "Classes start" (else "Semester starts"); only without those dates does `profiles.teaching_week_one` count. The pages load the student again after a calendar change (`refreshCurrentStudent`).
- **No demo data in supabase builds:** the build replaces every export of `src/data/mock` with `undefined`. A unit test fails if a service has no Supabase implementation, and an e2e test checks the built files.
- **An empty account is a normal state.** Pages say what to do first; every form that needs a course says so and links to Add course (`NoCoursesNote`). Nothing tells a student with no data that they are "all caught up".
- **Demos stay demos, but not someone else's:** in supabase mode Moodle starts not connected and is forgotten on sign-out, and the sample calendar is built from the student's own week and exams.
- **Nothing creates notifications yet,** so a real student's bell is empty until reminders exist (a later backend step).

**Why:** A service that quietly falls back would show a real student a fictional person's data, the worst mistake in this step. With the demo data missing from the build, it can't happen unnoticed. A stored "week 1" that ignores the calendar would contradict the dates the student just imported.
**Alternatives considered:** Sample data for new accounts (the student would have to delete it). Marking the mock modules as free of side effects (tried: the bundler still kept them). Writing the imported start of classes into `teaching_week_one` (two copies that can disagree after an edit). Deleting and inserting the dates as separate requests (a failure in between loses the calendar).

## D-061: Study sessions, tasks and materials in supabase mode; one database function for session batches (2026-12-16)
**Decision:**
- **Same pattern (D-053):** `studySessionService`, `studyTaskService` and `courseMaterialService` each have an interface, a mock and a Supabase implementation. "Plan for me" is unchanged: on the demo's saved data it makes exactly the mock's plan (integration-tested for every horizon).
- **Session status stays derived (D-054):** only completion is stored. Saving "planned" or "missed" just clears `completed_at`; the time decides which of the two is shown. Saving "completed" again keeps the first completion time.
- **`public.apply_session_batch(p_series, p_put, p_remove, p_add)`** applies a D-048 batch in one transaction, all or nothing. New sessions and deletes go through it too, so there is one path that keeps the rules tidy.
  - `security invoker`, `search_path = ''`, execute for `authenticated` only, always `auth.uid()` as the owner. Another student's session id gets the same "not found" as one that doesn't exist.
  - **One row per repeat rule** (the app's sessions each carry a copy): the rule is saved once, and the result includes every session of a series whose rule changed, so the page shows what a reload would. A rule no session uses any more is removed.
  - **Undo** is built from the rows the function read under lock before changing them, with the old rules and the original completion time (`StudySessionSnapshot.completedAt`). If the session's item was deleted meanwhile, it comes back without the link (D-030).
- **Series ids** come from the service (`newSeriesId`): the mock still counts ("series-N"); Supabase uses a random id, so two tabs can't give two series the same one.
- **Materials:** details, links, notes, the analysis, the student's edit and the study plan are saved (JSON columns, written whole). **The files are not** until backend step 2: they stay in this tab's memory, emptied when the account changes. After a reload the details say "File not stored yet. Upload again to open it." instead of Open/Download. Uploading again adds a new material.
- **Search:** the three services announce their writes (D-060). The first save reloads the index at once; more saves within 300 ms ("Accept all") share one more reload.
- **No method of a Supabase service calls another through its own object:** the bundler would then keep the whole service in mock builds. A smoke test checks the built files for Supabase code.
- **More than 1000 sessions** (the API's limit per request) are read in pages, so a long history never hides the newest ones.

**Why:** A series edit can touch dozens of sessions; separate requests could stop halfway and leave a broken series, and the browser couldn't undo it. A function that runs as the student keeps row-level security as the only gate.
**Alternatives considered:** One request per session (not atomic, slow). A `security definer` function (would bypass row-level security). Keeping a deleted session as a hidden row for Undo (every reader would have to filter it). A copy of the rule on every session (copies can disagree).

## D-060: Assignments, projects, exams and progress in supabase mode; a change signal for the search (2026-12-16)
**Decision:**
- **The services follow the course service's pattern (D-053):** `assignmentService`, `projectService`, `examService` and `studyProgressService` each have an interface, a mock and a Supabase implementation, chosen by `IS_SUPABASE`. The functions and their behaviour are unchanged, so no page changed. Supabase returns exactly the mock's shapes (integration-tested against the mock at the frozen NOW).
- **D-030 in both places:** the Supabase services check first so the refusals read like the mock's (`lib/studentItems.ts`, shared). The database triggers still refuse the same changes whatever the browser sends; they allow only an assignment's or project's status and an exam's coverage on Moodle items.
- **Projects** are read with their milestones in order; milestones stay read only in the app.
- **Progress** is read only and listed in the order of the courses. `StudyProgress.lastStudiedAt` became optional (the column is nullable and the app never reads it).
- **The seed keeps the mock's order** for assignments, projects and exams (`created_at` one second apart), and the services order by `created_at`, then `id`.
- **The change signal (`services/dataChanges.ts`):** the course, assignment, project and exam services announce each successful write (`announceWrites`), in both modes. The top-bar search index reloads on it once it has been loaded, so its first results after a change are current, not the previous index's. Before, it only reloaded on the next focus and showed the old results until that load finished.
- Interim (until part 5): sessions, tasks and materials are still mock data in supabase mode.

**Why:** The same pattern as part 3 keeps the switch a service-layer change only. A signal from the services is the one place every write passes through, so new writes are covered by adding their names to `announceWrites`; no page has to remember to refresh the search.
**Alternatives considered:** Each page telling the search to reload (easy to forget). A data-fetching library with a shared cache (D-006: not for now). Realtime subscriptions from Supabase (more moving parts; only one tab's own writes matter here).

## D-059: Course management in both modes; saving a course is one database function (2026-12-16)
**Decision:**
- **My Courses** gets "Add course" (header and empty state; `/courses?add=1`, `ADD_COURSE_PATH`, opens it). **Course Details** gets "Edit course" and, for courses the student added, "Delete course". One form (`CourseFormModal`): code, title, instructor (optional), credits (0–12), colour (the five course colours; a new course gets the first unused one), description (optional) and the weekly class times (day, start, end, type, room). A code the student already has is refused ("You already have CS301.").
- **Moodle courses** (D-030): only the colour and class times can change (the other fields are disabled, with a note), and there is no Delete. The services refuse it, and in supabase mode the database trigger refuses it too.
- **Delete** (D-055): the confirmation lists what goes with the course ("3 assignments", "1 exam", …, from `getCourseDeletionImpact`), says conversations stay without the course, and has no Undo. Afterwards My Courses opens with "CS101 deleted.".
- **Supabase:** the course and its class times are saved together by `public.save_course(p_course, p_meetings, p_id)` (`security invoker`, so row-level security and the D-030 trigger apply as to any request; execute granted to `authenticated` only). Class times are replaced as a whole, in order. Deleting is a plain delete; the database cascades.
- **The Overview checklist** gets a first step, "Add your courses" (done when there is a course), so it now has five steps.
- **My Courses lists every course**, also one with no `StudyProgress` record yet (`selectCourseWeek(…, everyCourse = true)`): shown with 0 of 0 hours. The Overview's "This week by course" still lists only courses with a weekly goal.
- Interim (until part 4): in supabase mode assignments, projects, exams, sessions and the rest are still mock data with mock course ids, so they don't appear under database courses yet.

**Why:** A new account has no Moodle yet, so without its own courses nothing else (assignments, sessions, materials) can be added. One function keeps a course and its class times consistent (no half-saved course if the class times fail), without a server.
**Alternatives considered:** Separate requests for the course and each class time (a failure halfway leaves a course with the wrong times). A `security definer` function (would bypass row-level security; not needed). Letting Moodle courses be deleted (the next sync would bring them back).

## D-058: Supabase Auth in supabase mode; its tokens in localStorage with a strict CSP (2026-12-15)
**Decision:**
- **Supabase Auth, email + password** (supabase mode; the mock is unchanged):
  - Sign-up sends a confirmation email (implicit-flow link to `/login`, which signs in).
  - **"Confirm your email first."** only after the right password: Supabase checks the password first, so a wrong one gets the generic message (integration-tested). It comes with **"Resend confirmation email"**, limited by Supabase.
  - **Password reset:** a link to the new `/reset-password`, which sits outside both guards because the link signs the student in. The form shows only after a reset link in this tab (`passwordRecovery`).
  - **Email change** goes through Auth, with links to both addresses. The profile email follows by trigger, and students can't write it directly (new migration). Sign-out is `scope: 'local'`.
- **`useAuth`** gets `loading` (the guards render nothing until the session is known), `userId` and `passwordRecovery`. The source watches the session through `authService.startAuth()` (from `main.tsx`).
  - **Stores reset:** `onAccountChange` clears `useCurrentStudent` and `useNotifications` on sign-out or when another account signs in. A load started for the old account is ignored.
- **Amends D-031:** in supabase mode the browser holds tokens. supabase-js keeps the access token (1 h) and the rotating refresh token in `localStorage['scholara-auth']`. Mitigations:
  1. A strict **Content-Security-Policy, sent as HTTP headers** by the hosting: no inline script except the theme script by hash, no `eval`, `connect-src` only the app and Supabase, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri`/`form-action 'self'`. Also nosniff, `Referrer-Policy: no-referrer`, HSTS. The exact headers are in ARCHITECTURE → "Security headers for the hosting" (a unit test keeps them in step with `scripts/securityHeaders.ts`).
  2. `vite preview` sends the same headers, so the whole e2e suite runs under the CSP.
  3. No third-party scripts, styles or fonts (D-052).
  4. React escapes all text, and the app has no `dangerouslySetInnerHTML`.
  5. Short-lived access tokens with refresh-token rotation; sign-out revokes the refresh token.
  6. Row-level security (D-054): a stolen token reaches only that student's rows, and only the public key is in the browser.
  7. Email-link tokens leave the address bar at once, and no referrer is sent.
- Raw Auth error messages are never shown: `AuthFailure` codes with fixed messages (`services/authErrors.ts`).
- **Email limits (429), added 2026-12-16:** sign-up and the password reset answer as if an email was sent (a limit would otherwise reveal that an address has an account); Resend shows "Please wait a minute before asking for another email." and waits 60 s. The local/CI stack uses test-friendly limits; the hosted defaults are listed in ARCHITECTURE → "Auth email limits".

**Why:** Supabase Auth gives confirmation, reset, rate limits and hashing without a server. Storing tokens in localStorage is supabase-js's design for a static SPA. httpOnly cookies need a server of our own (SSR or a proxy), which this app doesn't have. The CSP is the main defence against the one real risk, XSS reading the token.
**Alternatives considered:**
- Cookies through a small proxy server: more to run and secure; revisit for the launch (backend step 6).
- `sessionStorage`: every tab signs in separately, and tabs no longer follow each other.
- The PKCE flow: a confirmation link would only work in the browser that signed up.
- A `<meta>` CSP: ignores `frame-ancestors` and can't set the other headers.

## D-057: The demo seed is generated from the mock data, relative to when it runs (2026-12-15)
**Decision:** `supabase/seed.sql` is generated by `npm run db:seed` (`scripts/seed/`) from `src/data/mock`, never written by hand. The mock data is read at two frozen times (a Wednesday and the next Thursday, Asia/Amman) and every date is compared: one that moved a day is relative to today (`pg_temp.day_at`), one that didn't is relative to this week's Monday (`pg_temp.week_at`), one not on a whole minute is relative to the moment (`pg_temp.ago`). Mock ids become stable uuids (`md5('scholara-seed:' || id)`). The demo account is Lina, same email, password `scholara-demo-local` (local only; the seed is never run on the hosted project). A unit test fails while the file is stale; an integration test seeds at the frozen NOW and checks every value against the mock data at NOW.
**Why:** One source of demo data, so the supabase demo is the mock demo, and dates stay current like the mock's (`npm run db:reset` before a demo).
**Alternatives considered:** A hand-written seed with fixed dates (goes stale in a week, drifts from the mock). Swapping the date helpers for SQL markers while loading the mock (breaks the mock files that do date arithmetic). Reading the generator's output in the browser (no: the seed must be plain SQL for `supabase db reset`).

## D-056: Relations as nullable foreign-key columns; study progress gets a table (2026-12-15)
**Decision:** `RelatedItem` (a session's or notification's link) is one nullable column per type (`assignment_id`, `project_id`, `exam_id`, `material_id`, `task_id`) with a check that at most one is set and `on delete set null (column)`. Embedded objects read and written whole (a material's summary, analysis, study plan and estimate edit; a progress record's weekly history) are `jsonb`; milestones and chat messages are tables. `study_progress` (one row per course, key (user, course)) was added to the requested tables because the course pace and course cards need it.
**Why:** Real foreign keys: the database unlinks a deleted item itself (the mock's synchronous `unlinkSessionsFrom` becomes a rule), and a link can't point at another student's row.
**Alternatives considered:** A polymorphic `(related_type, related_id)` pair (no foreign key, so no unlinking and no ownership check). Deriving study progress from sessions now (changes what the pages show; a later decision).

## D-055: Deleting a course deletes what belongs to it (2026-12-15)
**Decision:** Cascade. Deleting a course deletes its class meetings, assignments, projects (and milestones), exams, materials, study tasks, study sessions, progress, notifications and course-specific calendar dates, graded work included; a conversation about it only loses its context. The confirmation (course management, a later part) lists what goes, with no Undo. Courses from Moodle can't be deleted (D-030; the next sync would bring them back): only their colour and class meetings can be changed.
**Why:** Removing a course the student added by mistake should be one step; the dialog makes the cost clear.
**Alternatives considered:** Blocking the delete while the course has items (a chore). Soft delete (every query and every policy must filter it: too complex for this project).

## D-054: Row-level security on every table; session status from completion only (2026-12-15)
**Decision:** Every table in `public` has `user_id uuid not null default auth.uid()` and RLS on, with four policies (select, insert, update, delete) allowing only `user_id = auth.uid()`; the anonymous role has no table rights. Children reference parents with (parent id, user_id) composite foreign keys, so a student can't point at another student's rows. D-030 (Moodle and graded items read-only, except the student's planning fields) is enforced by triggers for the student's requests. Study sessions store only `completed_at`: no completion means planned until the session ends, missed after, worked out when read (`sessionStatus` in `services/supabase/rows.ts`), exactly like the mock. Integration tests check every table with two students and the anonymous key, and fail if a table lacks RLS or its policies.
**Why:** The browser holds only the public key, so the database itself must refuse everything that isn't the student's own. A stored "planned" would stay planned forever once the session is past (wrong missed dots, course pace and "Plan for me").
**Alternatives considered:** Checks in the services only (anyone with the public key could skip them). Storing the status and a job that marks past sessions missed (another moving part, and wrong until it runs).

## D-053: Supabase as the backend, with two data sources chosen at build time (2026-12-15)
**Decision:** Supabase (Postgres, Auth, the REST API) replaces the mock services one by one. `VITE_DATA_SOURCE` = `mock` (default) or `supabase` picks the source at build time; each service keeps its signatures and picks its implementation with `IS_SUPABASE ? supabase… : mock…` (`services/dataSource.ts`; changed in part 2 from a `bySource()` helper, which kept both implementations in the bundle), so pages, features and stores don't change and mock mode (the tests, the Lina demo) keeps working. New dependencies: `@supabase/supabase-js` (runtime, only used in supabase mode) and the `supabase` CLI (dev: the local stack in Docker, migrations, the seed, generated types). Only the public key may reach the browser: `vite.config.ts` refuses to build or start with a service-role or secret key in any `VITE_` variable. Locally the stack runs on Colima (Docker Desktop and OrbStack don't support this Mac's macOS 13); CI runs it on GitHub's runners with no secrets.
**Why:** Auth, row-level security and a REST API without writing a server, which fits a graduation project. Build-time switching keeps the mock demo and the existing test suites unchanged.
**Alternatives considered:** A custom Node/Express API (more to build and secure). Firebase (no SQL, no row-level policies like Postgres'). Switching at run time (both implementations in every bundle, and a way to run the demo against real data by mistake).

## D-052: Inter is self-hosted (2026-12-15)
**Decision:** The Inter variable font (weights 400–700, latin and latin-ext subsets, from fonts.gstatic.com) is served from `public/fonts/`, with its licence (`OFL.txt`, SIL Open Font License 1.1). Two `@font-face` rules in `src/index.css` use `font-display: swap` and Google's `unicode-range`s; `index.html` preloads the latin file. The Google Fonts links are gone, and the e2e fixture now blocks every request that leaves the app (it used to answer the Google CSS with an empty stylesheet).
**Why:** The app no longer calls a third party on every page load (privacy, offline demos), and the tests no longer need a stub. One variable file per subset (48 KB and 85 KB) covers every weight the app uses.
**Alternatives considered:**
- `@fontsource-variable/inter` (rejected: a new dependency for two files).
- The system font stack only (rejected: changes the look).

## D-051: Planner deep links, and study sessions in search (2026-12-15)
**Decision:**
- **`/planner?week=YYYY-MM-DD`** (`PLANNER_WEEK_PARAM`, `plannerWeekPath(date)`) opens the week containing that day (its Monday). The param stays until another week is shown, then it is removed (`replace`). A value that isn't a real date (`parseWeekParam` → `'invalid'`) shows this week with the warning toast "That link's week isn't a valid date, so this week is shown."
- **`/planner?session=<id>`** (`PLANNER_SESSION_PARAM`, `sessionPath(id)`) opens that session's week and its details (on phones, its day is selected). Closing the details removes the param (`replace`). An unknown id shows this week and the toast "That study session couldn't be found."
- **Search group "Study sessions"**, between Assignments & exams and Important dates:
  - It searches sessions from the past 2 weeks and the next 4 (`SESSION_SEARCH_PAST_DAYS`, `SESSION_SEARCH_AHEAD_DAYS`), by title, course and the item the session studies.
  - Upcoming sessions come first (soonest first), then past ones (most recent first).
  - The meta line reads "CS301 · Thu 17 Dec, 19:00–20:30 · Planned".
  - A repeating session is one row, its next occurrence, with "· Repeats".
  - No "See all" (the planner has no search box).

**Why:**
- Search needed somewhere to open a session.
- The window keeps the group about current plans: old sessions would bury the useful ones.
- One row per series avoids ten identical results.

**Alternatives considered:**
- Reading `?week` only once (rejected: a search result for another week opened while on the planner must move the view).
- Keeping `?week` in sync on every week change (rejected: it would add a history entry or a URL change on every arrow click; it is a link format, not view state).

## D-050: Move, a form for moving one session (2026-12-15)
**Decision:** Session details have **Move** at every size:
- a Day select (today and the next 13 days) and a Start time select (15-minute steps; the length stays);
- "Choose a time later than now." for a start in the past.

It hands the new time to the same path as a drag, so it gets the same overlap dialog, the same toast and the same Undo. For an occurrence of a series, only that one moves, and it is marked as changed by the student (D-048).
**Why:**
- Phones have no week grid to drag on.
- Keyboard and screen-reader users had to open the whole Edit form just to move a session.

**Alternatives considered:** native date and time inputs (rejected: the selects keep the choice inside the rules, with no invalid values to explain).

## D-049: Touch drag on the week grid (from `md`) (2026-12-15)
**Decision:** `useCalendarDrag` accepts touch, still on Pointer Events with no library:
- A **long press of 400 ms** (`LONG_PRESS_MS`) on a block picks it up, then the finger moves it or, from the bottom edge, resizes it. Snapping, the overlap dialog, the toast and Undo are the same as with the mouse.
- A finger that moves more than 8 px before then is a swipe: the press is dropped and the page scrolls.
- A tap still opens the details.
- Scrolling is blocked only while a block is picked up. A non-passive `touchmove` listener on the document, added when the page mounts, calls `preventDefault` only then. It must exist before the finger lands, or the browser may already have committed to scrolling.
- The long-press context menu is suppressed during a press, and blocks are `pointer-coarse:select-none`.
- On coarse pointers, blocks at least 40 px tall show a visible resize grip (`pointer-coarse:` variants, 16 px tall area); shorter blocks resize in Edit.
- "To Schedule" items aren't dragged by touch: they have Schedule.

**Why:**
- On tablets, the grid was read-only.
- A long press is the usual touch pattern for picking things up.
- Blocking scrolling only after the hold keeps swipes working, which an always-on `touch-action: none` would break.

**Alternatives considered:**
- A drag library (rejected: the existing hook already does the maths).
- Drag immediately on touch (rejected: the grid couldn't be scrolled).

## D-048: Repeating study sessions are saved as occurrences (2026-12-15)
**Decision:** A repeating session is a set of ordinary `StudySession`s that share `repeat: { seriesId, rule, slot }`:
- The rule is `interval` (every week or every 2 weeks), `weekdays`, `until` and `skipNoClassDays`.
- The slot is the day the rule gave that occurrence.

`lib/sessionSeries.ts` holds the logic, and every function there is pure:
- **Expanding the rule (`expandSeries`).**
  - The interval counts from the first week.
  - Holidays and breaks are skipped by default, and the form says how many were skipped and why.
  - "Until" defaults to the calendar's classes end (else semester end, else 8 weeks) and goes up to one semester at most (semester end, else 16 weeks).
- **The texts:** `seriesText` ("Every Monday until 1 Feb"), `seriesSummaryText`, `seriesConflictLines` ("2 of 10 sessions overlap a class: Mon 4 Jan, Mon 11 Jan"). Overlaps never block; the button becomes "Create anyway".
- **This / This and following / All, as one batch.** Edits and deletes are computed as one `SessionBatch` (`put`, `remove`, `add`). `applyStudySessionBatch` in the service applies it at once and returns the opposite batch, which is the **Undo**. Every planner delete now offers Undo (single ones too).
- **The scope dialog.** Editing an occurrence asks for the scope with `SeriesScopeModal`; deleting asks inside the details' delete confirmation with `SeriesScopeChoice`. The default is "This session", which isn't offered when the rule changed.
- **"This and following"** starts a new series from that day, and the earlier ones end the day before.
- **"All"** remakes the upcoming planned occurrences from the series' first day. Completed and past occurrences keep their time and get the new details. A delete keeps completed occurrences ("1 completed session stays as your record.").
- **Changed by the student (`detached: true`).** An occurrence moved, resized or edited with "This session" (drag, Move, form) is marked as changed by the student. Series edits leave it alone: it keeps its own day, time and details, and its slot isn't refilled. It still belongs to the series (icon, rule, and "All" deletes include it unless completed). The dialog says so: "1 session you changed yourself keeps its own time."
- **Stopping a series:** "Doesn't repeat" isn't offered when editing an occurrence; the student deletes the following sessions instead.
- **Plan for me** counts occurrences like any session, with no changes.

**Why:**
- Each occurrence can be completed, missed, moved or linked on its own.
- Everything that reads sessions (summary, Overview, search, the generator) works unchanged.
- One batch API covers series edits, deletes and every Undo.

**Alternatives considered:**
- A stored rule expanded on read, with exceptions (rejected: every reader would have to expand it, and per-occurrence status would need an exception table).
- Overwriting occurrences the student changed on series edits (rejected by the project owner).

## D-047: Study times run 08:00–22:00, inside the planner's default view (2026-12-14)
**Decision:** The preferred study times (`STUDY_TIME_RANGES` in `lib/studyTimes.ts`) are now **morning 08–12, afternoon 12–17, evening 17–21, night 21–22**. They were 06–12 and 21–24. The Settings hints read from the same values. The generator still depends on the preferences only, never on the hours the planner happens to show.
**Why:**
- With morning at 06:00, "Plan for me" suggested 06:00–07:00 sessions, before the planner's default 07:00–22:00 view. With the mock data, 5 of This week's suggestions (30 until exams) were hidden behind the amber "outside the visible hours" notice.
- 08–22 fits that view, so no suggestion is hidden by default.
- The visible range is page state, so tying the plan to it would make the plan change when the student changes the view.

The "outside the visible hours" notice is now **neutral** (`bg-canvas`, `Info`, D-032 colour budget). It still appears for any session outside the view, e.g. a student's own 06:30 session. The overlap notices stay amber.
**Alternatives considered:**
- Clipping the plan to the visible hours (rejected, see above).
- Moving the planner's default view to 06:00 (rejected: one more hour of grid on every screen for a rare case).

## D-046: "Set up your semester" becomes a 4-step checklist (2026-12-14)
**Decision:** The Overview card (D-037) is now a checklist that stays until every step is done or the student chooses "Hide". It shows "N of 4 done", with neutral styling (done = a primary check, muted text; a screen-reader "(done)" / "(not done)").
- **Semester calendar imported:** follows from the data. Action: "Upload semester calendar".
- **Course materials added and estimated:** follows from the data, done when every course has at least one material with an estimate. Action: "Open Study Materials".
- **Study preferences checked:** done once the preferences are saved in Settings, or after "Looks good". "Review preferences" links to Settings → Study preferences.
- **Plan my study sessions:** done once any suggestion is accepted. "Plan for me" opens the planner with the dialog open (`/planner?plan=1`, `PLAN_FOR_ME_PATH`).

The steps the data can't show live on the student: `Student.setup?: { preferencesChecked?, planAccepted?, checklistHidden? }`, saved through `studentService.updateSemesterSetup`. `updateStudyPreferences` sets `preferencesChecked` itself.
**Why:** Plan for me only works well once the calendar, the estimates and the preferences are in place. One card that shows what is missing is calmer than four prompts. Recording the two "soft" steps on the student keeps them with the rest of the profile, ready for the backend.
**Alternatives considered:**
- Deriving "plan accepted" from `isAutoGenerated` sessions (rejected: the mock schedule already has some).
- Remembering "Hide" in `localStorage` like display flags (rejected: it is a setup state of the account, not a device preference).

## D-045: Plan for me: supply and placement: spread evenly, earliest deadline first (2026-12-14, amended 2026-12-14)
**Decision:** How `planStudy` (`lib/studyPlan.ts`) places the time:
- **Days:** the student's study days, from today to each target's readiness deadline. Holidays and breaks are study days (they only remove classes, D-039).
- **Hours:** inside the preferred times (touching ranges merge: afternoon + evening = 12:00–21:00), from now, on 15-minute steps. Classes (`lib/timetable`) and existing planned or completed sessions are taken out, with a **15 min gap** around each, and so are the run's own suggestions.
- **Daily target:** `dailyStudyHours` counts the sessions already on that day. For each session, the generator tries in this order:
  1. within the target, no material twice a day;
  2. the same material twice in a day;
  3. within the target in pieces: the **largest piece that fits** (15-minute steps, every piece at least 30 min), then the rest the same way. This replaced "two halves": a 90 min session cut into 45 + 45 couldn't use a day's last free hour.
  4. **only when the student chose "Allow longer days"** for this plan (amended, see below): a day **up to +50%** past the target, which gets a neutral "Longer day" badge.

  What still doesn't fit is a **shortfall** of that target.
- **Shortfalls and fixes (amended):**
  - **One summary:** "5 items need more time than fits (about 14 h)." (`PlanSummary.shortfallText`). Each item is one line, "MATH250 Homework 7: about 5 h short", shown only behind "Show details". Amber only on the line of an item due within 2 days, never red.
  - **Fixes (`StudyPlan.fixes`, `planFixes`):** when something is short, the plan **runs again** with each candidate and measures how much of the shortfall it covers:
    - each preferred time not used yet ("Also use afternoons");
    - each weekday that isn't a study day ("Also study on Fridays"; never offered when all 7 days are study days);
    - longer days ("Allow longer days (up to 4.5 h)"), until they are allowed.

    The best fix of each kind is kept when it covers at least 15 min. At most two are offered, the one covering most first, each with "This covers about 9 h".
  - **Applying a fix** runs the plan again with `PlanOptions` (`extraTimes`, `extraDays`, `longerDays`) for this plan only. Nothing is saved to Settings, and "Plan for me" from the header starts from the preferences again. "Change study preferences" (Settings → Study preferences) is always offered last.
- **Performance:** the day loads are running totals, each day's classes are computed once per run, and a piece never starts bigger than the most room left on any day. One mock plan with its fixes takes about 250 ms in the browser.
- **Sessions:** a target's need is split with `sessionSplit` (D-041): 30 min up to the longest session.
- **Placement (the even-spread rule):** targets go **earliest readiness first** (ties: course code, then key). Each target's sessions are **spread evenly over its days**: session *i* of *n* over *m* days aims for day ⌊(i + ½)·m / n⌋, so 4 sessions over 6 days land on days 0, 2, 3, 5. If that day can't take it, the nearest day is tried (one later, one earlier, two later…). An exam's **final review is placed first**, as late as possible on the latest day before readiness, and its material sessions are spread before it, so it is always the target's last session.
- **Within a day:** the free slot with the fewest neighbouring sessions of the same course (alternating courses), else the earliest.
- **Output:**
  - Titles: "CS301 midterm prep: Week 11: Dynamic Programming I", "Lab 6: Implementing a Min-Heap, part 2 of 3", "CS301 midterm: final review".
  - Each suggestion has a reason, e.g. "Final exams start ~1 Jan (dates TBA); covers all weeks; about 1 h left".
  - Ids are stable: `suggestion:<target key>:<n>`.
  - The same input always gives the same plan.
  - The horizon (this week / 14 days / until exams) **filters** the full plan, so a shorter horizon shows the start of the same plan, not a different one.
- `minutesOfDay` and `atMinutes` moved from `features/planner/plannerTime.ts` to `lib/dates.ts` (re-exported there) so the library can use them.
**Why:** Spreading keeps spacing between sessions of the same work and leaves room for surprises. Filling backwards from the deadline was rejected by the project owner because it bunches work into the last days. Earliest-deadline-first is simple to explain and to test. Splitting before stretching keeps the student's own daily target whenever possible.

**Why the amendment:** a review found the old shortfall cards stressful and the advice wrong.
- Six cards (two amber) each said "Add a study day or raise your daily target", while every day was already a study day.
- The automatic stretch also marked 12 of This week's 13 suggestions "Longer day".

The default plan now stays within the student's target. Each fix is measured, not guessed, so the panel only offers what helps. With the mock data the daily target is the real limit: afternoons help only after longer days are allowed, and the panel shows exactly that.
**Alternatives considered:**
- Backwards scheduling from each deadline (rejected, see above).
- An optimiser (linear programming or search): harder to explain and to test, and needs a library.
- Front-loading as early as possible (rejected: the first days fill up and later targets get nothing).
- Keeping the automatic stretch and dropping the "longer days" fix (rejected by the project owner: a calmer default, and the student decides on longer days).
- Fixes that combine several changes at once (rejected: their amounts would be hard to explain; after one fix the next one is measured again).

## D-044: Plan for me: demand rules (2026-12-14)
**Decision:** What each target still needs (`lib/studyPlan.ts`):
- **Targets:**
  - each course's midterm and final through `examWindow` (an exact exam wins over the calendar's period, D-037);
  - open assignments (not quizzes) and open projects.
  - Past, graded, submitted and completed items are ignored. **Quizzes are out for now.**
- **Readiness deadline:**
  - exams: the end of the day before the window starts (for a vague period, its earliest date);
  - assignments and projects: 1 day before due (2 days for High).
  - If that has passed: 2 h before the deadline; if that has passed too, the target is skipped.
- **Coverage:**
  - A midterm covers weeks 1 to the week before it; a final covers all weeks.
  - Materials without a week count only when the coverage runs to the last week (finals).
  - The student can set the weeks per exam: `Exam.coverage?: { fromWeek, toWeek? }`, via `examService.setExamCoverage`. It is allowed on Moodle exams too, because it is the student's planning input. It appears in the exam details' "Covers" row: "Weeks 1–11 (default) · Edit", with From / To week (or "The last week"), "All weeks" and "Reset to default".
  - A vague period uses the default for every course; a per-course override is in Next up.
- **Per material:** what is still needed comes from the effective estimate (D-041) and the time already studied (completed linked sessions):
  - never studied: × **1.0**;
  - studied but less than the estimate: what is left × **0.5**;
  - fully covered: the estimate × **0.25**;
  - each at least 30 min.
  - For a final, time planned before the midterm also counts as studied, so the final plans a review pass, not the material again.
- **Final review:** 1 / 1.5 / 2 h by weight (<20%, 20–35%, >35%; a period with no exam: 1.5 h), +30 min if any covered material is High.
- **Assignments and projects:**
  - estimate − completed linked time;
  - without an estimate: assignment Low 2 / Medium 4 / High 6 h, project 6 / 12 / 20 h;
  - a project with milestones counts only its open share: min(estimate × open / all, estimate − completed).
- **Already planned work counts:** planned sessions linked to the same item, ending by the readiness deadline, are subtracted. This includes accepted suggestions and earlier targets' suggestions in the same run, so running again never plans the same work twice.
**Why:** These are the rules the project owner set. They are explainable in one sentence per suggestion, and the reason text says which rule applied. Counting midterm prep as "studied" for the final follows the review factors instead of planning nothing (or everything) for the final.
**Alternatives considered:**
- A fixed number of review sessions per exam (rejected: ignores how much material there is).
- Asking the AI for a plan (rejected for now: not reproducible, and the backend doesn't exist yet).

## D-043: "Plan for me": rule-based suggestions the student reviews (2026-12-14, amended 2026-12-14)
**Decision:** The Study Planner gets "Plan for me" (secondary, Sparkles, next to Add session):
- **The dialog:** a horizon (This week / Next 2 weeks / Until exams), a live summary ("1 exam, 5 assignments, about 17 h", plus which finals have no date yet), and "Suggest sessions".
- **The generator:** `planStudy` in `lib/studyPlan.ts` is pure (no React or services, `now` passed in) and deterministic. Labelled "Suggested by Scholara", never "AI".
- **Suggestions live only in page state** (`usePlanReview`). Nothing is saved until accepted.
- **The week grid** shows them as ghost blocks laid out like study blocks: course code first, then the title and time, with a dashed primary outline, a small `Sparkles` in the corner and the course accent edge. *Amended:* the visible "Suggested" label is gone, because at about 75px columns it read "Suggeste…" and hid the course. "Suggested" stays in the accessible name and the tooltip. A block's accessible name is "Suggested: CS301 midterm prep: …, Thursday 17 December 18:00 to 19:30"; clicking one leads to its item in the list.
- **The review panel** sits above To Schedule (the side column stops being sticky while reviewing). It has one summary of what doesn't fit, with its fixes (D-045, amended), then one group per target, and each item's time, title, reason and Accept / Skip, plus "Accept all" and "Discard suggestions".
- **On phones**, the day agenda lists the day's suggestions with the same Accept / Skip.
- **Accepting** creates a normal planned session through the session service, with `isAutoGenerated: true` and the new `StudySession.reason`, and offers Undo. "Accept all" saves them together, with one Undo.
- **Session details** show "Suggested by Scholara: <reason>".
- **Running again** keeps accepted sessions (they are now real and counted, D-044) and replaces the suggestions not accepted.
- **Leaving** with suggestions not accepted asks "Leave without accepting the suggestions?" (the `useBlocker` + `beforeunload` pattern of the calendar import).
**Why:** The student stays in control: suggestions are explained, reversible and never added silently. Rules instead of AI keep the plan explainable and testable, and the backend can later replace `planStudy` without UI changes, because it returns plain data.
**Alternatives considered:**
- Saving suggestions as "draft" sessions (rejected: they would leak into the Overview and other pages, and need cleanup).
- A separate review page (rejected: the student needs to see the suggestions on the calendar).

## D-042: The demo study estimate: lengths read in the browser, a documented formula, tuned difficulty (2026-12-14)
**Decision:** Until the backend exists, `aiService.analyzeMaterial` makes a deterministic, honest estimate (`demo: true`, confidence never `high`):
- **Length, read for real where the browser can, with no library** (`lib/documentLength.ts`):
  - **PDF pages:** the page tree's `/Type /Pages … /Count N` (the largest, which handles incremental updates), also inside compressed object streams (inflated with the built-in `DecompressionStream`), else the number of `/Type /Page` objects.
  - **PowerPoint (.pptx) slides:** the `ppt/slides/slideN.xml` entries in the ZIP's file list (exact).
  - **Word (.docx) pages:** `<Pages>` in `docProps/app.xml`, as Word saved it. Ignored when missing, 0, or stale (more than 1,000 `<Words>` per page).
  - **Notes:** words ÷ 250.
  - **Fallback** (.ppt/.doc, damaged files, no file in this tab): the file size (100 KB per PDF page, 60 KB per slide, 25 KB per Word page) with confidence low and the reason "estimated from the file size". Without the file, a length found earlier (Moodle metadata) is kept.
  - **Links:** one sitting (30 min before difficulty), confidence low.
- **Formula** (`lib/materialEstimate.ts`, the one table):
  - Minutes per unit: slides 3, notes 4, reading 8, lab sheet 12, past exam 15.
  - Minutes = units × minutes per unit × (0.6 + 0.08 × difficulty), to 15 min, at least 15.
  - **Difficulty 1–10** = type base (notes 2, slides 3, reading / lab sheet / past exam 4) + 0.5 per course level above the first (CS301 → +1, MATH250 → +0.5, up to +1.5) + 3 for one hard topic in the title + −1 for a descriptive topic, rounded and kept within 1–10.
  - **Hard topics:** proofs, theorems, induction, recursion, dynamic programming, NP-completeness, eigenvalues, normalization/BCNF, concurrency/deadlocks, integrals, differential equations, big-O.
  - **Descriptive topics:** introduction, overview, summary/cheat sheet, requirements, UML.
  - **Bands:** Low 1–3, Medium 4–6, High 7–10.
- **Mock materials** get realistic structure (`MOCK_STRUCTURE`: pages/slides, sections, topics) and their analysis comes from the same formula.
- **Final distribution of the 12 mock materials (pinned by a unit test):** **3 Low** (cheat sheet 2, Requirements 3, UML 3), **6 Medium** (Heaps 4, Functional Dependencies 4, Routing 4, Practice midterm 5, Wireshark lab 5, Vector Spaces reading 5), **3 High** (Dynamic Programming 7, Normalization/BCNF 7, Eigenvalues 7). Estimated times: 15 min to ~4 h.
**Why:** The first draft (slides 4, +1 per level, +1 per keyword) put most 300-level slides at 7 = High, which would make "High" meaningless and undo the calm design (D-032). With the smaller level step and one flat bonus, level alone never reaches High: High needs a genuinely hard topic. Generic words ("algorithm", "matrix", "routing") match almost everything in their courses and were dropped. Reading real lengths shows the flow working on the student's own files without a server, and the demo says openly what it did (D-024, D-038).
**Alternatives considered:**
- A PDF library such as pdf.js (rejected: about 1 MB for a page count).
- Size-only estimates for every file (rejected: PowerPoint and Word store their counts, and reading them takes a few lines).
- Several keyword bonuses adding up (rejected: titles with two hard words jumped to 9–10).
- A random or LLM-free "difficulty" per material in the mock (rejected: not explainable, and the reasons must match the numbers).

## D-041: Study estimates stored per material, with the student's edit on top (2026-12-14)
**Decision:** Planning phase 2.
- **Stored data:** every `CourseMaterial` can carry an `analysis: MaterialAnalysis`, stored as data for phase 3: chapters?, sections?, pages?/slides?, topics?, `difficulty` 1–10, `complexity`, `estimatedMinutes` (time for an average student to *understand* it), 2–4 `reasons`, `confidence`, `analyzedAt`, `demo`.
- **Both scores, with separate roles:** `difficulty` is the fine score phase 3 can weigh. `complexity` is the three levels the student sees and is always derived from difficulty by fixed bands, so they can't disagree.
- **The student's edit:** a separate `estimateOverride` (complexity?, estimatedMinutes?, chapters?, `editedAt`). It survives "Re-estimate" and is cleared by "Reset to estimate". The student edits complexity, not the 1–10 score; the effective difficulty is the analysis's score if still in the chosen band, else the band's middle (2/5/8).
- **One helper:** `lib/materialEstimate.ts` (`effectiveEstimate`, `plannedMinutes`, `courseWorkload`, `sessionSplit`, `formatEstimate`) is used by the list, details, Course Details, the planner, search and phase 3, so they always agree.
- **To Schedule stays in sync by not copying:** `MaterialStudyPlan.estimatedMinutes` and `MaterialStudyPlan.complexity` are optional. Absent means "follow the material's estimate", so an edited estimate updates the planner at once. A time the student chose in "Add to Study Planner" (the default option is "Same as the study estimate") is theirs and is kept. *Breaking (internal):* readers of `studyPlan.estimatedMinutes` now use `plannedMinutes()`. In the mock, 5 of 6 plans follow the estimate; the practice midterm keeps its own 2 h.
- **Session length (materials only):** the planned time is split by the student's longest session (`sessionSplit`: "About 3 h: plan 2 sessions of 1.5 h", shown in "Add to Study Planner" and as the session form's hint), and a new session starts at one part. Other items keep their rule (estimate capped at 2 h); phase 3 will apply the preference to everything it schedules.
- **When it runs:** right after a material is added (the row shows "Estimating study time…") and after an edit (title or note text change the estimate); "Re-estimate" in the details. Leaving the page or a newer run aborts it. A failure shows "No estimate yet" and an "Estimate" button.
- **Where it shows:**
  - Study Materials rows: the meter, "~2.5 h", "N chapters" when more than one, "Edited". The row height stays at 1188px and wider, because "Added …" hides when the list is under 48rem (a container query).
  - The details' "Study estimate" section.
  - Course Details: the workload header and the row estimates.
  - The To Schedule items.
  - Search results' meta line.
- **Times:** shown as "~2.5 h" and read as "about 2 and a half hours".
- **Exam coverage** (which materials a midterm or final covers) is left to phase 3. The data is already there (`week` on materials, exam dates → teaching weeks).
**Why:** Phase 3 needs numbers, not just labels. Keeping the AI's result and the student's correction apart keeps both explainable ("The estimate was 2 h") and lets a re-estimate improve the AI part without losing the student's word.
**Alternatives considered:**
- Only a 1–10 score (rejected: students judge three levels more easily, and the UI's calm meter is built on three).
- Only three levels (rejected: phase 3 wants finer weighting).
- Copying the estimate into `studyPlan` (rejected: it goes stale when the estimate is edited).
- Overwriting the analysis with the student's values (rejected: "Reset" and "the estimate was …" would be impossible).

## D-040: Tests in the repository: Vitest + Playwright, frozen clock (2026-12-13)
**Decision:** All tests live in `tests/` and run with two new dev dependencies: **Vitest** (`tests/unit/`, pure logic, Node environment) and **@playwright/test** (`tests/e2e/`, Chromium only, against the production build served by `vite preview`, which Playwright starts itself on 127.0.0.1:4317). Scripts: `test`, `test:unit`, `test:e2e`, `test:e2e:ui`, `test:smoke` (tests tagged `@smoke`). Rules:
- **Frozen clock:** e2e pages get `page.clock.setFixedTime` (default Wed 9 Dec 2026 09:00, `timezoneId` Asia/Amman); unit tests pass `now` explicitly and fake only `Date` (the mock data is relative to "now"). Expected dates are computed (`tests/dates.ts`), and `TEST_NOW` reruns everything at another date.
- **No fixed sleeps, no network** (Google Fonts gets an empty stylesheet, other external requests are aborted), **no console errors or warnings** (an auto fixture fails the test), role and label locators.
- **Nothing in the bundle:** `src/` never imports from `tests/`, and `src/index.css` has `@source not` for `tests/` and the two test configs, because Tailwind v4 scans every project file and otherwise added classes that only appear in test code (a pulse animation, a numeric-font utility) to the production CSS. Docs are scanned too, so they shouldn't name unused utility classes either. The build output is byte-identical to the build before the tests were added.
- **Browser:** locally the installed Google Chrome (`channel: 'chrome'`), because Playwright 1.66's Chromium doesn't support macOS 13; CI uses Playwright's Chromium. `PW_CHANNEL` overrides. Local workers = 50% of the cores (on the 4-thread development laptop, 2 workers ran faster than 4).
- **CI:** `.github/workflows/test.yml` runs `npm ci`, lint, unit tests and the smoke tests on every push to `main`.
**Why:** The earlier checks were ad-hoc scripts in a temporary folder; they were partly lost when it was cleared, weren't versioned with the code and depended on the real date. Vitest reuses the Vite config (the `@/` alias) with no extra setup, and Playwright's fixtures, clock API and auto-waiting replace the hand-written Chrome driver and its sleeps. Testing the production build catches build-only problems (code splitting, lazy routes).
**Alternatives considered:** Jest (needs its own TypeScript/alias setup), Cypress (heavier; clock control and multi-tab less direct), Testing Library component tests (another dependency; the pure logic is covered by unit tests and the UI by real browser flows), keeping the scratch scripts (not versioned, date-bound).

## D-039: The class timetable and semester dates in the Study Planner (2026-12-12)
**Decision:** The planner shows what the semester calendar and the course timetable already know, read-only:
- **Dates strip:** the week's academic dates as bands above the time grid (`AllDayStrip`, the same `EventBand` as `/calendar`). A band opens a read-only dialog (`AcademicEventModal`, "From your semester calendar") with "Open in Semester calendar" (`/calendar?event=<id>`); editing stays on that page. Holiday and break days get the `bg-hatch` overlay over the whole column.
- **Classes:** `Course.meetings` drawn as faint blocks behind the sessions (`ClassBlock`: dashed `line-strong` border, canvas fill, accent edge, `aria-hidden` + `pointer-events-none`, so clicks still create a session there; each column has a screen-reader list "Classes on Monday: …"). Rules in `lib/timetable.ts`: no classes on holidays/breaks, before "Classes start" or after "Classes end"; **without a calendar, classes run every week**.
- **"Show classes"** (toolbar and phone agenda, `aria-pressed`, on by default) is remembered in `localStorage['scholara-planner-classes']` through the new **`hooks/useStoredFlag.ts`** (try/catch; only a non-default value is stored). `useAssistantPanel` now uses the same hook with its old values (`shown`/`hidden`), no behaviour change.
- **Overlaps with classes** are warnings, never blocked (like sessions, D-022): the form's live warning ("This time overlaps a class", "Save anyway"), the drag dialog ("This overlaps a class" → "Schedule anyway"; "another session and a class" → "Keep both"), the details dialog, and the warning ring + "Overlaps a class" in the block's name. A notice counts them ("1 session this week overlaps a class."). Warnings are computed **even while classes are hidden** (the notice then says "Turn on Show classes to see them.").
- **Phones:** the day agenda lists the day's dates (buttons ≥ 44px, open the same dialog) and classes above its sessions.
**Why:** Students plan around their classes and holidays; showing them stops plans that can't happen, without making the planner a second calendar editor. Faint, non-interactive blocks keep the grid usable for sessions. Hiding classes is a display choice, so it must not hide a real clash.
**Alternatives considered:** Blocking drops on classes (rejected: students sometimes skip or study during a class; the existing overlap rule warns). Making class blocks clickable (rejected: they would steal clicks meant for creating sessions, and there is nothing to edit). Separate toggles for dates and classes (rejected: dates are few and always useful).

## D-038: The AI service boundary for reading calendars (2026-12-12)
**Decision:** Reading an uploaded calendar goes through one function, `extractAcademicCalendar(input, { signal, referenceDate, teachingWeekStart? })` in `services/aiService.ts`, which returns `{ events: ExtractedAcademicEvent[], warnings, demo }`. Each event carries `confidence`, `originalText` and an optional `warning` so the review can say what to check. The student always checks and saves the dates on a dedicated route (`/calendar/import`); nothing is saved by the extraction. Until a backend exists: calendar files (`.ics`) and pasted text are **really parsed in the browser** without a library (`lib/calendarParsing.ts`: unfolded lines, all-day `DTEND` exclusive, repeating events added once with a warning; text formats "15 Dec 2026", "Dec 15", "15/12/2026", ISO, ranges, "Week 8" (counted from the text's own exact "Classes start", else "Semester starts", else the student's current week; fix 2026-12-14), month only; start/end wording for the semester and classes includes begins/begin/opens/commences/"first day of" and ends/closes/"last day of", up to 3 words apart ("Fall Semester 2026 begins"), after the more specific rules ("Last day to withdraw" stays a withdrawal deadline); a year that isn't written is the first occurrence from 3 months before today); PDF, Word and photos return a **sample** calendar after ~1.2 s, marked `demo: true`, and the review says so. The planned backend contract (`POST /ai/calendar-extract`: text extraction/OCR, an LLM constrained to a JSON schema that never invents exact dates from a month, validation; the API key on the server) is written in the service's comment.
**Why:** The review screen and the data model can be finished and tested now, and swapping in the real backend changes only the service. Parsing `.ics` and text for real shows the flow working on the student's own data where that is possible without a server. Saying "Demo" openly is the same rule as the AI Assistant (D-024): never pretend to read a file.
**Alternatives considered:** A modal instead of a route (rejected: the review can list 10–20 editable dates, and a route gives Back, a leave warning and room on phones). A parsing library such as `ical.js` or `chrono-node` (rejected for now: the needed subset is small, and every dependency needs a reason). Calling an AI provider from the browser (rejected: the key would be public).

## D-037: Semester calendar data model and date precision (2026-12-12)
**Decision:** A new `AcademicCalendar` (`semester`, `uploadedAt?`, `fileName?`, `events`) of `AcademicEvent`s, read and written only through `academicCalendarService.ts`. The app starts **without** a calendar.
- **Dates are date-only strings** (`"YYYY-MM-DD"`), `end` inclusive and absent for one day, so time zones can't move a holiday to the day before.
- **`precision`:** `day`, `range`, `week` (a teaching week, Monday–Sunday) or `month` (1st to last day). Week and month mean the real dates are still to be announced; they are drawn as dashed bands with "(dates TBA)" and counted down approximately ("starts in ~3 weeks").
- **Earliest-date rule:** a period's `start` is its earliest possible date (`earliestDate`). Preparation for a midterm or final period must be finished before it, even when only the month is known. An exact `Exam` for a course overrides the vague period for that course (`examWindow`); the other courses plan for the period's start.
- **Teaching weeks:** week 1 starts on the Monday of "Classes start" (else "Semester starts"); without one it follows the student's `currentWeek`.
- **Categories:** 13 fixed ones (semester/classes start and end, holiday, break, registration, add/drop, withdrawal deadline, midterm/final period, exam day, other), each with a label and icon. Holidays and breaks are "no classes" days (neutral hatching, no status colour).
- **The sample** (demo extraction) is built relative to today like the other mock data: the midterm period is the month of the first midterm (December, in progress); the **final exams period is vague**, the month of the finals ("Final exams: January (dates TBA)", confidence medium, "Only the month is given"), or the finals' week if they span two months. MATH250, CS360 and CS340 have exact finals that override it; CS301 and CS315 fall under it. No course-specific dates (those come from Moodle).
- **Page:** `/calendar` ("Semester calendar" in Workspace after Study Planner, `CalendarRange` icon): own month grid with bands (max 3 lanes), Coming up and All dates beside it from `xl` (under it below), details/edit/delete/add dialogs, `?event=<id>` deep link. Phones get a dot grid whose days list their dates.
- **Across the app (step 3):** the Overview shows a "Set up your semester" card while there is no calendar, marks dates on the week timeline on their **start** day only (a running period would otherwise fill every day), and its Next exam card falls back to the next exam period when no exact exam is ahead (`nextExamPeriod`). Search gets an "Important dates" group (opens `?event=`). Settings gets a "Semester calendar" section (`#settings-calendar`) with Replace and Remove.
**Why:** The project owner asked for the semester's important dates to drive later planning phases. Precision is the honest model for university calendars that often say only "Midterms: November"; planning for the earliest date is the safe choice. Date-only strings match what calendars publish.
**Alternatives considered:** ISO date-times (rejected: a time zone change can show a holiday on the wrong day). Storing vague periods as a single date (rejected: hides that the date is unknown). Treating a vague period as an exact range (rejected: plans would assume the exam is anywhere in the month and could start too late). A calendar library for the month grid (rejected: the grid is small and must match the design tokens).

## D-036: Week bars as outline + fill, and a bigger AI Assistant chat (2026-12-12)
**Decision:** Two changes approved by the project owner.
- **Overview "This week" bars:** each bar is one outlined box as tall as the day's scheduled hours (completed + planned + missed), filled from the bottom up to the hours done. The outline is **solid** for every day: at 4–48px tall and 12–16px wide, dashes look noisy, and dashed meant "still planned" before. A past day keeps its empty part (the missed time), with the existing amber dot as the only missed signal. The scale is the busiest day's total, missed included (`TimelineDay.totalHours`, `maxDayHours`). The screen-reader sentence follows: "X of Y hours done, N hours missed / still planned".
- **AI Assistant chat:**
  - `h-chat` has no upper limit any more.
  - From `xl` the side panel has a fixed 20rem, and a remembered "Hide panel" toggle (`localStorage`, like the theme) gives the chat the full width. The toggle exists only from `xl`: below it the panel sits under the chat and takes no chat space, and the header's jump links already lead to it.
  - Less chrome inside the card: a one-line demo notice with "Details"; the study tools in one row (sideways-scrolling with edge fades on phones), with the disabled tools' reason as their title and accessible description instead of a helper line; the keyboard hint beside the tools, visually hidden on phones and short windows but still the textarea's description; a compact welcome screen.
  - `PageHeader compact`: on phones and short windows the header is visually hidden (the h1 stays for screen readers), and "New conversation" moves into the chat header as an icon button. This frees a 56–88px row; the top bar already names the page.
  - Messages are at most 80% of the chat width, capped at `max-w-prose`. The textarea grows to 6 lines, then scrolls.
  - Message area: 160 → 290px at 1188×593 and 1265×593, 427 → 525px at 1440×900 (the full table is in PROGRESS).

**Why:** The bars didn't show what was planned for days that had ended. At 1188×593 the chat left only about 160px for messages, because the cap, the page header and the card's chrome took the rest.
**Alternatives considered:** dashed outline (rejected, see above); colouring the empty part amber (two signals for one fact); a panel toggle below `xl` (nothing to gain); keeping the page header on short windows (the 593px sizes would stay below 280px); a new smaller button size for the tools (`sm` buttons fit in one row, and no shared component had to change).

## D-035: Feature boundaries, route-level code splitting and conversation links (2026-12-11)
**Decision:** A cleanup approved by the project owner, in four parts:
- **Feature boundaries:** `features/X` may import from `lib/`, `components/`, `hooks/`, `services/`, `types/`, `data/` and `routes/`, not from `features/Y`. Helpers and selectors that several pages used moved to `src/lib/`: `labels.ts`, `courses.ts`, `courseWeek.ts`, `sessions.ts`, `assessments.ts`, `materials.ts`, `validation.ts`, and `toDateInputValue` in `dates.ts`. Shared UI moved to `components/course/` (`CourseLabel`, `PaceStatusTag`) and `components/notifications/` (`NotificationAction`, `notificationStyle`; the Overview reminders card uses them). `settingsSections.ts` moved to `routes/`, because search links to the sections. Search now imports only from `lib/`. `DURATION_OPTIONS` and the session length limits moved to `lib/sessions.ts`, so no feature imports another. Three documented places remain where the shell or router composes a feature (ARCHITECTURE → Feature boundaries): the top bar hosting search, the profile menu's sign-out marker, and the router composing the auth guards.
- **Code splitting:** each page except the Overview and the 404 page loads with React Router's `lazy` route property (`routes/lazyPages.ts`). The Overview stays in the main chunk because every sign-in lands there, so splitting it would only add a second request to the most common first load. Lazy routes sit in pathless "page slot" routes with `hydrateFallbackElement: <PageLoading />`. On a cold load the shell renders at once and the content area stays blank until the page arrives; the page then shows its own skeleton. `hydrateFallbackElement: null` was tried and rejected: React Router treats it as missing, logs a warning, and the shell did not appear while the page loaded. During in-app navigation the current page stays until the next one has loaded, so no spinner is shown. Chunks are preloaded when a sidebar link is hovered or focused, and when a search result becomes the active option.
- **Conversation links:** the open AI Assistant conversation is the `?conversation=` param (`conversationPath(id)`). History, "New conversation" and deleting the open conversation change it with `replace`. An unknown ID shows the welcome screen and the warning toast "This conversation is no longer available.". Conversations already lived in `conversationService`, so search reads them through `getConversations()` and no new store was needed. Search shows a **Conversations** group between Materials and Pages & settings. It matches titles, course, material and message text with the shared rule; ties are broken by the most recent conversation.
- **Tidy-ups:** `PlaceholderPage` and the unused `MaterialKind` type were deleted. Exports that nothing outside their file used are now module-private.

**Why:** The bundle had passed 500 kB (665 kB, one chunk). Imports between features made it unclear where shared logic lived, and five pages reached into other features' selectors. Conversations were the last item that couldn't be opened by a link.
**Alternatives considered:** `React.lazy` + `<Suspense>` (a second loading mechanism next to the data router, and a Suspense boundary would replace the old page with a fallback during navigation); `manualChunks` vendor splitting only (keeps every page in the first load); a spinner fallback (flashes on fast connections); keeping `DURATION_OPTIONS` in the planner's session form as an exception (it is just a constant, so moving it was simpler than documenting the exception).

## D-034: Layout fixes for short laptop windows and phones (2026-12-11)
**Decision:** Targeted layout changes, approved by the project owner, so the app works at 1265×593 and 1188×593 (short laptop windows), 1024–1440 and on phones (375/360):
- **`short:` height variant** (`@custom-variant short (@media (max-height: 40rem))` in `index.css`): compacts the sidebar on windows ≤ 640px tall (tighter nav spacing, 36px items, one-line semester card "Fall 2026 · Week 11" with the real week from the student record). Every item including Settings fits down to ~530px tall; below that the nav scrolls with a bottom fade shown only while there is more (`useHasMoreBelow`). The logo, its image and its 112px header were not touched. The semester card stays **pinned** (compact), not scrolled away.
- **AI Assistant chat height:** new `h-chat` utility, `clamp(min, 100dvh − offset, max)`. Offsets per layout size were **measured**, not estimated. The floor is 26rem, or 22rem on short windows; the max is the old fixed height (40rem, 43rem from `xl`). `PageHeader` gained `compact`: on phones and short windows the description is visually hidden (still read by screen readers) and the gap under the header shrinks. Composer bottom edge vs. window height: 852/900 at 1440×900, 553/593 at 1265×593 and 1188×593, 776/812 at 375×812, 641/667 at 375×667. `useKeepFocusedInView` scrolls the composer back into view when the on-screen keyboard shrinks the window.
- **`dock` breakpoint** (74rem = 1184px, a custom Tailwind breakpoint rather than a container query): from there the To Schedule panel sits beside the calendar at a **fixed width**: 17rem (272px) up to `xl`, 20rem (320px) from `xl`, with a 16px gap below `xl`. With the old 7/3 split or a 320px panel the day columns would be ~67px at 1188. Measured columns: 74.0px at 1184, 74.6 at 1188, 85.6 at 1265, 79.7 at 1280, 102.6 at 1440. The grid's sideways-scroll floor went from `min-w-160` to `min-w-140` (56px gutter + 7 × 72px). Calendar blocks keep the course code whole: the code no longer truncates, the time and status icons give way first, and the block's inner padding went from 6px to 4px (MATH250 needed 2px more at 74px).
- **1024–1183px: the panel stays under the calendar** (as before), not a side sheet. A sheet would cover the calendar it drops onto, so dragging from it would need it to close mid-drag.
- **Phones (below `md`): day agenda** (`DayAgenda`): day chips (today marked, dot when the day has sessions) and the selected day's sessions as cards in time order (tap → `SessionDetailsModal`). An empty day shows `EmptyState` + "Add session", prefilled with that day; on phones the page's Add session and the panel's schedule button also use the selected day. There is no drag and drop on phones; touch drags were already ignored. Pure helpers in `plannerSelectors.ts`: `selectAgendaDays`, `sessionsOnDay`, `agendaDay`.
- **Planner page overflow at 375px fixed (root cause):** the sr-only "(today)" in the week grid's day header is absolutely positioned and had no positioned ancestor inside the sideways scroller, so it escaped the scroller's clipping and widened the page by however far today's column sat past the screen edge. That was 2px on a Wednesday and 81px on a Friday, which is why the overflow depended on the date. The scroller is now `relative` (and phones show the agenda instead).
- **Overview:** Next exam's "Then: …" follows the details (`mt-4`) instead of being pushed to the bottom; the card still matches Today's plan's height, with the spare room below. The WeekTimeline missed-session dot sits just right of the date at every width.
**Why:** At 593px tall the sidebar cut off Settings, the chat composer started 215px below the fold, and at 1188 the docked layout didn't apply (the panel sat below the calendar). Phones got a sideways-scrolling week grid with ~43px days.
**Alternatives considered:** A container query for docking (needs a container wrapper and a second way of writing breakpoints; the docking depends on the whole viewport anyway). A side sheet at 1024–1183 (breaks drag from the panel). Scrolling the semester card away (hides useful context even on windows where it fits). A `useMediaQuery` hook for the agenda (CSS `md:hidden` does it; the one click handler reads `matchMedia` at click time).

## D-033: Overview redesign: one focus, one picture of the week, less reading (2026-12-10)
**Decision:** The Overview keeps the same data and features but is reorganised (approved by the project owner):
- **Order:** greeting → **focus card** (only while something is overdue) → **This week** timeline → Today's plan + Next exam → **Course pace** → **Latest reminders** (only while something is unread).
- **What moved where:** overdue work moved from a red deadline line in the course rows to one amber focus card (oldest item, "Open", "Mark as submitted" with Undo, "+N more overdue" → `/assignments?tab=overdue`). Per-course deadlines moved to the timeline (markers per day). "This week by course" became the compact "Course pace" (top 3 at risk, expand in place, no deadline line). Reminders shrank to the 3 newest unread, without overdue alerts (the focus card already shows them; they stay red in the bell).
- **Mark as submitted** uses the existing status services through a new optimistic `setTaskStatus` in `useOverviewData`, marks the item's unread "overdue" notification read (the bell count drops), and Undo restores both (new `markNotificationAsUnread`). The toast reuses `Toast` + `useToast` with an Undo action, like the planner.
- **Shared top-bar popover store** (`hooks/useTopbarPopover.ts`, `useSyncExternalStore` like `useAuth`/`useTheme`): the open popover moved out of `Topbar`'s local state so the reminders card's "N more in notifications" can open the bell panel. The bell moves focus to itself when opened from elsewhere.
- **Late-evening wording:** from 20:00 "Start today" reads "Start tomorrow" (`paceStatusLabel`, label only). It is computed once in `selectCourseWeek` (`statusLabel`, `sessionDay`), so the Overview, My Courses and Course Details always agree.
- **Subtitle** follows today's progress ("1 of 2 study sessions done, about 1 hour to go.", "You finished both study sessions today.").
- Charts are plain SVG/CSS (`WeekTimeline`, `ProgressRing`); no new dependency. `ProgressBar` gained `size="sm"`; `buttonClasses()` lets a `Link` look like a button.
**Why:** The old page was 2.1 screens at 1440×900 (3.2 at 1265×593) and answered "what now?" only after reading every card. Now: 1.65 screens (2.5 at 1265×593, 2.6 on phones), no red on the Overview, and amber only for the focus card, "Start today" and missed-session dots. The ~1.3-screen target wasn't reached because Today's plan keeps its "Coming up" rows unchanged (as requested).
**Alternatives considered:** Course pace in the right column (leaves a gap under the shorter Today's plan); a chart library for the timeline (a dependency for 7 bars); deriving notifications from assignment status (a data-model change; marking the related alert read is enough for the mock); amber deadline markers for today/tomorrow (kept course accents so amber stays rare).

## D-032: Calmer screens: a colour budget, neutral complexity, softer pace status (2026-12-09)
**Decision:** Status colours are now rationed so they keep their meaning (approved by the project owner).
- **Colour budget:** red = overdue, form errors, destructive actions, failed saves. Amber = anything due today or tomorrow (exams included), missed sessions, "Start today". Green = completed/submitted/graded and success toasts. Everything else neutral. One signal per fact: overdue rows keep their red countdown and drop the red "Overdue" badge.
- **One countdown rule** (`countdownTone` in `lib/academics.ts`): overdue → danger, today/tomorrow → warning, else none. Replaces the per-component "within 3 days" checks (`isDueSoon` in rows, `URGENT_WITHIN_DAYS`).
- **Complexity is information, not a warning:** `COMPLEXITY_TONE` (green/amber/red badges) removed; new neutral `ComplexityMeter` (three bars + text). Priority shows only when High, as a neutral badge with a `Flag`.
- **Pace status:** labels On track / Needs time / Start today (were On track / Behind / At risk), one `PACE_STATUS_TONE` map and one `PaceStatusTag` component for Overview, My Courses and Course Details; progress bars always navy. No status before 25% of the week unless something is due today or tomorrow (or overdue), and a gap under **0.5 h** counts as on track, so Monday morning isn't a wall of warnings. Course Details explains the status in a sentence and lists an overdue item first under "Next deadline".
- **Neutral extras:** Planner "Remaining" tile, the "Scheduled" badges (To Schedule panel, Materials) and the deadline-reminder notification tile. Reminder tiles stay neutral instead of following the countdown, because notifications carry no due date. Summary tiles are tinted only while their count is above 0.
- **Overview subtitle** (`buildOverviewSubtitle`): sessions today plus "Nothing overdue…" or "Two things need your attention."; counts one to ten spelled out (`spellCount`).
- **Light contrast:** `ink-muted` `#687282` → `#646E7E`, `success` `#2F7D5B` → `#2C7757` (light only). Every pair that was just under 4.5:1 (success badges, muted text on `primary-50`, status soft backgrounds and course tints) now passes; dark values unchanged.
**Why:** Before the change, Assignments showed 8 red and 12 amber elements at once (Overview 7 and 8), mostly for things that weren't urgent (medium complexity, "Behind" on a Monday). When everything is coloured, the overdue item no longer stands out. After: Assignments 3/3, Overview 2/3.
**Alternatives considered:** Keeping complexity colours but lighter (still reads as alarm); a pace status hidden until mid-week (hides real problems when something is due tomorrow); following the countdown on reminder tiles (would need a due date on notifications, a data-model change).

## D-031: Mock sign-in, sign-up and sign-out; only a session flag is stored (2026-12-09)
**Amended by D-058 (2026-12-15):** in supabase mode Supabase Auth replaces the planned cookie backend, and supabase-js keeps its tokens in localStorage with the CSP and other mitigations listed there. Mock mode is unchanged.
**Decision:** Explicitly requested as a **mock**, replacing CLAUDE.md's "no authentication" default for this feature only.
- **What it is:** `/login`, `/signup`, `/forgot-password` outside the app shell; every app route requires being signed in. A shared `useAuth` store (`useSyncExternalStore`, like `useTheme`) with `signed_in | signed_out`; only `localStorage['scholara-session'] = '1'` is persisted so a reload keeps the session during development. All calls go through `services/authService.ts`.
- **What it isn't:** no backend, no accounts, no tokens, no password storage or hashing, not security. Anyone can set the flag; it only decides which screen shows. Sign-in accepts the current mock student's email with any password of 8+ characters; sign-up renames the one mock student (courses and other mock data stay; the photo and preferred name are cleared); the password reset sends nothing.
- **Guard = two wrapper components** (`RequireAuth` around `AppLayout`, `RedirectIfSignedIn` as the layout route of the sign-in pages), not loaders: the state is synchronous, the components react at once to a change (incl. another tab), and they read clearly in the route tree. They do every auth redirect, so pages never navigate after signing in or out (no race between the store update and a page's `navigate`).
- **Redirect after sign-in:** `?redirect=` with the exact URL (path + search + hash), validated by `safeRedirectPath` (one leading `/`, not `//` or `/\`, no control characters, same origin after parsing, never a sign-in page) → otherwise the Overview. After an explicit "Sign out" the student goes to plain `/login`.
- **Privacy rules:** one generic sign-in error ("Email or password is incorrect."); the reset page shows the same confirmation for any email; forms are `method="post"` with `preventDefault`; passwords are never logged, stored or put in a URL; correct `autocomplete` values so password managers work.
- **Sign-up stays short** (name, email, password, terms): the welcome toast's "Complete your profile" leads to Settings → Profile for the university fields.
- **Sign out is a navigation** (added the same day): the profile menu navigates to `/login` with a sign-out state marker and only signs out on arrival, so Settings' "Leave without saving?" blocker protects unsaved changes exactly like any link (Stay = still signed in). Signing out first and redirecting afterwards would have dropped the edits silently.
- **Toasts across a navigation:** `queueToast()` in `hooks/useToast.ts` (one-shot, picked up by the next `useToast()`), because a toast action is a function and can't go into router history state.
**Why:** The app needed real sign-in/sign-up/sign-out screens and a protected shell for the demo, while the backend doesn't exist yet. Keeping everything behind `authService` + `useAuth` means a real backend (httpOnly session cookie + `GET /me`, see ARCHITECTURE → "Replacing the mock auth") replaces two files without touching the pages.
**Alternatives considered:** A loader with `redirect()` on the app routes (re-runs only on navigation, so a sign-out in another tab wouldn't be noticed until the next click, and it needs its own access to the store); `sessionStorage` (a new tab would start signed out, annoying in development); asking for university and student number on sign-up (duplicates Settings → Profile); persisting the signed-up profile (beyond "only the flag", and every other mock write is in memory too).
**Known limitation:** after signing up and reloading, the student is still signed in but the profile (and the sign-in email) go back to the demo values, like every other in-memory mock change.

## D-030: Students manage what they add; Moodle items stay read-only (2026-12-08)
**Superseded by D-066 (2026-12-17):** there is no LMS connection, so no item is read-only and there is no `source` field or badge; graded work can be edited too. Still valid: the add and edit form, and that deleting keeps study sessions, unlinked.

**Decision:**
- `Assignment`, `Project` and `Exam` get `source: ItemSource` (`'moodle' | 'student'`, in `types/common.ts`). All mock items are `'moodle'`; everything created in the app is `'student'`. Materials keep their own `MaterialSource`. `Project` also gets `estimatedHours` (0 = not set, like assignments).
- **Add form (replaces D-021 point 4):** `AssignmentFormModal` adds assignments (incl. an "Online quiz" with a due date), projects and **exams** ("In-class quiz", midterm, final). Assignments/projects ask for optional estimated hours (0.5–100, half-hour steps) and weight (0–100 %); empty = 0 = "not set", priority still follows complexity, `maxGrade` 100. Exams ask for date + start time, duration (30–180 min), optional location, topics (one per line) and weight; `maxGrade` 100; no status, complexity or priority.
- **Edit and delete** student items that aren't graded: `updateAssignment/Project/Exam` (details only; status keeps its own services) and `deleteAssignment/Project/Exam`. The services refuse Moodle and graded items (`findStudentItem`). The form's kind is locked while editing; an unchanged past date may stay, a changed date can't be in the past. Moodle items show "From Moodle. Only the status can be changed here."
- **Deleting keeps study sessions**, unlinked (title and type kept): one helper, `unlinkSessionsFrom(ref)` in `studySessionService`, used by every delete (assignments, projects, exams, materials, custom tasks). The confirm dialog says how many sessions stay.
- **Custom study tasks** can be edited (`updateStudyTask`) and deleted even when scheduled.
- **Exams stay date-driven** (D-021 point 2 unchanged): a student exam can be edited or deleted, but not marked completed.
- An "Added by you" neutral badge marks student items (Assignments list and details, Course Details, search meta).
**Why:** Students add work announced in class, so they must be able to fix and remove it, while Moodle stays the source of truth for synced items. An explicit `source` field is clearer than guessing from IDs and is what a backend will need. Keeping sessions avoids silently losing study time the student planned; they can delete sessions one by one in the planner.
**Alternatives considered:** Offering "also delete N sessions" in the confirm dialog (two actions in one dialog for little gain); comma-separated topics (topics often contain commas); letting students mark their own exams completed (would break the date-driven exam rule for little benefit).
**Replaces:** D-021 point 4 (exams can't be added; `weight`/`estimatedHours` always 0) and D-021's "Alternatives considered" note about optional fields for student-added items (the `source` field and project estimate are now part of the model).

## D-029: Top-bar search runs in the browser over the services; one shared matching rule (2026-12-08)
**Decision:**
- The top-bar search loads courses, assignments, projects, exams and materials **through the services** each time the field is focused and searches them in memory (`features/search/`), together with fixed entries for the sidebar pages and Settings sections. Results are grouped (Courses · Assignments & exams · Materials · Pages & settings), max 5 per group, with "See all N in …" for more.
- **One matching rule** in `lib/search.ts`, also used by the My Courses, Assignments and Study Materials search boxes: case-insensitive, accents ignored, every typed word must appear in the item's searchable text. Each kind's searchable text is defined once next to its selectors (`courseSearchText`: code, title, instructor; `assessmentSearchText`: title, type label, course code and title; `materialSearchText`: title, file name, type label, course code and title) and used by both the page and the dropdown, so "See all N" opens a page showing exactly N rows. This widened the Assignments search (it was title only) and the My Courses search (instructor added).
- **Ranking** within a group: query = the item's course code → title starts with the query → title contains it → matched elsewhere. Ties: enrollment order (courses), nearest date (assignments/exams), newest (materials). Queries under 2 characters only match course codes.
- `?q=` (`SEARCH_QUERY_PARAM`) opens those three pages with the search box filled and their tab/filters reset to All; it is read on load and on push/pop navigations, never written while typing.
- `lib/itemPath.ts` builds an item's URL for both notifications and search.
- Shortcut "/" and Ctrl/⌘+K, ignored while typing in a field or while a dialog or the menu drawer is open.
- Study sessions and AI conversations aren't searched yet: neither can be opened by a link (a `?conversation=` deep link is in Next up).
**Why:** With a few dozen mock records a client-side search is instant and needs no backend; going through the services keeps it working when they call a real API (a backend search endpoint could replace `useSearchIndex` later). One rule and one searchable text per kind keep the dropdown and the pages from disagreeing. Ranking by code and title start puts the obvious match first.
**Alternatives considered:** A fuzzy-search library (new dependency; typo tolerance isn't needed for codes and titles); keeping the pages' narrower searches ("See all" counts would not match); writing `?q=` while typing on the pages (extra history entries, not needed).

## D-028: Profile photo processed in the browser, applied on its own (2026-12-08)
**Decision:** The student can upload a profile photo in Settings → Profile. `lib/avatarImage.ts` checks it (JPG/PNG/WebP by extension **and** file signature, ≤ 5 MB), center-crops it to a square and resizes it to 256×256 on a canvas, then exports a data URL: WebP when the browser can encode it, otherwise JPEG 0.85 (the result is checked, because some Safari versions silently return PNG for WebP). `updateStudentAvatar` / `removeStudentAvatar` save it (mock: in memory) and the shared student store publishes it, so every `Avatar` updates at once. The photo applies immediately with a toast, as an exception to the Profile form's Save changes rule; removing asks for confirmation.
**Why:** A small square image (≈ 10–25 KB) is all the UI needs, and doing the work in the browser keeps the mock honest (nothing is uploaded) while giving a backend a ready-to-store file later. Checking the signature stops renamed files. Tying the photo to Save changes would be confusing: the preview already shows the new photo.
**Alternatives considered:** An image-cropping library (new dependency, not needed for a center crop); storing the original file (large, inconsistent shapes); always JPEG (bigger than WebP where WebP works).

## D-027: Notifications only in the bell panel; one shared notification store; deep-link params (2026-12-08)
**Decision:**
- The Notifications page is **removed** (`/notifications` shows the 404 page). Notifications are listed only in a dropdown panel under the top-bar bell; the Overview keeps its "Latest reminders and updates" card (without "View all").
- Clicking a notification marks it read and opens what it's about, using one helper (`lib/notificationTarget.ts`) for the panel and the Overview card. The **type is checked first**: `schedule_update` always opens the Study Planner (even with a `relatedTo`); then assignment/project/exam → Assignments details, material → Study Materials details, task → Study Planner, `new_material` with only a course → that course's materials. Others (study tips) only get marked read.
- A shared store (`hooks/useNotifications.ts`, same pattern as the student store) holds the notifications **and** the notification settings. The bell, the panel, the Overview card and Settings → Notifications all read and write through it, so reading a notification or switching a type off updates every place at once. Types switched off are hidden everywhere; overdue alerts always show.
- Deep-link params with constants in `paths.ts`: `?item=<id>` on Assignments and `?material=<id>` on Study Materials (works with `?course=`). The details open once data has loaded, whatever the tabs or filters; closing removes the param with `replace`; an unknown ID shows an auto-hiding warning toast.
**Why:** A full page duplicated what a dropdown does better for a handful of notifications, and the bell is reachable from every page. One store avoids three copies of the same data drifting apart. URL params make notification targets work from anywhere, survive a reload and keep Back sensible.
**Alternatives considered:** Keeping the page as "View all" (two places to maintain); passing the item via router state (lost on reload, not linkable); React Context for notifications (needs a provider and re-renders the shell).

## D-026: Settings: immediate vs. explicit saving, profile typed in by hand, shared Toast (2026-12-08)
**Decision:**
- **Save behaviour:** switches, the theme and single-choice selects (reminder lead days) apply immediately with a "Saved" toast, and go back to the old value if the save fails. Forms with several related fields (Profile, Study preferences) use **Save changes** (disabled until something changes) + ghost **Cancel** (restores the saved values). Field errors appear only after the first Save attempt. Leaving with unsaved changes asks first (`useBlocker` dialog; `beforeunload` for reloads).
- **Profile is entered by the student** for now (with an optional `preferredName` used in the greeting, profile menu and AI Assistant welcome). Later Moodle could fill it in.
- **Overdue alerts and in-app notifications are always on**, shown as disabled switches with the reason. Email is a stored preference only.
- `academicYear` is `1–6 | 'postgraduate'`. `studyDays` was added to `StudyPreferences` (default: all 7 days).
- **Moodle connection is a demo**: site address + username only. Scholara never asks for or stores a Moodle password (a real link would use Moodle's token/OAuth flow on a backend).
- The planner's toast was **extracted** to `components/ui/Toast.tsx` + `hooks/useToast.ts` and reused by Settings (the planner's Undo action still works).
- The current student is a **shared store** (`useCurrentStudent` + `setCurrentStudent`, `useSyncExternalStore`), so a saved name shows everywhere at once.
**Why:** Toggles that need a Save button feel broken, while half-typed forms that save on every keystroke would save invalid data. Showing errors only after a submit avoids shouting at students while they type. Locked options stay visible so it's clear they exist. A store was the smallest way to update the shell after a save without a state library.
**Alternatives considered:** One page-wide Save button (easy to miss changes in other sections); autosave everywhere (saves invalid intermediate values); Context for the student (would re-render the whole app shell and needs a provider); hiding overdue alerts (students wouldn't know they're on).

## D-025: Dark mode by redefining tokens, separate fill tokens, preference in localStorage (2026-12-08)
**Decision:**
- Dark mode **redefines the existing color tokens** inside `:root[data-theme='dark']` in `index.css`. Components don't use `dark:` classes (the variant exists for rare exceptions; none are used).
- New **fill tokens** (`primary-fill`, `danger-fill` + `-hover`/`-active`) for solid backgrounds with white text (buttons, avatar, badges, today pill, chat bubble). In dark mode `primary-600` becomes a light periwinkle **text** color, while fills stay a medium navy with white text. Also a `backdrop` token for modal/drawer backdrops.
- Preference `light | dark | system` (default `system`), stored in `localStorage` under `scholara-theme` (access wrapped in try/catch). An inline script in `index.html` applies it before the first paint (no flash); `color-scheme` matches the theme. `useTheme()` is a module store (`useSyncExternalStore`) that follows OS changes live and syncs across tabs.
**Why:** Swapping token values keeps every component unchanged and makes it impossible to forget a `dark:` class. One `primary-600` value can't be both readable text on a dark surface and a background for white text (it would need luminance ≥ 0.243 and ≤ 0.183 at once), hence the separate fill tokens. `localStorage` is the simplest persistence until there's a backend; the theme is a per-device choice anyway.
**Alternatives considered:** `dark:` classes in every component (hundreds of edits, easy to miss); `prefers-color-scheme` only (no manual choice); making primary buttons periwinkle with dark text in dark mode (rejected: buttons should stay navy with white text in both themes); storing the theme in the mock student (lost on reload, and it would flash).

## D-024: AI Assistant: a replaceable assistant service, transparent demo replies, context stored as IDs (2026-12-04)
**Decision:**
1. All replies come from **one function**, `requestAssistantReply()` in `services/assistantService.ts`, plus `getAssistantStatus()`. Today they delegate to `demoAssistant.ts`; connecting a real model means calling Scholara's own backend there (which holds the API key). The chat UI only knows the request/reply shapes, so it doesn't change. No API keys or provider SDKs in the frontend.
2. Demo replies are **openly demo**: each one says no AI provider is connected, describes what a connected assistant would do (action, context, style), and quotes only real data (the course description, the material's saved summary). Replies are marked `source: 'demo'`, shown with a "Demo response" badge, and the chat shows a permanent demo notice while `connected` is false.
3. Conversation history is a separate service (`conversationService.ts`, in-memory mock like the other writes). Messages are saved first, then the reply is requested, so a failed reply keeps the student's message and offers "Try again". Waiting/failure state is tracked per conversation.
4. `ChatContext` stores only `courseId` + optional `materialId`, on the conversation and on each student message. Existing `Course` and `CourseMaterial` records stay the only source; materials the student added in Study Materials are selectable too.
5. A new conversation is a draft until its first message (no empty conversations in the history); its title is the first message, and the student can rename it.
6. Message text is plain text with two conventions (blank line = paragraph, `- ` = list item), rendered by a tiny component instead of a Markdown library.
**Why:** The project must not pretend an AI is connected, and the AI must be swappable later without rewriting the page. Keeping keys on a backend is the only safe option for a browser app. IDs avoid copying course data into chats.
**Alternatives considered:** Calling an AI provider directly from the browser (exposes the key); canned "fake" answers (would pretend to be AI); a Markdown library such as `react-markdown` (new dependency; not needed for demo text); storing conversations in localStorage (would look persistent while the rest of the mock data resets on reload); a state library for chat state (not needed, D-006).

## D-023: Study Materials: one material union, "Add to Study Planner" stored on the material, uploads kept in memory (2026-12-02)
**Decision:**
1. `CourseMaterial` becomes a union on `kind`: `file` (`fileName`, `fileType` pdf/pptx/docx, `fileSizeKb`), `link` (`url`) or `note` (`body`). Shared fields stay the same; `week` becomes optional (student uploads have no teaching week). Existing mock materials got `kind: 'file'`.
2. "Add to Study Planner" sets an optional `studyPlan` (`estimatedMinutes`, `priority?`, `complexity?`, `addedAt`) **on the material itself**. The planner's "To Schedule" list now shows a material only when it has a `studyPlan` or a session already covers it (before: every material, automatically). Sessions keep linking to the material (`relatedTo: material`), so nothing is copied. 6 mock materials got a `studyPlan`, so the planner still has material items at start. This is not the "scheduled" flag rejected in D-022: it records that the student *wants* to study it; "scheduled" is still derived from sessions.
3. Uploads use the real file picker (or drag onto the drop zone). Rules in `lib/materialFiles.ts`: PDF, PowerPoint (.ppt/.pptx), Word (.doc/.docx), not empty, ≤ 25 MB, and the first bytes must match the extension. The `File` is kept in a memory-only `Map` (`data/mock/uploadedFiles.ts`) and opened/downloaded through an object URL. The UI states that a reload removes uploads. Moodle mock materials have no file, and the UI says so instead of offering a fake download.
4. Students rename/edit and delete only materials they added (`source: 'upload'`); Moodle materials are read-only. Deleting unlinks the material's sessions (they stay on the calendar), like a backend would.
5. `ConfirmModal` moved from `features/planner/` to `components/ui/` (second user). The course filter is also kept in the URL (`?course=`, `materialsPath()`), so Course Details' "All materials" opens the course's materials. The page keeps it in state and syncs the URL, so the list updates immediately.
**Why:** One record per material avoids duplicates and keeps Course Details, Study Materials and the planner consistent. Storing the plan on the material is the smallest change that lets the student choose what goes on the list. Checking the file's bytes means "uploaded" really is the chosen document; keeping it in memory is the honest option without a backend.
**Alternatives considered:** Creating a `StudyTask` per added material (a second record; sessions would link to the task, not the material); a separate "planned materials" entity (more state for the same information); storing files in IndexedDB/localStorage (size limits, and it would look like real persistence while other data resets on reload); keeping every material in To Schedule (the student couldn't choose, so "Add to Study Planner" would be meaningless).

## D-022: Study Planner: own Pointer Events drag and drop, sessions linked to materials, overlaps kept (2026-12-01)
**Decision:**
1. Drag and drop (panel → calendar, move, resize) is a small custom hook on **Pointer Events** (`useCalendarDrag`), not a library. Mouse and pen only; on touch screens a tap opens the form, so page scrolling keeps working. The Add/Edit form (date, start time, duration) is the keyboard and touch alternative for every drag action.
2. `RelatedItem` gains `material` and `task`, so a session can say what it studies. An item counts as "scheduled" when a session points at it. The existing sessions `ss-01` and `ss-13` (which already reviewed specific slides by title) now link to those slides; no sessions were added.
3. New entity `StudyTask` (custom study tasks) with `studyTaskService` (in-memory mock, starts empty), and `StudySessionType` gains `other` (label "Study") for sessions with a custom topic.
4. New write services `createStudySession`, `updateStudySession`, `deleteStudySession`. Like the earlier writes, they change the in-memory mock, so the Overview, My Courses and Course Details pick up the changes until reload.
5. Overlaps are allowed but never silent: the student confirms ("Keep both") or picks another time, and overlapping blocks are drawn side by side with a warning.
6. Sessions can't start in the past; completed sessions are locked on the calendar (form only); a missed session moved to the future becomes planned.
**Why:** Drag and drop on a time grid needs our own maths (snapping, day/time from coordinates, resizing) even with a library; `@dnd-kit` would add a dependency without removing that work. Native HTML5 drag and drop can't resize and gives poor previews. Linking sessions to items prevents duplicates without copying records. Keeping overlaps (with a warning) never deletes or replaces the student's data.
**Alternatives considered:** `@dnd-kit/core` or `react-dnd` (extra dependency, still custom grid logic); HTML5 drag and drop (no resize, no touch); blocking overlaps entirely (too strict, e.g. a short review inside a long block); a separate "scheduled" flag on materials (would duplicate what the sessions already say).

## D-021: Assignments page: one derived list, in-memory writes, native `<dialog>` modal (2026-11-30)
**Decision:**
1. Assignments, projects and exams are shown as one list of derived items (`toAssessmentItems`); no records are copied. Filter categories: Assignment (homework/problem set/lab/report), Quiz (quiz-type assignments and quiz exams), Project, Exam (midterm/final).
2. Displayed status is derived: Completed = `submitted`/`graded`; Overdue = open and past due (D-009). Exams have no task status, so they show Scheduled before their date and Completed after it, and can't be changed.
3. New write services `createAssignment`, `createProject`, `updateAssignmentStatus`, `updateProjectStatus` change the in-memory mock (like `updateStudySessionStatus`), so changes appear on every page until reload. "Completed" is saved as `submitted` (+ `submittedAt`); graded work is read-only.
4. The Add form creates assignments (incl. quiz) and projects only. Exams need location/duration and have no status or complexity, and they come from the timetable. Fields the form doesn't ask for: priority = complexity, `weight` / `estimatedHours` = 0 ("not set"), `maxGrade` 100, projects get no milestones or team.
5. New UI components `Modal` (native `<dialog>` + `showModal()`), `Select`, `Textarea`, `SegmentedControl` (extracted from the My Courses filter, same look). `Input` now shares its label/hint/error wrapper (`Field`) with them, with no visual change.
**Why:** One derived list keeps counts, tabs and filters consistent and impossible to contradict the data. The native dialog gives focus trapping, Escape and focus return without a dependency.
**Alternatives considered:** Separate tabs per entity (inconsistent counts); a modal library (unneeded dependency); optional fields on the `Assignment`/`Project` types for student-added items (a model change nothing needs yet; revisit with the backend).

## D-020: Course Details page: one route, course-scoped services, non-clickable rows (2026-11-24)
**Decision:**
1. `/courses/:courseId` renders one `CourseDetailPage` for every course. Data comes from the existing course-scoped services (`getCourseById`, `get…ByCourse`).
2. "This week" reuses `selectCourseWeek`. Assessment type labels are reused by exporting them from `overviewSelectors.ts` (an export only, with no behavior change).
3. Assessment, session and material rows are not clickable, because there is no destination yet (no assessment pages, and no real files in the mock materials).
4. The hook tags its result with the course ID and derives "loading" from a mismatch, instead of resetting state inside the effect (avoids the `set-state-in-effect` lint warning and stale data when switching courses).
**Why:** It meets the brief's rule of no duplicated pages and no invented data, and keeps the numbers consistent across pages.
**Alternatives considered:**
- Loading all data and filtering in the page (the `…ByCourse` services already exist and match a future API).
- Fake download links for materials (would pretend to work).

## D-019: My Courses reuses the Overview's course-week selector; course accents mapped from `CourseColor` (2026-11-24)
**Decision:**
1. The My Courses cards use `selectCourseWeek` from the Overview feature instead of a second calculation, and list courses in enrollment order.
2. The project owner's accents (muted blue, lavender, sage, sand) are mapped onto the existing `CourseColor` keys, plus a dusty rose for the fifth course. They are new `course-*` tokens in `src/index.css`, mapped in `src/lib/courseAccent.ts`.
3. The pace filter (All / Needs attention / On track) uses the same status rules as the Overview.
**Why:** It keeps one source of truth, so both pages always show the same numbers. The brief named 4 TM courses, but the existing 5 CS courses are kept (project owner's choice in D-018), so the accents attach to the data's color keys instead of course codes.
**Alternatives considered:**
- Moving the selectors to `src/lib/` now (more churn for a second user; do it when a third page needs them).
- Keying accents by course code (breaks when courses change; the data already has `color`).

## D-018: Overview row 3 = "This week by course" (weekly pace per course) (2026-11-22)
**Decision:**
1. The Upcoming deadlines and Weekly progress cards were replaced by one full-width card that compares each course's completed hours with where the student should be by now, with one nearest deadline per course.
2. The pace rules (week fraction, status, risk score, sort) live in `src/lib/coursePace.ts` as pure functions. The card only displays the results.
3. The existing 5 CS courses and the existing data are used (project owner's choice). Hours stay derived from completed sessions (D-009, D-017), so values change with the day of the week and with the completion toggle. No mock data was added.
4. `ProgressBar` gained `warning`/`danger` tones and an optional `marker` instead of creating a second bar component.
5. A placeholder route `/courses/:courseId` (`CourseDetailPage`) was added so rows have a destination. It uses the existing `course.id` and `getCourseById`.
**Why:** The project owner's brief. It shows pace, not just totals, and is sorted by real risk. Pure helpers can be reused by the Courses and Planner pages and tested without React.
**Alternatives considered:**
- Converting the mock data to 4 TM courses with fixed values (rejected by the project owner).
- Storing current-week hours (conflicts with D-009; would not react to the toggle).

## D-017: Overview data rules: study-plan fill, weekly progress, session completion (2026-11-22)
**Decision:**
1. If today has fewer than 3 study sessions, the study plan shows the next upcoming sessions under a labelled "Coming up" section.
2. "Weekly progress" = completed session hours this week ÷ `weeklyGoalHours`.
3. Marking a session complete goes through a new write function, `updateStudySessionStatus`, which mutates the in-memory mock data.
**Why:**
- The mock schedule has only 1–2 sessions per day. Filling from real future sessions avoids inventing data while meeting the 3–4 row layout.
- `StudyProgress` deliberately doesn't store current-week hours (D-009). Deriving them from sessions keeps the bars consistent with the schedule, and they react to the completion toggle.
- Routing the write through the service keeps the UI ready for a real PATCH endpoint.
**Alternatives considered:**
- Adding more mock sessions (changes the shared dataset without being asked).
- Using `topicsCompleted / totalTopics` for the bars (that's course completion, not weekly progress; suitable for the Courses page).
- Keeping completion only in component state (lost on navigation; bypasses the service layer).

## D-016: `src/features/<page>/` folders for complex pages (2026-11-22)
**Decision:** The Overview's cards, data hook, selectors and layout live in `src/features/overview/`. `src/pages/HomePage.tsx` only composes them. Reusable primitives created for it (`Badge`, `ProgressBar`, `EmptyState`, `TextLink`) go in `components/ui/`, and generic logic in `lib/dates.ts` / `lib/academics.ts`.
**Why:** This was already allowed in ARCHITECTURE.md for large features. It keeps `pages/` flat and readable, and separates data handling (hook, selectors) from presentation (cards).
**Alternatives considered:** All cards in `components/` (they aren't reusable elsewhere), or everything in one page file (≈ 600 lines, hard to maintain).

## D-015: App shell structure and responsive navigation (2026-11-20)
**Decision:** A nested `AppLayout` (sidebar + sticky top bar + content) under `RootLayout`. Navigation is defined once in `src/routes/navigation.ts`. Below `lg` (1024px) the sidebar becomes an off-canvas drawer. Shell data (student, unread count) is fetched once in `AppLayout` via small hooks and passed down as props. Search is visual only until the search feature is specified.
**Why:** One nav config keeps the sidebar, breadcrumb, tab title and page headers consistent. A drawer below `lg` keeps the full nav reachable on tablets and phones without horizontal scrolling. Props instead of Context keep the data flow simple for two consumers.
**Alternatives considered:** A bottom tab bar on mobile (8 items is too many), a collapsed icon-only rail on tablets (labels matter for a new product), and React Context for shell data (unnecessary at this size).

## D-014: Secondary text darkened to #687282 (2026-11-20)
**Decision:** `ink-muted` changed from the originally specified `#737D8C` to `#687282` (project owner approved).
**Why:** `#737D8C` was about 4.2:1 on white and 3.9:1 on `canvas`, below WCAG AA (4.5:1) for small text. `#687282` is about 4.9:1 / 4.6:1 and looks almost the same.
**Alternatives considered:** Keeping `#737D8C` and limiting it to large text (too restrictive for captions and meta text).

## D-013: Logo used as-is; file extension normalized (2026-11-20)
**Decision:** The provided logo is rendered unmodified via the `Logo` component. The file was renamed from `scholara-logo.PNG` to `scholara-logo.png` (checksum verified identical, image untouched).
**Why:** The project owner's instructions forbid recreating or altering the logo. Web hosts are case-sensitive, so `.PNG` would break the expected path `/brand/scholara-logo.png` after deployment, even though macOS hides the difference.
**Alternatives considered:** Cropping/trimming the white padding or recreating it as SVG (not allowed). Variants are requested from the designer instead (see DESIGN_SYSTEM.md → Open items).

## D-012: Own `cn()` helper instead of clsx / tailwind-merge (2026-11-20)
**Decision:** A 3-line `cn()` in `src/lib/cn.ts` joins conditional class names. Components accept `className` for layout only.
**Why:** It covers what we need without adding dependencies. Restricting `className` to layout avoids the conflicting-class problem that tailwind-merge solves.
**Alternatives considered:** `clsx` + `tailwind-merge` (two dependencies for little benefit at this size). Revisit if components need style overrides.

## D-011: Navy brand palette and semantic design tokens (2026-11-20)
**Decision:** Replace the placeholder indigo palette with the official navy palette (brand `#263F70` = `primary-600`, light navy `#EEF2F8` = `primary-50`), new neutrals and muted status colors with `-soft` backgrounds. Add semantic tokens for typography (`text-display`, `text-h1–h3`), radius (`rounded-control/card/overlay`) and shadows (`shadow-card/raised/overlay`). Body text defaults to 14px. Drop the unused `info` token (info uses `primary-50`/`primary-700`).
**Why:** Brand colors from the project owner. Semantic tokens keep sizes consistent and can be tuned in one place. Keeping the existing `primary-*` scale names meant no existing code broke.
**Alternatives considered:** A flat `navy` token name (would break existing `primary-*` usages and docs). Tailwind's default `rounded-*`/`shadow-*` only (easy to drift).

## D-010: Notification type named `AppNotification` (2026-11-20)
**Decision:** The notification model is called `AppNotification`, not `Notification`.
**Why:** `Notification` is a built-in browser global type. If a file forgot to import ours, TypeScript would silently use the browser's type instead of reporting an error.
**Alternatives considered:** `Notification` (name clash), `Reminder` (too narrow: also covers grades, new materials, tips).

## D-009: Mock dates relative to "now"; time-dependent statuses derived (2026-11-20)
**Decision:** Mock files generate dates with `daysFromNow()` / `weekDayAt()` / `hoursAgo()` instead of fixed dates. "Overdue", exam upcoming/finished, project progress and current-week hours are computed, not stored. Study-session status is set from the time when the mock data loads.
**Why:** The data always looks current in development and in the graduation demo, and stored values can't contradict the dates.
**Alternatives considered:** Fixed ISO dates (data goes stale, so "upcoming" exams become past). A stored `overdue` status (can contradict `dueDate`).

## D-008: Service layer created now, with simulated latency (2026-11-20)
**Decision:** One service file per entity in `src/services/`. Each returns `mockResponse(data)`: a deep copy after 200 ms.
**Why:** It applies D-007 from the start, so the UI is built against async APIs (loading states included) and the backend can replace mocks without UI changes. Deep copies prevent the UI from mutating the shared mock data.
**Alternatives considered:** Synchronous getters (UI would need rework once the real API is async). A data-fetching library (unnecessary for now, see D-006).

## D-007: Mock data accessed only through a service layer (2026-11-20)
**Decision:** Pages/components get data from async functions in `src/services/`, which currently read from `src/data/mock/`.
**Why:** The backend, AI and Moodle integration come later. With a service layer, swapping mocks for real API calls only changes the services, not the UI.
**Alternatives considered:** Importing mock JSON directly in components (simpler, but means rewriting every page later).

## D-006: No state-management or data-fetching library yet (2026-11-20)
**Decision:** Use React built-ins (`useState`, `useReducer`, Context).
**Why:** Mock data and a modest number of pages don't justify extra dependencies.
**Alternatives considered:** Zustand, Redux Toolkit, TanStack Query. Revisit when a real API exists. Ask the project owner before adding one.

## D-005: Type-based folder structure (2026-11-20)
**Decision:** Top-level folders by type (`pages`, `components`, `services`, `types`, …) rather than full feature-sliced architecture.
**Why:** Easy to understand and fits the size of a graduation project. Feature folders (`src/features/<name>/`) may be introduced later if a feature becomes large. Record that here if it happens.
**Alternatives considered:** Feature-Sliced Design (too heavy for this scope).

## D-004: React Router data router (`createBrowserRouter`) (2026-11-20)
**Decision:** Use `createBrowserRouter` + `RouterProvider`, with routes in `src/routes/router.tsx` and paths in `src/routes/paths.ts`.
**Why:** This is the recommended React Router v7 API. It supports nested layouts and error elements, and loaders later if needed. Path constants avoid broken links.
**Alternatives considered:** `<BrowserRouter>` + `<Routes>` JSX (older style), framework mode (adds SSR/file-routing complexity we don't need). Note: the `react-router-dom` package was used as specified. In v7 it re-exports `react-router`.

## D-003: Tailwind CSS v4 with the Vite plugin and CSS-first tokens (2026-11-20)
**Decision:** Install `tailwindcss` + `@tailwindcss/vite` and define design tokens with `@theme` in `src/index.css`.
**Why:** v4 is the current version. The Vite plugin is the officially recommended setup and needs no PostCSS/autoprefixer or `tailwind.config.js`.
**Alternatives considered:** v3 with `tailwind.config.js` (outdated setup).

## D-002: `@/` import alias (2026-11-20)
**Decision:** `@/*` → `src/*`, configured in both `vite.config.ts` (`resolve.alias`) and `tsconfig.app.json` (`paths`).
**Why:** Avoids long `../../../` imports as the project grows.
**Alternatives considered:** Relative imports only.

## D-001: Vite + React + TypeScript, keep template defaults (2026-11-20)
**Decision:** Scaffold with `create-vite` (react-ts template). Keep its defaults, including **oxlint** as the linter and TypeScript 7.
**Why:** It's the stack the project requires, and it's fast and widely used. Keeping template defaults avoids extra configuration to maintain.
**Alternatives considered:** Replacing oxlint with ESLint (more config, no clear benefit right now).
