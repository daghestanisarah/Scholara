# Design System

> Status: **foundation finalized** (2026-11-20). Brand tokens, typography, radius, shadows and base components (`Button`, `Input`, `Card`, `Logo`) exist.
> Source of truth for tokens: `src/index.css` (`@theme` block). Keep this file in sync with it.

## Brand personality

Scholara is a **modern, professional SaaS web app**: academic and intelligent, but approachable, never old-fashioned. It should feel like a calm, well-organized study companion, **not a generic admin dashboard**.

- **Light and spacious:** light canvas, white cards, generous whitespace, easy to scan.
- **One brand color:** navy is used deliberately (primary actions, active navigation, key brand moments). Everything else is neutral.
- **Restrained:** subtle borders, very soft shadows, moderate rounding. **No** heavy gradients, bright/saturated colors, decorative animations or oversized decorative elements.
- **Readable first:** clear type hierarchy and comfortable line lengths for long-form content (summaries, chat).

## Platform

- **Desktop-first** website (not a native app). Design for ≥ 1280px first.
- **Responsive** on tablets and mobile browsers. Must work down to 375px wide with no horizontal scrolling.
- Breakpoints: Tailwind defaults (`sm` 640, `md` 768, `lg` 1024, `xl` 1280). Typical pattern: single column by default, multi-column from `md`/`lg`.
- Custom (D-034, `index.css`): **`dock`** 1184px (74rem; the Study Planner's docked To Schedule panel only) and the height variant **`short:`** (`max-height: 40rem`, windows 640px tall or less; for chrome that must fit the window, like the sidebar and the AI Assistant header). Use them only for those cases; everything else stays on the defaults.

## Logo

- File: `public/brand/scholara-logo.png` (1536×1024 PNG, stacked mark + wordmark, navy on a **solid white** background, generous built-in padding).
- Use **only** the `Logo` component (`src/components/layout/Logo.tsx`). Set its height (`className="h-24"`); width follows automatically.
- **Never** recreate, redraw, recolor, crop, stretch or filter the logo, or replace it with an icon + text imitation.
- Place it on **white (`bg-surface`) areas only**. The file has no transparency, so it shows as a white box on `canvas` or navy.
- Because of the built-in padding, the visible logo is about half the image height. Size generously (e.g. `h-24` to `h-40`).
- Known limitations (need new files from the designer, see "Open items"): no transparent, horizontal or icon-only version, so it's not suitable for a compact sidebar header or favicon yet.

## Color tokens

Defined in `src/index.css`. Each one becomes Tailwind utilities (`bg-*`, `text-*`, `border-*`, `ring-*`, …). **Never use raw hex values or arbitrary colors** (`bg-[#123456]`) in components.

### Brand: `primary` (navy)

`primary-600` **is the brand color `#263F70`.**

| Token | Hex | Use |
|---|---|---|
| `primary-50` | `#EEF2F8` | **Light navy.** Active nav item background, selected rows, icon tiles, info badges |
| `primary-100` | `#DCE3EF` | Hover on light-navy areas, input focus ring |
| `primary-200` | `#B9C6DD` | Borders of selected/primary-tinted elements, input hover border |
| `primary-300` | `#8CA0C4` | Charts, decorative only (not for text) |
| `primary-400` | `#5B74A3` | Charts, decorative only (not for text) |
| `primary-500` | `#3D5A8F` | **Focus outlines**, focused input border |
| `primary-600` | `#263F70` | **Brand:** active nav text/indicator, links, key brand text. (Filled backgrounds use the `primary-fill` tokens below.) |
| `primary-700` | `#1F3460` | Hover of primary-600, text on `primary-50` |
| `primary-800` | `#192A4E` | Pressed state |
| `primary-900` | `#121F3A` | Rare dark accents |

Navy is for **primary buttons, active navigation, links and important brand elements**. Don't use navy for large background areas; keep the interface light.

### Fill tokens (filled backgrounds with white text)

Used **only** for solid fills that carry `text-white`: primary/danger buttons, the avatar, the planner's today pill, the Today's-plan "Now" item, the user's chat bubble and the `Switch` track. They exist because, in dark mode, `primary-600` becomes a light periwinkle **text** color that can't also hold white text (see Dark mode).

| Token | Light | Dark | Use |
|---|---|---|---|
| `primary-fill` | `#263F70` | `#4D6BAB` | Primary button, avatar, badges, pills |
| `primary-fill-hover` | `#1F3460` | `#5674B4` | Hover |
| `primary-fill-active` | `#192A4E` | `#435F9C` | Pressed |
| `danger-fill` | `#B4413C` | `#C0504A` | Danger button |
| `danger-fill-hover` | `#A23A36` | `#B04540` | Hover |
| `danger-fill-active` | `#8F3330` | `#A03D39` | Pressed |
| `backdrop` | `ink` at 30% | near-black at 60% | Modal and mobile-drawer backdrop (`backdrop:bg-backdrop`, `bg-backdrop`) |

### Neutrals

| Token | Hex | Use |
|---|---|---|
| `canvas` | `#F7F8FA` | Main page background (set on `<html>`), subtle fills, disabled inputs, table header rows |
| `surface` | `#FFFFFF` | Cards, panels, sidebar, inputs, modals |
| `ink` | `#202938` | Main text (default on `<html>`) |
| `ink-muted` | `#646E7E` | Secondary text, descriptions, meta, placeholders, inactive icons |
| `line` | `#E7EAF0` | Card borders, dividers |
| `line-strong` | `#D3D8E2` | Form-field and secondary-button borders (need slightly more definition) |

Contrast: `ink-muted` meets WCAG AA (4.5:1) for small text on white, `canvas`, `primary-50`, every status soft background and every course soft tint (table below). It was darkened from the originally specified `#737D8C` (≈ 4.2:1, D-014) and again from `#687282` (D-032) so it also passes on tints. Check contrast before putting it on any new tinted background.

**Light contrast (measured, D-032):**

| Pair | Before | After |
|---|---|---|
| `ink-muted` on `surface` / `canvas` | 4.86 / 4.58 | 5.16 / 4.85 |
| `ink-muted` on `primary-50` (brand card) | 4.33 | 4.59 |
| `ink-muted` on `success-soft` / `warning-soft` / `danger-soft` | 4.33 / 4.41 / 4.27 | 4.59 / 4.67 / 4.52 |
| `ink-muted` on course soft tints (planner blocks) | 4.27–4.35 | 4.53–4.61 |
| `success` on `surface` / `canvas` | 4.99 / 4.70 | 5.41 / 5.09 |
| `success` on `success-soft` (badges) | 4.44 | 4.81 |

### Status (muted)

Each status has a **text/icon color** (meets AA on white) and a **soft background**.

| Status | Text/icon | Soft bg | Use |
|---|---|---|---|
| Success | `success` `#2C7757` | `success-soft` `#EAF4EF` | Completed, submitted, graded; success toasts |
| Warning | `warning` `#9A6412` | `warning-soft` `#FBF3E4` | Due today or tomorrow, missed session, "Start today" |
| Danger | `danger` `#B4413C` | `danger-soft` `#FBEDEC` | Overdue, form errors, destructive actions, failed saves |
| Info / neutral highlight | `primary-700` | `primary-50` | Informational notices, "new" labels |

Badges: use the `Badge` component (`tone`: neutral · primary · success · warning · danger).

**Colour budget (D-032).** Status colours are rare so they keep their meaning:

- **Red** only for: overdue items, form errors, destructive actions, failed saves.
- **Amber** only for: anything due today or tomorrow (assignments, projects and exams alike, same rule as `countdownTone`), missed study sessions, the "Start today" pace status.
- **Green** only for: completed, submitted or graded items, and success toasts.
- **Everything else is neutral** (`ink`, `ink-muted`, `canvas`, navy for brand/interaction): complexity, priority, "Needs time", "Scheduled", progress bars, counts of zero, deadline reminders.
- **One signal per fact.** An overdue row shows its red countdown ("Overdue by 1 day"), not also a red "Overdue" badge.
- Summary tiles are tinted red/amber only while their count is above 0. The Assignments **"Due soon"** tile counts items due within 3 days (its hint says "Within 3 days") but turns amber only while at least one of them is due **today or tomorrow** (the `countdownTone` rule, `dueTodayOrTomorrow` in the summary); otherwise it is neutral.
- **Unread is not a status:** the bell's unread dot is navy (`primary-600`), like the unread dots in the panel; red stays for overdue.

**Countdown rule** (`countdownTone` + `COUNTDOWN_TEXT_CLASS` in `lib/academics.ts`): overdue → `text-danger`; due today or tomorrow → `text-warning`; otherwise plain (`text-ink`, or unchanged muted text where the countdown sits in meta). Used by assignment rows, Course Details assessments, the course cards and the Overview deadline line.

**Complexity** is shown with the neutral `ComplexityMeter` (three bars, 1/2/3 filled, plus "Low/Medium/High complexity"), never with a status colour. **Priority** is only shown when High: a neutral `Badge` with a `Flag` icon, "High priority".

### Course accents (decorative only)

A muted accent per course, from the course's `color` key in the data. Mapping in `src/lib/courseAccent.ts` (`COURSE_ACCENT[course.color]` gives `line`, `tile` and `soft` classes).

| `CourseColor` key | Accent | Line token | Soft (tile bg) token |
|---|---|---|---|
| `sky` | Muted blue | `course-blue` `#6684A8` | `course-blue-soft` `#EDF2F8` |
| `indigo` | Soft lavender | `course-lavender` `#8C80B8` | `course-lavender-soft` `#F1EFF8` |
| `emerald` | Muted sage | `course-sage` `#6F907A` | `course-sage-soft` `#EDF4EF` |
| `amber` | Warm sand | `course-sand` `#B48D5E` | `course-sand-soft` `#F8F1E7` |
| `rose` | Dusty rose | `course-rose` `#AB7883` | `course-rose-soft` `#F7EEF0` |

Use them **sparingly**: a 4px top line on a course card, an icon tile (soft bg + accent icon), or a planner study block (soft bg + 4px accent bar, text stays `ink`). **Never for text** (they are not AA for text) and never as large backgrounds.

## Dark mode

**How it works** (D-025): the theme only **redefines the existing tokens** in a `:root[data-theme='dark']` block in `src/index.css`. Components keep using `bg-surface`, `text-ink`, `text-primary-600` etc. and switch automatically. **Don't add `dark:` classes to components.** The `dark` variant exists (`@custom-variant dark`) only for a rare case a token can't cover; so far there are none.

- Preference: `light` · `dark` · `system` (default). `system` follows the OS setting live.
- Stored in `localStorage` under `scholara-theme` (`src/lib/theme.ts`, read/write wrapped in try/catch). An inline script in `index.html` sets `data-theme` on `<html>` before the first paint, so there's no flash of the wrong theme. `color-scheme` is set to match, so native controls (scrollbars, date pickers, selects) follow.
- Change it with `useTheme()` (`src/hooks/useTheme.ts`): `{ preference, resolvedTheme, setPreference }`. All users of the hook stay in sync (Settings → Appearance and the profile menu's Theme row), and so do other tabs.
- **New tokens need a dark value**, and its contrast must be checked against `surface` and `canvas`.

### Dark token values

| Token | Dark | | Token | Dark |
|---|---|---|---|---|
| `canvas` | `#0F1522` | | `primary-50` | `#1F2C4B` |
| `surface` | `#182133` | | `primary-100` | `#2D3F6B` |
| `ink` | `#E6EAF2` | | `primary-200` | `#3E5488` |
| `ink-muted` | `#A0AABD` | | `primary-300` | `#5871A8` |
| `line` | `#2B3650` | | `primary-400` | `#7189C2` |
| `line-strong` | `#3D4A66` | | `primary-500` | `#8AA4DE` (focus outline) |
| `success` / `-soft` | `#5DC596` / `#16302A` | | `primary-600` | `#9DB5EC` (links, active nav) |
| `warning` / `-soft` | `#E3AD5E` / `#33280F` | | `primary-700` | `#B5C8F3` |
| `danger` / `-soft` | `#F2908A` / `#3B1E22` | | `primary-800` | `#C9D7F6` |
| `course-blue` / `-soft` | `#7F9FC8` / `#1B2A42` | | `primary-900` | `#E1E8FA` |
| `course-lavender` / `-soft` | `#A699D8` / `#272444` | | `course-sand` / `-soft` | `#D0A672` / `#33291C` |
| `course-sage` / `-soft` | `#86B193` / `#1A2F28` | | `course-rose` / `-soft` | `#CF919E` / `#36232B` |

The `primary` scale is **inverted** in dark mode (50 = darkest tint, 900 = lightest), so "light navy background + navy text" pairs like `bg-primary-50 text-primary-700` keep working. Shadows become plain black at higher opacity (`shadow-card` 30%, `shadow-overlay` up to 60%), since navy-tinted shadows vanish on a dark canvas.

### Contrast (measured)

WCAG ratios computed by script from the token values (2026-12-08). Text needs 4.5:1, UI boundaries 3:1.

| Pair (dark mode) | Ratio |
|---|---|
| `ink` on `surface` / `canvas` | 13.35 / 15.14 |
| `ink-muted` on `surface` / `canvas` | 6.89 / 7.80 |
| `primary-600` text on `surface` / `primary-50` / `canvas` | 7.86 / 6.75 / 8.91 |
| `primary-700` text on `surface` / `primary-50` / `canvas` | 9.60 / 8.24 / 10.88 |
| `success` on `surface` / `success-soft` | 7.59 / 6.64 |
| `warning` on `surface` / `warning-soft` | 7.98 / 7.17 |
| `danger` on `surface` / `danger-soft` | 7.00 / 6.55 |
| Focus outline `primary-500` vs `surface` / `canvas` | 6.48 / 7.34 |
| Focused input border `primary-500` vs `surface` (the soft `primary-100` ring beside it is 1.56, decorative) | 6.48 |
| Text selection (`primary-900` on `primary-100`) | 8.42 |
| Course icon on its soft tile | 5.28–6.36 |
| `ink` on course soft tints (planner blocks) | 11.76–12.25 |
| Course accent line on `surface` | 5.90–7.19 |
| `ink-muted` on planner today tint / past-day shade | 6.51 / 7.65 |
| `surface` vs `canvas` (cards are separated by `line` borders, as in light: 1.05) | 1.13 |
| `line-strong` vs `surface` | 1.82 |

| Fill tokens with white text | Light | Dark | Dark fill vs `surface` |
|---|---|---|---|
| `primary-fill` / `-hover` / `-active` | 10.36 / 12.22 / 14.16 | 5.24 / 4.61 / 6.26 | 3.07 / 3.49 / 2.57 |
| `danger-fill` / `-hover` / `-active` | 5.58 / 6.57 / 7.82 | 4.68 / 5.57 / 6.52 | 3.44 / 2.89 / 2.47 |

Why separate fill tokens: white text on `primary-600` needs a luminance ≤ 0.183, while `primary-600` as text on `surface` needs ≥ 0.243. No single dark value can do both.

## Typography

- Font: **Inter**, self-hosted (D-052): the variable font (400–700) from `public/fonts/` (latin + latin-ext, `font-display: swap`, `@font-face` in `src/index.css`, the latin file preloaded in `index.html`), with a system-font fallback. Applied globally (`font-sans`).
- **Default body text is 14px** (`text-sm`, set on `<body>`). This is standard for dense, scannable SaaS UI.
- Weights: 400 body, 500 labels/buttons/emphasis, 600 headings. Avoid 700 except rare numeric highlights.

| Role | Class | Size / line height | Weight | Use |
|---|---|---|---|---|
| Metric | `text-metric` | 48 / 48px, −0.03em | 600 | One key number per card (e.g. exam countdown). Add `tabular-nums`. |
| Display | `text-display` | 30 / 36px, −0.02em | 600 | Welcome/hero heading only (e.g. "Good morning, Lina"), via `PageHeader variant="hero"` (falls back to `text-h1` on mobile) |
| Page title | `text-h1` | 24 / 32px, −0.015em | 600 | One per page |
| Section title | `text-h2` | 18 / 28px, −0.01em | 600 | Sections within a page |
| Card title | `text-h3` | 16 / 24px | 600 | Card and panel titles (used by `CardHeader`) |
| Body (UI) | *(default)* / `text-sm` | 14 / 20px | 400 | Most interface text |
| Body (reading) | `text-base` | 16 / 24px | 400 | Long-form text: summaries, chat messages. Limit width with `max-w-prose` |
| Label | `text-sm font-medium` | 14 / 20px | 500 | Form labels, nav items, buttons |
| Caption / meta | `text-xs text-ink-muted` | 12 / 16px | 400 | Dates, counts, helper text |

- `text-display` / `text-h1–h3` include weight and tracking. Don't add `font-semibold` on top.
- Use real heading elements (`h1`–`h3`) in order. The class sets the look; the element sets the structure.
- Numbers in tables/stats: add `tabular-nums`.

## Dashboard grid (Overview)

- **Layout (D-033), top to bottom:** greeting (`PageHeader`, calm subtitle) → **focus card** (only while something is overdue) → **Set up your semester** (a checklist, until every step is done or hidden, D-046) → **This week** timeline → **Today's plan** (wide) + **Next exam** (narrow) → **Course pace** → **Latest reminders** (only while something is unread). Target: the week understood in a few seconds; about 1.6 screens at 1440×900 (was 2.1).
- From `lg`: 5-column grid; Today's plan = `col-span-3`, Next exam = `col-span-2`, every other card `col-span-5`, `gap-6`. Below `lg`: single column, `gap-4`, same order. Defined once in `src/features/overview/overviewLayout.ts`; `OverviewSkeleton` mirrors it (timeline, the two columns, course pace).
- Lists inside cards: rows separated by `divide-y divide-line` with `py-3`, or white `rounded-control` rows with a border inside a `brand` card.
- **Pace status** (Course pace on the Overview, My Courses, Course Details; D-032): one shared `PaceStatusTag` reading `PACE_STATUS_TONE` (`lib/coursePace.ts`). **On track** → plain muted text (`text-xs font-medium text-ink-muted`), **Needs time** → neutral `Badge`, **Start today** → warning `Badge`. Progress bars are always navy (`primary`). The deadline line below follows the countdown rule (red overdue, amber today/tomorrow, otherwise muted). Rules: no status before 25% of the week has passed unless something is due today or tomorrow (or overdue); a gap under 0.5 h is still On track; "Start today" when the gap is real and a deadline is within 3 days.
- **Subtitle:** the sessions part follows today's progress: "Two study sessions today, about 2.5 hours." (none done) · "1 of 2 study sessions done, about 1 hour to go." · "You finished both study sessions today." / "You finished today’s study session." / "You finished all three study sessions today." Then "Nothing overdue. You’re on top of things." or "{N} thing(s) need your attention." (N = overdue items). Counts one to ten are spelled out (`spellCount`).
- **Late evening:** from 20:00 "Start today" reads **"Start tomorrow"** (same status, tone and rule; `paceStatusLabel`), and Course Details says "a session tomorrow helps". Every page reads the label from `CourseWeekItem.statusLabel`, so they always agree.
- **Focus card** (`FocusCard`, D-033): a `section` named "Needs your attention", `rounded-card` in `warning-soft` with a `warning-soft` border, `p-4 sm:p-5`. `CircleAlert` + all text in `text-warning` (4.53:1 light, 7.17:1 dark): small uppercase label, the oldest overdue item's title (semibold), "CS315 · Due yesterday · About 3 h of work". **Secondary** `sm` actions: "Open" (a `Link` styled with `buttonClasses`, opens the details via `itemPath`) and "Mark as submitted" (success toast with Undo). "+N more overdue" is a `TextLink` to `/assignments?tab=overdue`. Amber, never red: the red stays on the Assignments row.
- **Set up your semester** (`SetupSemesterCard`, D-046): a neutral full-width `Card` (no status colour).
  - **Header:** `h2` "Set up your semester" in `text-h3`, "2 of 5 done" in muted `text-sm`, and a ghost `sm` "Hide" on the right.
  - **Steps:** an ordered list with `divide-y divide-line` rows. Each row has an icon (done = `CircleCheck` in `primary-600`, not done = `Circle` in `ink-muted`) and the step title (`text-sm font-medium`; muted once done, with a screen-reader "(done)" / "(not done)").
  - **Not-done rows** add a muted hint and secondary `sm` actions on the right: "Add course" (`Plus`, D-059), "Upload semester calendar" (`FileUp`) + ghost "Enter dates" (the step is "Semester calendar added", D-070), "Open Study Materials", "Looks good" (`Check`) + ghost "Review preferences", and "Plan for me" (`Sparkles`).
  - **Phones:** the actions sit under the text, indented to it.
- **This week timeline** (`WeekTimeline`): a full-width `Card`, header "This week" + legend description "Outline = planned · Filled = done", "4 of 17 h studied" (`text-sm text-ink-muted`) on the right. 7 equal columns (`grid-cols-7 gap-1 sm:gap-2`), each a `Link` to the Study Planner (`rounded-control border`, hover `bg-canvas`): day name (`text-xs`; two letters on phones) and date, a 48px bar area, deadline markers. **Bar (D-036):** one rounded box (`rounded-sm`, 1px **solid** `border-primary-500`, no fill) as tall as the day's scheduled hours (completed + planned + missed), filled from the bottom with `bg-primary-600` up to the hours done (measured inside the border; at least 2px when anything is done). A fully done day is filled, a day with nothing done is an empty outline, and a past day keeps its empty part (the missed time; it is **not** coloured amber, the dot says it). All bars share one scale: the busiest day's total, including missed (48px; min 4px). Days without sessions show a thin `bg-line` stub. **Today:** `bg-primary-50 border-primary-200`, day and date in `primary-700`. **Missed sessions:** a 6px `bg-warning` dot just right of the date number, vertically centred (the same spot at every width; D-034). **Markers:** course-accent dot (`COURSE_ACCENT.line`) + course code (`text-xs text-ink-muted`), a `GraduationCap` for exams, max 2 then "+N"; phones: one symbol + the count. The visuals are `aria-hidden`; each link's `aria-label` is a sentence: "Tuesday 8 December: 1.5 of 2.5 hours done, 1 hour missed. Due: …", "Saturday 12 December, today: 1 of 2.5 hours done, 1.5 hours still planned. Due: …", or "No study sessions." **Semester dates** (D-037): under the markers, the category icon + a short label ("Holiday", "Midterms", `text-xs text-ink-muted`, truncated; phones: the icon only), "+N" for more; only on the day a date **starts**. The sentence ends with "Dates: Public holiday (no classes)."
- **Today's plan:** brand card; header = `ProgressRing` (decorative) + title + "0 of 2 done", "Open planner" on the right. Rows unchanged. **"Coming up"** (the next sessions after today) shows only when today has no sessions (up to 3) or all of today's are completed (at least 1); while a session is left today the card lists just today, which keeps the Overview short.
- **Next exam:** compact spacing (`mt-3`), the countdown stays the card's one big number; with no exact exam ahead it shows the next **exam period** (D-037): countdown in `text-h2 text-primary-600` ("Starts in ~3 weeks", "In progress"), "Exam period" eyebrow, title, muted date text, a muted `Info` note for vague dates ("The exact dates aren’t announced yet. Scholara plans for the start of the period.") and a "View in Semester calendar" `TextLink`; "Then: …" follows the details at `mt-4`. The card still stretches to the height of Today's plan; the spare room sits below the content, not above "Then" (D-034).
- **Course pace** (`CoursePaceCard`): header "Course pace" + "This week’s hours vs. your weekly target" with the tick legend under it, ghost `sm` "Show all 5 courses" / "Show fewer" on the right (`aria-expanded`). Compact rows (3 side by side from `lg`): course code (+ title from `md`, hidden again in the 3-column layout until `xl`), `PaceStatusTag` only when not On track, "3 / 6 h" right-aligned, `ProgressBar size="sm"` with the "expected by today" tick. Shows the 3 courses at most risk; when every course is on track: one line "All 5 courses are on pace this week." + the expand button. No deadline line (deadlines live in the timeline and the focus card).
- **Latest reminders:** up to 3 newest **unread** notifications (no overdue alerts: the focus card has them), compact rows (`size-8` type tile, title + message truncated to one line, course code + relative time on the right). "N more in notifications" (navy text button in the header) opens the bell panel and moves focus to the bell. Hidden when nothing is unread.
- **Clickable list rows:** the whole row is a `Link` with `-mx-3 px-3 rounded-control`, `hover:bg-canvas` and `transition-colors duration-150`. Keyboard focus uses the global `:focus-visible` outline.

## Spacing

Tailwind's 4px scale. Use these conventions instead of picking values ad hoc:

| Context | Value |
|---|---|
| Page padding | `px-4 py-6` mobile → `sm:px-6` → `lg:px-8 lg:py-8` |
| Short windows (`short:`, height ≤ 640px) | Compact chrome only where content must fit the window: sidebar spacing, `PageHeader compact`, the AI Assistant's chat header, composer and keyboard hint (D-034, D-036) |
| Max content width | `max-w-7xl mx-auto` (reading pages: `max-w-3xl`) |
| Between page sections | `space-y-8` / `gap-8` |
| Between cards in a grid | `gap-4` (mobile) / `gap-6` (desktop) |
| Card padding | `Card` `padding="md"` (20px) by default. `lg` (24px) for prominent cards, `sm` (16px) for dense lists |
| Inside a card (stacked items) | `space-y-3` / `space-y-4` |
| Form fields | `space-y-4` between fields; label → input gap `1.5` (built into `Input`) |
| Icon + text | `gap-2` (`gap-1.5` in small elements) |

## Radius

Semantic tokens. Use these, not raw `rounded-*` sizes, for core surfaces:

| Token | Value | Use |
|---|---|---|
| `rounded-control` | 8px | Buttons, inputs, selects, small tiles |
| `rounded-card` | 12px | Cards, panels, sidebar sections |
| `rounded-overlay` | 16px | Modals, popovers, dropdown menus |
| `rounded-md` | 6px | Badges |
| `rounded-full` | — | Avatars, dots, pills |

## Shadows

Very soft and navy-tinted. **Borders do most of the separation**; shadows only add depth.

| Token | Use |
|---|---|
| `shadow-card` | Default on cards (barely visible, paired with `border-line`) |
| `shadow-raised` | Hover state of clickable cards (`Card interactive`), sticky headers |
| `shadow-overlay` | Modals, popovers, dropdowns, toasts |

Dark mode uses black shadows at higher opacity (see Dark mode).

No shadows on buttons or inputs.

## Course Details patterns

- **Header:** in-page breadcrumb (`nav aria-label="Course breadcrumb"`, "My Courses › Title") above `PageHeader`. Eyebrow = course accent dot + code · instructor (left out when empty) · credits. `actions`: secondary "Edit course" (`Pencil`), `danger-ghost` "Delete course" (`Trash2`; D-059, D-067), then the back link styled like a secondary button.
- **Delete course confirmation:** `ConfirmModal` "Delete CS101?" with a `danger` "Delete course" button: "This also deletes everything that belongs to it:" + a bulleted list ("3 assignments", "1 exam", …), or "Nothing else belongs to this course yet."; a line for conversations that stay; "This can’t be undone."
- **Stat strip:** one `Card` (`padding="none"`, accent top line) split into 3 sections (`md:grid-cols-3 md:divide-x`, stacked with `divide-y` on phones). Each section has a muted label, a key number in `text-h1` with a muted unit, and supporting text.
- **No weekly target** (D-064): the stat strip keeps its three sections. "Weekly study" shows "No weekly target yet" (`font-medium text-ink`) and a secondary `sm` button "Set a weekly target" (`Target`) instead of the bar; "Status this week" shows the muted line "Set a target to see your pace." No badge, no colour.
- **List rows:** neutral `bg-canvas` icon tile (`size-9`), title, muted meta line, badges. Rows that have no destination are plain `li`s (no hover state), so they don't pretend to be clickable.
- **Course materials card (D-041):** the header description is the workload ("About 5 h of material · 1 high-complexity · Newest week first"); each row's second line adds the study estimate after "Lecture slides · Week 11" (on the second line, so wide rows keep their height). The third line shows "PDF · 3.1 MB"; the list is a `@container` and the size shows only when it is at least 24rem wide (`@sm`), so the narrow card at 1024–1279px and on phones drops it.
- **Date tile:** small bordered tile with the weekday and day number. Today's tile is highlighted `bg-primary-50`.

## Study Planner patterns

- **Layout (D-034):** summary cards → from the custom **`dock`** breakpoint (74rem = 1184px), calendar (`1fr`) + "To Schedule" panel at a fixed width beside it (`grid-cols-dock`: `--spacing-dock-panel` 272px, `--spacing-dock-panel-wide` 320px from `xl`; `gap-4`, `xl:gap-6`), sticky under the top bar (`top-20`) with its list scrolling inside (`max-h-128`). Day columns measured: 74px at 1184, 74.6 at 1188, 85.6 at 1265, 79.7 at 1280, 102.6 at 1440. Below `dock` the panel moves under the calendar and the calendar toolbar shows a "To schedule · N" button that jumps to it. Below `md` the calendar is the **day agenda** (below). Classes in `features/planner/plannerLayout.ts`.
- **Day agenda (phones, below `md`; `DayAgenda`):** the week toolbar (‹ Today ›, week range, "To schedule · N"), then 7 day chips (`grid-cols-7`, buttons with `aria-pressed`): narrow weekday, date (today = `bg-primary-fill` circle like the grid), and a 6px `bg-ink-muted` dot when the day has sessions (a transparent dot keeps the chips aligned otherwise). Selected chip: `bg-primary-50` + inset `ring-primary-200`. Under it "Wednesday 9 December · 2 sessions" and one card per session in time order: white `rounded-control border-line p-3`, a 4px course-accent bar, "18:00–19:30 · 1 h 30 min" (`text-xs` muted), course code (semibold) + title; status only when it matters, per the colour budget: green "Completed", amber "Missed" / "Overlaps another session". Tap opens `SessionDetailsModal`; a repeating session shows a `size-3.5` `Repeat` icon after its time. An empty day: `EmptyState` "A free Wednesday" + secondary `sm` "Add session" (prefills that day; the page's "Add session" and the panel's schedule button also use the selected day on phones). No drag and drop on phones: Move in the details does it (D-050). Default day: today in the current week, Monday in other weeks; changing week resets it.
- **Summary cards:** the Assignments summary pattern in a compact form (`Card padding="sm"`, value in `text-h2`, `size-7` tile). "Remaining" uses the neutral `bg-canvas text-ink-muted` tile (D-032).
- **Calendar card:** `Card padding="none"`. Toolbar: secondary `sm` buttons (‹ Today ›), the week range in `text-h3`, From/To hour selects. Grid: 56px per hour, `border-line` hour lines, 56px time gutter with `HH:00` labels (24-hour, like the rest of the app). The grid keeps `min-w-140` (56px gutter + 7 × 72px) and would scroll sideways **inside the card** (never the page) if a day column got narrower than 72px; the scroller is `relative` so absolutely positioned children (the sr-only "(today)") can't widen the page.
- **Today:** header pill `bg-primary-600 text-white` on the date, column tinted `bg-primary-50/40`, and a 2px `primary-500` "now" line with a dot. Time that has passed is shaded `bg-canvas/80`.
- **Study block:** `rounded-control`, course `soft` background + 4px accent bar, `text-xs` in `ink` (course code semibold and never shortened (the time and status icons give way first), title, "18:00–19:30 · 1 h 30 min"; `px-1` inside); fewer lines when the block is short, full text in the accessible name/tooltip. Hover `shadow-raised`. **Completed:** white with `border-line`, muted title, green check. **Missed:** white with a dashed `warning` border and an amber icon. **Overlapping:** `ring-2 ring-warning` + warning triangle, drawn side by side. Draggable blocks use `cursor-grab`; a thin grip appears on hover at the bottom edge (`cursor-ns-resize`). On touch screens (`pointer-coarse:`, D-049) blocks at least 40px tall always show the grip (a 4px-tall `bg-ink-muted` bar in a 16px area) and shorter ones have none; text isn't selectable (`pointer-coarse:select-none`). **Repeating:** a `size-3` `Repeat` icon in `ink-muted` with the status icons ("Repeats every week" in the accessible name).
- **Drop preview:** dashed 2px `primary-500` outline on a white block with the new times and duration; `danger` outline and "Can’t start in the past" where a drop isn't allowed. The dragged block fades to 40%. Dragging a panel item outside the calendar shows a small white chip (`shadow-overlay`) next to the pointer.
- **To Schedule panel:** course groups are buttons with `aria-expanded` (accent dot, code, title, count `Badge`, chevron). Items are white bordered rows (`cursor-grab`, hover `border-primary-200`): grip icon, title, "CODE · detail" line (danger only when overdue), badges for type and estimate (a material's study estimate as "~3 h", D-041; others as "1 h 30 min"), the `ComplexityMeter`, a neutral "High priority" `Badge` with a `Flag` (High only) and a neutral "Scheduled" badge. A ghost `CalendarPlus` icon button opens the form (the keyboard and touch alternative to dragging).
- **Toast:** fixed bottom-right (full width on phones), `rounded-control shadow-overlay`. Success = white with a green check, disappears after 8 s; warnings/errors use the soft status background and stay until dismissed. Optional "Undo" text button in navy.
- **Overlap warnings:** a `warning-soft` box (`OverlapWarning`) listing the other sessions and classes ("Class: CS301 Lecture, 10:00–11:30, Engineering Hall 210") inside the form and the details dialog, or a small confirm dialog after a drag ("Keep both", or "Schedule anyway" when only a class overlaps). Nothing is replaced automatically.
- **Repeating sessions (D-048):**
  - **Form:** a bordered `rounded-control p-3` box under the time fields: the "Repeat" `Select` (Doesn't repeat / Every week / Every 2 weeks) and "Until" (date input, min = the date, max = one semester); then the "Repeat on" `ToggleChip` fieldset (`grid-cols-4`, `sm:grid-cols-7`, short day names, full names for screen readers), the "Skip holidays and breaks" `Switch`, and a muted live summary with `Repeat` ("Every Monday until 1 Feb: 4 sessions, Mon 4 Jan to Mon 1 Feb · 1 skipped (Spring break)").
  - **Series overlaps:** an amber `bg-warning-soft` alert box with `TriangleAlert` per line ("2 of 10 sessions overlap a class: Mon 4 Jan, Mon 11 Jan"), "Every session will be kept.", an underlined "Change time" button (focuses the start time); the submit becomes "Create anyway" / "Save anyway" (else "Add sessions").
  - **Scope choice (`SeriesScopeChoice`):** a fieldset of three full-width radio rows (`min-h-10`, `rounded-control border px-3`, `accent-primary-600` radios; the checked row `border-primary-200 bg-primary-50`), a muted count on the right ("3 sessions"), and muted `Info` notes under it ("1 session you changed yourself keeps its own time.", "1 completed session stays as your record."). In the `SeriesScopeModal` ("Edit a repeating session", Cancel / Save) and inside the details' delete confirmation.
  - **Details:** a "Repeats" row with `Repeat` and "Every Monday until 18 Dec", plus a muted "You changed this one yourself." when it is detached.
- **Move (D-050, `MoveSessionForm`):** "Move" (`MoveRight`, secondary) sits between Edit and Delete in the details. It replaces the actions with a `bg-canvas` `rounded-control border-line p-3` box: Day and Start time `Select`s (two columns from `sm`), a muted "Ends at 14:30. The length stays the same.", and `sm` Cancel / "Move session". The Day select gets focus.
- **Deletes:** the confirmation says "You can undo this right after.", and the toast offers Undo.
- **Dates strip (D-039, `AllDayStrip`):** between the day headers and the grid, a "Dates" gutter label and the week's `EventBand`s in a 7-column grid (lanes like the month grid). Only shown when the week has dates.
- **No-classes days:** holiday and break columns get a `bg-hatch` overlay (no colour, `pointer-events-none`).
- **Class blocks (`ClassBlock`):** behind the sessions, `inset-x-0.5`, dashed `border-line-strong`, `bg-canvas/80`, `text-ink-muted` `text-xs`, a 4px course-accent bar at 50% opacity; "CS301 Lecture" and the room when at least 40px tall. Decorative (`aria-hidden`, no pointer events); each column has a screen-reader list of its classes. "Show classes" (`ShowClassesToggle`) is a toggle button the size of a small button, with `Eye`/`EyeOff` and `aria-pressed`: pressed = `bg-primary-50 border-primary-200 text-primary-700` (like the selected `SegmentedControl` option), unpressed = the neutral secondary look.
- **Plan for me (D-043):** a secondary "Plan for me" button (`Sparkles`) before the primary "Add session" in the page header.
  - **The dialog (`PlanForMeModal`):** a full-width `SegmentedControl` (This week / Next 2 weeks / Until exams), a `bg-canvas` `rounded-control` summary box (muted horizon label, the summary in `font-medium`, a muted line when some deadlines won't fit: "5 items need more time than fits (about 14 h). The suggestions show how Scholara can make room."), a muted `Info` note for finals with no date, and a primary "Suggest sessions" (`Sparkles`) in the footer. Suggestions are neutral/primary; the only colour is amber on an urgent shortfall, never red.
  - **Ghost block (`SuggestionBlock`):** laid out like the study block, so narrow columns keep the course readable.
    - **Shape:** a 1px **dashed** `border-primary-400` on `bg-surface/90` and the 4px course-accent edge.
    - **Text:** the course code (`font-semibold`, never shortened), then the title without a repeated code ("midterm prep: Week 10…") and, by height, the time ("· 18:00–19:30" on medium blocks, "18:00–19:30 · 1 h 30 min" on tall ones).
    - **The mark:** a `size-3` `Sparkles` in `primary-600` in the top-right corner, `aria-hidden`. On the narrowest blocks it gives way to the code, and the dashed outline still marks the suggestion.
    - **No visible "Suggested":** the word is in the accessible name and the tooltip ("Suggested: CS301 midterm prep: Week 10: Heaps and Priority Queues, Thursday 17 December 18:00 to 19:30"; D-043, amended).
    - **Behaviour:** clicking it focuses the item in the list. It isn't draggable. Study times run 08:00–22:00 (D-047), so suggestions fit the default 07:00–22:00 view; any that don't are counted in the "outside the visible hours" notice.
  - **Planner notices:** overlaps keep the amber `bg-warning-soft` box with `TriangleAlert`. "N sessions this week are outside the visible hours. Show all hours" is neutral information: `bg-canvas text-ink-muted` with `Info` (D-047).
  - **Review panel (`PlanReviewPanel`):** a `Card` above To Schedule in the side column (not sticky while reviewing).
    - **Header:** `Sparkles` + "Suggested by Scholara" (`text-h3`, focusable, focused after "Suggest sessions" and after a fix), muted "This week · 4 sessions · 3 h", a muted `text-xs` line once a fix is applied ("This plan also uses afternoons, with longer days. Not saved to Settings."), then primary `sm` "Accept all" (`Check`) and ghost `sm` "Discard suggestions".
    - **Shortfall summary (`ShortfallSummary`, D-045):** one `section` named "Not enough time", in a neutral `bg-canvas` `rounded-control p-3` box:
      - **The sentence:** `Info` (muted) + "5 items need more time than fits (about 14 h)." plus " Scholara can use more of your free time." when a fix would help.
      - **Fixes:** up to two, each a secondary `sm` button ("Allow longer days (up to 4.5 h)", "Also use afternoons") with a muted `text-xs` "This covers about 5.5 h" beside it.
      - **Links:** the `TextLink` "Change study preferences" (Settings → Study preferences) and a muted "Show details" / "Hide details" button (`ChevronDown`/`ChevronUp`, `aria-expanded`).
      - **Details:** one `text-sm` line per item ("MATH250 Homework 7: Eigenvalues and Eigenvectors: about 5 h short"), muted. Only an item due within 2 days is `text-warning` with `TriangleAlert` and a screen-reader "(due within 2 days)". Never red, never a tinted card.
    - **Groups:** one `section` per target (accent dot + "CS315 midterm", muted "Exam on Tue 15 Dec" / "Due Thu 10 Dec" / "Exams from ~1 Jan").
    - **Items (`SuggestionItem`, an `article` named like the ghost block):** dashed `border-primary-400` `rounded-control p-3`; muted time line ("Thu 17 Dec · 18:00–19:30", with a neutral "Longer day" `Badge` when the day goes past the daily target, which happens only after "Allow longer days"); title (`text-sm font-medium`); the reason (`text-xs` muted); secondary `sm` "Accept" (`Check`) and ghost `sm` "Skip" (`X`), whose accessible names repeat the suggestion.
    - **When everything is reviewed:** an `EmptyState` "All suggestions reviewed" + secondary "Done".
  - **Phones:** the day agenda lists the selected day's suggestions under "Suggested by Scholara" with the same `SuggestionItem`, and the heading adds ", 1 suggested". The review panel follows under the agenda.
  - **Accepting** gives a success toast with Undo ("Added “…” to your plan.", "Added 4 sessions to your plan.").
  - **Session details** of an accepted suggestion show "Suggested by Scholara: <reason>" in a `bg-canvas` box with `Sparkles` in `primary-600`.
- **Phone agenda additions:** the day's dates as full-width buttons (`min-h-11`, the band look, icon, title and date text) and a muted "Classes" list (accent dot, "10:00–11:30 · CS301 Lecture · Room") above the sessions.

## Semester calendar patterns (D-037)

- **Layout:** month grid card (`Card padding="none"`) with the side panel beside it from `xl` (**20rem**, `grid-cols-calendar`, `--spacing-calendar-panel`) and under it below `xl`. The page grid is `grid-cols-1` below `xl` so long content can't widen it on phones. Header actions: "Add date" (secondary) + "Replace calendar" (ghost); without a calendar, an `EmptyState` with "Import calendar" (primary) and "Add a date yourself" (secondary).
- **Month header:** month name (`text-h3`, `aria-live`), "Today" (secondary sm, disabled on the current month), previous/next ghost icon buttons. Weekday row `text-xs text-ink-muted`.
- **Day cells (from `sm`):** `min-h-34`, `border-line` between cells, the day number in a 24px circle (today: `bg-primary-fill text-white`); days outside the month on `bg-canvas/60` with muted numbers.
- **Date bands** (`components/calendar/EventBand`, 24px tall, `rounded-control`, `text-xs font-medium`, truncated; full text in `title` and the accessible name). Looks from `eventStyle.ts`, no status colours:
  - exact multi-day period: `bg-primary-100 text-primary-700`;
  - **vague** period (week or month only): `bg-primary-50`, **dashed** `border-primary-200`, title + " (dates TBA)";
  - holidays and breaks (no classes): neutral `bg-canvas` + `bg-hatch` (thin diagonal lines in the `line` colour) and `text-ink-muted`;
  - single dates: neutral chip (`bg-surface border-line`) with the category icon (exam categories use `GraduationCap`);
  - a course-specific date shows the course accent dot.
  A band that continues into the next/previous row loses its rounded corner and side border on that edge. At most 3 lanes per week row; more become "+N more" (opens the day's list). Hover `shadow-raised`.
- **Phones:** a compact 7-column grid (~44px cells, 28px day circle) with up to 3 dots per day (period `primary-600`, vague `primary-200`, no classes `line-strong`, single date `ink-muted`); a day with dates is a button (`aria-pressed`, selected `bg-primary-50`) that shows "On 18 December" above Coming up.
- **Lists** (Coming up, All dates, a day's dates): clickable rows (`hover:bg-canvas`) with a `size-7` neutral icon tile, title, date text ("Fri 18 Dec", "28 Dec – 3 Jan", "Week 12 · 14–20 Dec (dates TBA)", "January (dates TBA)"), past dates muted. Coming up shows the countdown on the right in `ink`, **amber only for today/tomorrow** (D-032); there is no red.
- **Details dialog:** navy icon tile + type + date text; When / Course facts; for vague dates a calm `Info` note ("The exact dates aren’t announced yet. Scholara plans for the earliest possible day, …"); the source ("From your uploaded calendar" + the original line in a `canvas` box, or "Added by you"). Footer like material details: ghost red Delete (left), secondary Edit, primary Close.
- **Import page:** a centred `max-w-2xl` card for step 1 (drop zone like the material upload, `py-10`, or a Textarea; "Paste text instead" ghost + "Find important dates" primary with `Sparkles`), a centred loading card (spinning `LoaderCircle`, "Reading your calendar…", Cancel), and a `max-w-3xl` review: step heading, summary sentence, demo banner (`primary-50` box with `primary-100` border and an `Info` icon), warnings as muted `Info` lines. Under step 1, after a `border-line` divider: "No calendar file? Enter the dates yourself" (muted `text-sm`, the link `font-medium text-primary-600`, D-070).
- **Review rows (compact):** all dates in one bordered card, grouped under month headings on the canvas, rows split by `divide-y`. Each row is a `fieldset` (`min-w-0`, legend for screen readers) with one line: Keep checkbox, category icon tile, the name, and "Mon 28 Sep 2026 · Classes start" (or "November (dates TBA)", "· Not included", or "Needs a fix" in `danger`) under it, plus a ghost "Edit" button (chevron, `aria-expanded`, `aria-controls`) that opens the shared fields inline (`EventFormFields compact`: 3 columns from `sm`). Rows that need a check (a note, confidence not high, or week/month precision) and rows added in the review start open; "Expand all / Collapse all" sits beside the summary; Save opens rows with errors. Dates to double-check get a **calm** muted note with an `Info` icon (e.g. "Only the month is given. Scholara will plan for the start of November."), never amber or red. "Found as: …" in `text-xs text-ink-muted` under a divider. Save calendar shows the count; a muted `TriangleAlert` line says when saving replaces the current calendar.

- **"Enter your semester dates"** (D-070, `/calendar/dates`): `PageHeader`, then one centred `max-w-2xl` `Card` with four groups, each a `fieldset` with a `text-h3` legend and a muted `text-sm` description, split by `border-t border-line pt-5`: **The semester** (name full width; first and last day side by side from `sm`), **Classes** (classes start full width with a hint; "Classes end" `Select`: Not known yet / Number of teaching weeks / Last day of classes, and the matching field beside it; the weeks field's hint says "Classes end on 23 May."), **Exams** (Midterm exams and Final exams: a `Select` with "Not known yet" and the four precisions, then that precision's fields, like the event fields), **Breaks and holidays** (each row a bordered `rounded-card p-4` box: Name, Type, First day, "Last day (optional)" in two columns from `sm`, a ghost icon-only `Trash2` "Remove …" on the right; ghost `sm` "Add a break or holiday" with `Plus` below). Under the card: the muted `TriangleAlert` replace line when a calendar exists ("Saving replaces your current calendar (11 dates). 3 dates this form doesn’t cover stay as they are."), the save error box, and secondary Cancel + primary "Save dates" on the right (stacked, Save first, on phones). Errors appear on Save (form-error style) and the first invalid field gets focus.
- **Settings → Semester calendar:** ghost "Edit dates" (`PencilLine`) after "Replace calendar", then ghost "Download file" (`Download`, loading while the signed link is made; only when the imported file is stored, D-071; a failure shows "The file couldn’t be downloaded. Please try again." in `text-sm text-danger` under the actions); without a calendar a ghost "Enter the dates yourself" next to "Upload semester calendar". The Source line: "calendar.pdf, uploaded 2 h ago"; once a date was edited by hand "calendar.pdf, uploaded 12 Dec · edited 18 Dec"; typed in "Entered by you, 18 Dec".
- **Empty Semester calendar page:** primary "Import calendar", secondary "Enter the dates yourself" (`PencilLine`, D-070) and secondary "Add a date yourself", centred under the empty state.

## Study Materials patterns

- **Refused uploads** (D-071): the upload's error box shows the reason and "Nothing was uploaded." ("Your storage is full. You’re using 498.0 MB of 500.0 MB. Delete some files to make room, then try again.", "This file is too big to store. Choose a smaller file.", a renamed file…). The upload form's muted "kept in this browser tab" note shows in demo mode only.

- **Course filter:** from `md`, a row of course chips (`role="group"`, buttons with `aria-pressed`): `h-8 rounded-control border`, accent dot, course code, count. Selected = `border-primary-200 bg-primary-50 text-primary-700`, others white/muted with `hover:border-line-strong`. On phones the chips are replaced by a compact course `Select` ("CS301 (3)") next to the type `Select`. Search `Input` and ghost "Clear filters" as on Assignments.
- **Material rows:** clickable-row pattern from Assignments (`hover:bg-canvas`, title turns navy, opens details). Icon tile = the course accent `tile` (soft course color) with the **format** icon (PDF `FileText`, PowerPoint `Presentation`, Word `FileType`, note `NotebookPen`, link `Link2`); title; accent dot + "CODE · Title"; meta line: neutral format `Badge`, category, a file's size (only when the list is at least 48rem wide, like "Added"; it stays in the details) or a link's site (always), the **study estimate** (`StudyEstimateMeta`, D-041: `ComplexityMeter`, "~2.5 h", "6 chapters" when more than one, "Edited" when the student changed it; "Estimating study time…" with a small spinning `LoaderCircle` while it runs, `role="status"`), "Added 26 Nov 2026" (only when the list is at least 48rem wide: the list is a `@container`, so phones and 1024px windows drop it and the date stays in the details); planner badge ("In To Schedule" primary, "Scheduled" neutral, D-032). A ghost `CalendarPlus` icon button on the right adds the material to the Study Planner (only while it isn't planned).
- **Upload dialog:** `SegmentedControl` (Upload file · Add link · Write note, `fullWidth`), then fields. File drop zone: dashed `border-line-strong` `rounded-control`, navy icon tile, "Choose a file or drag it here", accepted types; navy border + `primary-50` while dragging, `danger` border on error. A chosen file shows as a `canvas` row (icon, name, format · size, ✕). Storage note: `text-xs text-ink-muted` with an `Info` icon.
- **Study estimate section (D-041, `StudyEstimateSection`):** a bordered section like "Study Planner", before it. Heading "Study estimate" + a neutral `Badge` ("Estimated by AI (demo)" / "Edited by you"); secondary `sm` "Re-estimate" (`RefreshCw`) and "Edit estimate" (`Pencil`) on the right (stacked under the heading on phones). Body: a 2–3 column `dl` (Study time "~3 h", Complexity meter, Length "48 slides · 5 sections"), "Why this estimate" with 2–4 reasons as a list, a muted line "Confidence: Medium · Estimated 8 Dec 2026 · Demo: …". When edited: a divider, "Your edit is used. The estimate was 2 h, medium complexity." and a secondary "Reset to estimate" (`RotateCcw`). Edit is inline (Complexity `Select`, "Study time (hours)" number input 0.25–40 in 0.25 steps, "Chapters (optional)"; 3 columns from `sm`, one on phones; Cancel / Save estimate); opening it focuses Complexity, closing returns focus to "Edit estimate". All neutral: no status colours.
- **Times are approximate and spoken in words:** "~2.5 h" is `aria-hidden`, with sr-only "Study time about 2 and a half hours" (`EstimatedTime`). Under an hour: 15-minute steps ("~45 min"); from an hour: half hours.
- **Details dialog** (`Modal size="lg"`): content box in `bg-canvas` (file name + Open/Download, link + Open link, or the note text with line breaks; in demo mode a muted "Kept in this browser tab until you reload" under Open/Download, in supabase mode none, D-071), facts as a 2–3 column `dl`, optional summary box, the Study estimate section, a bordered "Study Planner" section with status badge, plan, linked sessions and the add/edit button. Footer: `danger-ghost` "Delete" on the left, secondary "Rename"/"Edit", "Close".
- **Notices:** the Assignments confirmation row (`success-soft`, check icon, dismiss), with an optional underlined "Open Study Planner" link; errors use `danger-soft` and `role="alert"`.

## AI Assistant patterns

- **Layout (D-036):** from `xl`, the chat takes the row and the side panel (Context card, Conversations card, sticky under the top bar) has a fixed **20rem** (`grid-cols-assistant`, `--spacing-assistant-panel`). A ghost icon button in the chat header (`PanelRightClose` / `PanelRightOpen`, "Hide panel" / "Show panel", `aria-expanded`, `aria-controls`) hides the panel so the chat uses the full width; the choice is kept in `localStorage` (`scholara-assistant-panel`, try/catch) and the skeleton follows it. Below `xl` the panel always sits under the chat (its two cards side by side from `md`), there is no toggle, and the chat header shows "Change context" / "History (N)" jump links. The chat card's height is `h-chat`: it fills the window under the top bar and the visible page header with **no upper limit** (`max(26rem, 100dvh − offset)`, 22rem floor on short windows), so messages scroll **inside** the card and the composer is on screen when the page opens, 16–20px above the bottom. `PageHeader compact`: the description is visually hidden; on phones and short windows the whole header is (the `h1` stays for screen readers) and "New conversation" becomes a ghost icon button (`SquarePen`) in the chat header. While the message box has focus, the composer block scrolls back into view when the on-screen keyboard shrinks the window (`useKeepFocusedInView`). Classes in `features/assistant/assistantLayout.ts`.
- **Chat card** (`Card padding="none"`): header (`py-3`, `short:py-2`: conversation title in `text-h3`, muted context line "CS301 · Week 10: …" on one line from `sm` (the label truncates, the jump links stay; phones may wrap); "Style" + response-style `SegmentedControl`; ghost icon buttons Rename/Delete, New conversation (phones and short windows) and the panel toggle (`xl`)). On phones the style picker moves to its own full-width row. Under it a one-line **demo notice** while no AI provider is connected: `bg-primary-50 text-primary-700 text-xs`, `Info` icon, "Demo mode: replies are examples, not real AI answers." and an underlined "Details" / "Hide details" button (`aria-expanded`) that shows the full explanation below.
- **Messages:** reading size `text-base`; each message is at most 80% of the chat width (`max-w-4/5`) and its bubble never wider than `max-w-prose` (D-036). Student = right-aligned navy bubble (`bg-primary-600 text-white rounded-card`, squared bottom-right corner) with a muted meta line under it ("Summarize · Simple · CS301 · Week 10 … · 17:12"). Assistant = left-aligned `bg-canvas` bubble with `border-line` (squared top-left corner) next to a `size-8` `primary-50` tile with `Sparkles`; lists render with `list-disc`. Demo replies get a neutral `Badge` "Demo response" (with `Info`) under the bubble.
- **Loading:** an assistant-style row with a spinning `LoaderCircle` and "Preparing a response…" (`aria-live`). A failed reply shows a `danger-soft` alert with a secondary "Try again" button.
- **Welcome (empty state, compact, D-036):** centered `size-9` `primary-50` tile with `Sparkles`, greeting in `text-h3`, one short muted `text-sm` intro, then the 4 **suggested prompts** as bordered `rounded-control` buttons in a 2-column grid (icon tile, label, muted one-line description; hover `border-primary-200 bg-canvas`, label turns navy).
- **Composer** (`border-t`, `py-3`, `short:py-2.5`; D-036): one row of secondary `sm` tool buttons (Explain `Lightbulb`, Summarize `ScrollText`, Quiz me `ListChecks`, Ask about this material `MessageSquareText`). Summarize and Ask stay disabled until a material is chosen; the reason ("Choose a material under Context first.") is their `title` and their accessible description, with no visible helper line. On phones the row scrolls sideways, with 40px `from-surface` edge fades shown only while tools are hidden on that side (`useScrollEdges`), and a focused tool scrolls into view. The keyboard hint ("Enter to send · Shift + Enter for a new line", two lines, `max-w-40`, right-aligned) sits at the end of the tools row; it is visually hidden on phones and short windows but stays the textarea's `aria-describedby`. Optional chip for a waiting tool (`bg-primary-50 text-primary-700`, ✕). Auto-growing textarea (same field styles as `Input`, 1–6 lines, `max-h-36`, then it scrolls) + primary icon-only send button.
- **Context card:** Course and Study material `Select`s (material disabled until a course is chosen), then a `bg-canvas` "Currently selected" box: course-accent tile with the format icon, material title, "CODE · Course", format `Badge` + category + week, whether a summary exists, and an "Open in Study Materials" `TextLink`. Ghost "Clear" in the card header.
- **Conversations card:** rows are buttons (title + muted "CODE · N messages · 3 h ago"); the open one is `bg-primary-50` with navy title and `aria-current`; a spinner shows next to a conversation waiting for its reply. `danger-ghost` trash icon per row (confirmation via `ConfirmModal`). Footer note: kept until reload.

## Assignments patterns

- **Summary cards:** 4 `Card`s in a `dl` (2 columns on phones, 4 from `lg`): muted label, small icon tile, number in `text-h1`, muted hint. "Overdue" (red) is tinted only while its count is above 0; "Due soon" (counts 3 days, hint "Within 3 days") is amber only while something is due today or tomorrow. Otherwise they use the neutral `bg-canvas text-ink-muted` tile and an `ink` number.
- **Item details footer** (D-066), for every item: `danger-ghost` **Delete** (`Trash2`, left on desktop), secondary **Edit** (`Pencil`), primary **Close**, the same layout as material details. No badge says who added an item: the student added everything.
- **Grade** (D-066): always shown as "17.5 / 20 (88%)" (`formatGrade` in `lib/studentItems.ts`, whole percent). In the Edit form, "Grade (optional)" and "Out of" sit side by side (`grid-cols-2`, on phones too), with errors under the field like every other field. Graded work shows "Clear the grade to change the status." instead of the status buttons.
- **Form that adapts to the type:** `AssignmentFormModal` swaps the field set when the type changes (assignments/projects: due date, complexity, estimate, description; exams: date, start time, duration, location, topics). In edit mode, options of other kinds are disabled with a hint under the Type select.
- **Status tabs:** `SegmentedControl` with counts (`gridOnMobile`). Filters row: search `Input`, course and type `Select`s, ghost "Clear filters" while any filter is active.
- **Item rows:** each row is a `button` (opens details) with the clickable-row hover (`hover:bg-canvas`, title turns navy). Neutral category icon tile, title, course accent dot + "CODE · Title", right-aligned countdown (countdown rule: red overdue, amber today/tomorrow, otherwise `ink`) above the date; then the type badge (neutral), the status badge and the `ComplexityMeter`. Completed rows: muted title, date only.
- **Status badges:** Not started / Scheduled → neutral, In progress → primary, Completed → success. Overdue items show **no** status badge (rows, details modal, Course Details): the red countdown is the single signal.
- **Forms in modals:** fields `space-y-4`, two columns from `sm` for short fields; submit button sits in the modal footer (`form` attribute). Errors appear under each field after the first submit.
- **Confirmation message:** `role="status"` row in `success-soft` with a check icon and a dismiss button.
- **Exam "Covers" row (D-044, `ExamCoverageRow`):** a full-width detail (`sm:col-span-2`): "Weeks 1–11" + muted "(default)" · a navy text button "Edit" (accessible name "Edit the weeks the midterm exam covers"). Editing shows a group with two `Select`s ("From week", "To week", where "The last week" means open-ended), a muted hint, and `sm` buttons: primary Save, secondary "All weeks", secondary "Reset to default" (only when changed), ghost Cancel.

## Course card & list controls (My Courses)

- **Course card:** the whole `Card` is wrapped in a `Link` (`rounded-card`, global focus outline). 4px accent line on top, accent icon tile, code (`text-xs text-ink-muted`) above the title (`h2` styled `text-h3`), instructor, ↗ arrow. Hover: `border-primary-200` + `shadow-raised`, title and arrow turn navy, arrow nudges up-right (200ms). Progress bar in navy with the "expected by today" marker; `PaceStatusTag`. Next deadline (overdue items first, "Overdue"/"Due in…" coloured by the countdown rule) pinned to the bottom (`mt-auto`) so cards in a row line up. Without a weekly target: the muted text "No weekly target yet" instead of the bar and status (D-064).
- **Segmented filter:** the `SegmentedControl` component: `role="group"` of buttons with `aria-pressed`, inside a white `rounded-control` frame with `p-1`. Selected = `bg-primary-50 text-primary-700`; others muted with `hover:bg-canvas`. Show a count next to each label.
- **Search field:** `Input` with the `Search` icon and an `aria-label`; filters instantly as you type. A "no results" state uses `EmptyState` + a secondary "Clear" button.
- **Add course** (D-059): a primary "Add course" (`Plus`) after the course count in the header; with no courses, the `EmptyState` "No courses yet" has a primary `sm` "Add course".
- **Course form** (`CourseFormModal`, `size="lg"`, "Add course" / "Edit CS301"): code + title side by side from `sm`, instructor + credits, **Weekly study target (hours)** (D-064: number `Input`, `sm:max-w-xs`, filled in from the credits, hint "Suggested: 1.5 h per credit. Change it to suit you."), a **colour swatch** radio group (`fieldset`/`legend` "Colour": 40px round labels with a hidden radio, a 28px `COURSE_ACCENT.line` dot, the selected one with a `border-ink` ring and a white `Check`, the colour name for screen readers, focus ring via `has-[:focus-visible]`), description, then **Class times**: one bordered `rounded-control p-3` row per class (day, start, end, type, room, ghost icon-only "Remove class N"), 2 columns on phones and one line from `sm`, and a secondary `sm` "Add class time". Errors follow the Settings rule (after the first submit, focus on the first invalid field); a class row's error sits under it.

## Settings patterns

- **Layout:** `PageHeader`, then stacked section cards (`SettingsSection`: `h2` + muted description, content, optional footer). Content is at most `max-w-3xl`. From `lg`, a sticky section nav (1/4 width, `top-24`) sits to the left with scroll-spy: the section being read gets the active-nav style (`bg-primary-50 text-primary-600` + 4px bar) and `aria-current`. Clicking a link scrolls to the section and moves focus to its heading. Below `lg` there's no nav, just the cards.
- **Save behaviour (D-026):**
  - **Applies immediately** with a "Saved" toast: switches, single-choice controls (theme), and selects that act like a switch (reminder lead days). If the save fails, the control goes back to its old value and a danger toast explains.
  - **Exception, the profile photo** (D-028): it sits inside the Profile card but applies on its own as soon as it's processed ("Photo updated" toast), independent of the form's Save changes / Cancel. Remove asks for confirmation first.
  - **Saved with a button:** forms with several related fields (Profile, Study preferences). Footer: "You have unsaved changes." on the left, ghost **Cancel** (restores the saved values) and primary **Save changes**, both disabled until something changes.
  - **Validation:** field errors appear only **after the first Save attempt**, then update live as you type. On a failed attempt, focus moves to the first invalid field.
  - **Leaving with unsaved changes:** an in-app link opens a "Leave without saving?" `ConfirmModal` naming the section; "Stay on this page" has focus. Reloading or closing the tab shows the browser's own warning.
- **Toggle chips** (`components/ui/ToggleChip.tsx`, shared with the planner's "Repeat on" days): multi-select chips with `aria-pressed` for times of day and study days. Pressed = `primary-50` background, `primary-200` border, `primary-700` text (styled like the Study Materials course chips); invalid groups get a `danger` border on the unpressed chips plus an error line.
- **Comparison note** (D-064): the last line of Study preferences, `text-sm text-ink-muted`: "Your courses add up to 21 h a week; your study preferences allow about 24 h." Follows the fields as they are typed; hidden when the two are less than 1 h apart. Never a warning.
- **Locked options:** shown as a disabled `Switch` with a reason (e.g. "Overdue alerts: Always on, so nothing slips through"), never just hidden.
- **Semester calendar section** (`CalendarSection`, D-037, between Study preferences and Notifications): a 3-column `dl` (Semester, Dates, Source), then a bordered action row: secondary "Open Semester calendar", ghost "Replace calendar" (`FileUp`) and `danger-ghost` "Remove" (`Trash2`, danger confirm dialog). Without a calendar: one muted sentence and a primary "Upload semester calendar".
- **Profile photo control:** at the top of the Profile card: `xl` avatar with a `ring-4 ring-primary-50`, secondary `sm` "Upload photo" (opens a hidden file input; spinner + "Processing…" while working) and `danger-ghost` `sm` "Remove" (only with a photo). Hint "JPG, PNG or WebP, up to 5 MB. Cropped to a square."; problems appear in `text-xs text-danger` under it (`role="alert"`).
- **Time zone field** (D-068): the last field of the Profile form, a normal `Input` with a datalist, so typing a city filters the list ("Berlin (GMT+1)"). Hint: "Type a city to search. Today, this week and your deadlines follow this time zone." A name that isn't in the list gets the usual field error after Save ("Choose a time zone from the list.").
- **Week starts on** (D-069): the last field of Study preferences, a `Select` (Saturday, Sunday, Monday; `sm:max-w-xs`), hint "This week, weekly targets and teaching weeks start on this day." The Study days chips above it follow the choice at once. While the chosen day differs from the saved one, one muted `text-xs` line sits under the hint, "Weeks you’ve already studied keep their old start day." (a `role="status"` paragraph, empty and hidden otherwise). No dialog.
- **Credit system** (D-069): a Profile `Select` next to Semester ("Credit hours", "ECTS credits", "My university doesn’t use credits"), hint "How your courses count. Changing it keeps the credits you entered."
- **Anchors:** links can open Settings at `#settings-profile`, `#settings-photo`, `#settings-calendar` or `#settings-notifications`; the page scrolls there and focuses the section heading (or the upload button).
- **Loading:** `SettingsSkeleton` (static `bg-line` blocks). **Error:** a Card with `EmptyState` and a "Try again" button.

## Sign-in pages (D-031)

- **AuthLayout:** full-height `bg-canvas`, no sidebar or top bar. A centered `Card padding="lg"` (`max-w-md`; full width minus 16px margins on phones) with the `Logo` (`h-20`, unchanged), an `h1` in `text-h1`, a muted `text-sm` subtitle, then the form. The compact icon-only theme `SegmentedControl` sits top-right; a muted `text-xs` footer line ("Scholara: your AI study assistant") at the bottom. No large navy areas; **one primary button** per form (full width).
- **Password field** (`PasswordInput`): the shared `Input` with an icon-only ghost button in the `trailing` slot (28px, `Eye` / `EyeOff`, `text-ink-muted`, hover `bg-canvas`), `aria-label` "Show password" / "Hide password" and `aria-pressed`. Sign-up shows the rule as the hint ("At least 8 characters, with a letter and a number."); after the first submit the error lists what's missing ("Your password needs a letter and a number.").
- **Form-level error:** `rounded-control bg-danger-soft px-3 py-2 text-sm text-danger`, `role="alert"`, at the top of the form; it receives focus. Sign-in always shows the one generic message.
- **Demo notice:** a small `bg-primary-50 text-primary-700` box with an `Info` icon, above the sign-in form, with the demo email.
- **Links:** inline `font-medium text-primary-600` (hover `primary-700`): "Forgot password?" right-aligned under the password, "Create an account" / "Sign in" centered under the form in a muted sentence, "← Back to sign in" on the reset page.
- **Checkbox** (terms): native checkbox `size-4 accent-primary-600` with its label text; error line in `text-xs text-danger` below.
- **Confirmation** (reset sent): the form is replaced by a centered `MailCheck` icon (`primary-600`) + message (`role="status"`, focused) + a muted "Demo: no email is sent."
- **Profile menu "Sign out":** last item, after a `border-t border-line` divider, same 36px row style with the `LogOut` icon. No confirmation, except Settings' usual "Leave without saving?" when there are unsaved changes.

## Error screen (D-065)

`pages/ErrorPage.tsx`, the same calm, centered layout as "Page not found": `text-2xl` title "Something went wrong", one muted sentence, a primary **Reload** button and the "Go to Overview" link. No icon and **no red** (D-032: red is only for overdue), no technical details.

- Inside the app it fills only the content area; the sidebar and top bar stay.
- Focus moves to the title; the sentence has `role="alert"`.
- The sentence says what helps: "Your data is safe. Reload the page to try again." · "Scholara was just updated. Reload to get the latest version." · "This page couldn’t load. Check your connection and reload."
- While the app finds out whether a reload helps, the area is blank (`PageLoading`), like any page that is loading.

## Time zone notice (D-068)

`features/timeZone/TimeZoneNotice.tsx`, on the Overview under the `PageHeader` (`mb-6`), only when the device's zone isn't the student's and the student hasn't chosen Keep on this device. Neutral, not a warning: `rounded-control border border-line bg-canvas px-3 py-2 text-sm`, a muted `Globe` icon, one sentence "Your device is set to Berlin (GMT+1). Scholara uses Amman (GMT+3).", then secondary `sm` "Use Berlin" (spinner while saving; success toast "Saved. Scholara now uses Berlin (GMT+1).") and ghost `sm` "Keep Amman". `role="status"`. Stacks under the text below `sm`. Zone labels: the city from the IANA name plus the current offset ("GMT−8", "GMT+5:30").

## Weekdays and credits (D-069)

- **Weekday order:** every list of weekdays (study-day chips, "Repeat on", class-time selects, the month grid's header, the planner's columns, the Overview's "This week") starts on the student's week start. Labels stay `WEEKDAY_LABEL` ("Sat" / "Saturday").
- **Credits:** "3 credit hours", "1 credit hour", "6 ECTS", "7.5 ECTS" (`creditsText`), in the Course Details eyebrow. With no credit system, nothing is shown (no "0 credits"). The course form's field is labelled after the system ("Credit hours", "ECTS credits") with half steps, and is hidden with no system.

## Dates, times and numbers (D-068)

Written through `Intl` in the **browser's locale** and the **student's zone** (helpers in `lib/dates.ts` and `lib/numbers.ts`; never `toLocale*` or hand-built strings). In en-GB: "Wed 9 Dec", "Wednesday, 9 December 2026", "14 – 20 Dec 2026" (a range keeps one month name; across New Year both years), "10:00–11:30", 24-hour clock; in en-US "Dec 9", "10:00 – 11:30 AM". Numbers: "1.5 h", "87.5%", "2.4 MB" with the locale's decimal sign. The words around them ("Due tomorrow", "in 3 days", "1 h 30 min") are still English until translations exist.

## Interaction states

- **Focus:** every focusable element gets a 2px `primary-500` outline with 2px offset via a global `:focus-visible` rule (in `index.css`). Inputs use a soft ring (`ring-primary-100` + `primary-500` border) instead. Never remove focus styles without a replacement.
- **Hover:** subtle color shifts only (e.g. `primary-600` → `primary-700`, transparent → `primary-50`). Use `transition-colors`. No movement or scaling.
- **Disabled:** `opacity-50` and no pointer events (buttons); `bg-canvas text-ink-muted` (inputs).
- **Motion:** only short color/shadow transitions and loading spinners. No decorative animations.

## Icons

- Library: `lucide-react` only (stroke icons match the clean visual language).
- Sizes: `size-4` in buttons, inputs and inline text; `size-5` in navigation; `size-6` in feature/empty-state tiles.
- Color: inherit text color; inactive icons `text-ink-muted`; active `text-primary-600`.
- Decorative icons: `aria-hidden="true"`. Icon-only buttons: **must** have `aria-label`.

## Components

All in `src/components/`. Import with `@/components/ui/Button` etc. Named exports. Reuse them; don't restyle them per page. `className` on these components is for **layout only** (margin, width, grid placement), since conflicting color/padding classes are not merged.

| Component | Path | Props / variants | Notes |
|---|---|---|---|
| `Button` | `ui/Button.tsx` | `variant`: `primary` (default) · `secondary` · `ghost` · `danger` · `danger-ghost`; `size`: `sm` 32px · `md` 40px (default) · `lg` 44px; `icon` (Lucide), `iconPosition` `start`/`end`, `loading`, `fullWidth`; all native button props | Defaults to `type="button"`. Icon-only when no children: square, needs `aria-label`. **One primary button per view/section.** `danger` (filled) confirms a delete in a `ConfirmModal`; `danger-ghost` (red `danger` text, `danger-soft` hover, no fill) is every button that **starts** a delete or removes saved data: details footers, Settings' Remove buttons, "Delete course", the conversation trash icons, a custom task's trash in To Schedule (D-067). Don't add `text-danger` to a ghost button: `cn` doesn't resolve conflicts, so the ghost's `text-ink` can win. A `Link` that should look like a button uses `buttonClasses({ variant, size })` from `ui/buttonClasses.ts`. |
| `Input` | `ui/Input.tsx` | `label`, `hint`, `error`, `icon` (Lucide, left), `trailing?` (small controls inside on the right); all native input props | 40px tall, matching `md` buttons. Wires up `id`/`htmlFor`, `aria-invalid` and `aria-describedby` automatically. `trailing` adds right padding (`pr-14`) so text never runs under it; used by the top-bar search for its clear button and shortcut hint, and by `PasswordInput` (`features/auth/`) for Show/Hide. |
| `Card` | `ui/Card.tsx` | `padding`: `none` · `sm` · `md` (default) · `lg`; `tone`: `default` · `brand`; `interactive` (hover lift) | White surface, `border-line`, `rounded-card`, `shadow-card`. `tone="brand"` = light navy (`bg-primary-50`, `border-primary-100`) for **the single most important card on a page** (e.g. Today’s study plan); put white rows inside it. |
| `CardHeader` | `ui/Card.tsx` | `title`, `description?`, `action?` | Title row inside a Card (`text-h3` title, muted description, right-aligned action). |
| `Avatar` | `ui/Avatar.tsx` | `name`, `src?` (photo URL or data URL), `size`: `sm` 32px · `md` 36px (default) · `lg` 48px · `xl` 80px (Settings) | Navy circle (`bg-primary-fill`) with white initials, or the photo (`object-cover`, `alt=""`) when `src` is set; falls back to the initials if the photo fails to load. Decorative (`aria-hidden`), so always show or label the name nearby. Pass `student.avatarUrl` wherever the student's avatar appears. |
| `Logo` | `layout/Logo.tsx` | `className` (set height only) | Renders the official logo image unmodified. Sidebar uses `h-24`. |
| `PageHeader` | `layout/PageHeader.tsx` | `title`, `description?`, `eyebrow?` (small muted line above, e.g. date), `variant`: `default` · `hero`, `actions?`, `compact?` | **Start every page with it.** `h1` in `text-h1`, muted description (max `max-w-2xl`), actions right-aligned (stacked on mobile). `compact` (AI Assistant only, D-036): description visually hidden, `mb-4`; on phones and short windows the whole header is visually hidden (the `h1` stays for screen readers) and the actions are removed, so the page must offer them elsewhere. |
| `Sidebar`, `Topbar`, `ProfileMenu` | `layout/` | — | App shell, used only by `AppLayout`. See ARCHITECTURE.md → App shell. |
| `PageLoading` | `layout/PageLoading.tsx` | — | What the content area shows while a page's code loads on a cold start (D-035): nothing visible, only a screen-reader status "Loading page…". The shell stays in place; the page then shows its own skeleton. No spinner. |
| `NotificationAction`, `NOTIFICATION_TYPE_STYLE` | `notifications/` | — | The clickable notification row and per-type icon/tile colours, shared by the bell panel and the Overview reminders card. |
| `SearchCombobox` | `features/search/` | `variant` (`desktop` · `mobile`), `open`, `onOpenChange`, `inputRef`, `onChoose?` | The top-bar search. See App shell patterns → Search dropdown. |

| `Badge` | `ui/Badge.tsx` | `tone`: `neutral` (default) · `primary` · `success` · `warning` · `danger` | Small status label, `rounded-md`, `text-xs font-medium`. Always text, never color alone. Follow the colour budget: most badges are neutral. |
| `ComplexityMeter` | `ui/ComplexityMeter.tsx` | `complexity`, `className?` | Neutral complexity indicator (D-032): three rising bars (`w-1`, `h-1.5/2.5/3.5`; filled `bg-ink-muted`, empty `bg-line-strong`, `aria-hidden`) + "Low/Medium/High complexity" in `text-xs font-medium text-ink-muted`. The text is always visible, so the meaning never depends on the bars. Never uses status colours. |
| `PaceStatusTag` | `course/PaceStatusTag.tsx` | `status`, `label` (from `CourseWeekItem.statusLabel`), `className?` | Pace status from `PACE_STATUS_TONE`: On track as muted text, Needs time as a neutral `Badge`, Start today as a warning `Badge`. Shared by Overview, My Courses and Course Details. |
| `StudyEstimateMeta` | `material/StudyEstimateMeta.tsx` | `material`, `estimating?` | A material's study estimate inside a `flex flex-wrap gap-x-2` meta line (D-041): `ComplexityMeter` · "~2.5 h" · "6 chapters" (more than one) · "Edited"; "Estimating study time…" (`role="status"`) or "No estimate yet". Used by Study Materials and Course Details. Also exports `EstimatedTime` ("~2.5 h" with the spoken words for screen readers, used by the To Schedule panel too). |
| `CourseLabel` | `course/CourseLabel.tsx` | `course` (or `undefined`), `className?` | Course accent dot (decorative) + "CS301 · Title", truncated. "Unknown course" in muted text when the course is missing. Used in Assignments and Study Materials lists and details. |
| `NoCoursesNote` | `course/NoCoursesNote.tsx` | `children` (the sentence) | For a form that needs a course while the student has none (D-062): `bg-primary-50`, `rounded-control`, an `Info` icon, one sentence and the `TextLink` "Add a course". Replaces the course field or the form body; the form can't be submitted. Used by Add assignment, Add session, Add task, Upload material and Plan for me. |
| `ProgressBar` | `ui/ProgressBar.tsx` | `value` 0–100, `label`, `valueText?`, `tone`: `primary` · `success` · `warning` · `danger`; `marker?` 0–100, `size?`: `md` 8px (default) · `sm` 6px | 8px bar on a `primary-50` track. Optional `marker` = thin `bg-ink` vertical tick (white ring) sticking out above and below, e.g. "where you should be by today"; it is independent of `value`, so describe it in `valueText`. Accessible `role="progressbar"`. |
| `ProgressRing` | `ui/ProgressRing.tsx` | `value` 0–100, `className?` | 40px decorative ring (D-033): navy `primary-600` arc on a `line-strong` track, starts at the top, `aria-hidden`. Always next to text that says the same ("1 of 2 done"). |
| `EmptyState` | `ui/EmptyState.tsx` | `icon`, `title`, `description?` | Centered muted icon tile + text. Use whenever a list or card has no data. |
| `TextLink` | `ui/TextLink.tsx` | `to`, `children` | Navy link with an arrow ("View all →"), typically in `CardHeader` `action`. |
| `Select` | `ui/Select.tsx` | `label`, `hint`, `error`; all native select props; `<option>`/`<optgroup>` children | Native select styled like `Input` (40px, chevron on the right). Without a visible label, pass `aria-label`. |
| `Textarea` | `ui/Textarea.tsx` | `label`, `hint`, `error`, `rows` (default 4); native props | Same border/focus as `Input`, vertical resize. |
| `Field` | `ui/Field.tsx` (+ `ui/fieldControl.ts`) | `id`, `label`, `hint`, `error` | Shared label → control → hint/error wrapper used by `Input`, `Select`, `Textarea`. `fieldControlClasses()` and `useFieldIds()` hold the shared classes and aria wiring. |
| `SegmentedControl` | `ui/SegmentedControl.tsx` | `options` (`value`, `label`, `count?`, `icon?`), `value`, `onChange`, `label` (aria), `fullWidth`, `gridOnMobile`, `disabled`, `iconOnly` | One-of-many toggle buttons with `aria-pressed` (filters, tabs, status pickers, theme). `gridOnMobile` shows 4+ options as a 2×2 grid on phones. `icon` shows a Lucide icon before the label; `iconOnly` hides the label visually (it becomes the button's `aria-label` and tooltip), e.g. the profile menu's Theme row. |
| `Modal` | `ui/Modal.tsx` | `open`, `onClose`, `title`, `description?`, `footer?`, `size`: `md` (512px) · `lg` (672px) | Native `<dialog>` (`showModal`): focus trap, Escape, focus return. Panel `rounded-overlay` + `shadow-overlay`, `backdrop` token backdrop, header with close button, scrollable body, footer buttons right-aligned (stacked on phones). Locks page scroll. Content renders only while open; `data-autofocus` marks the first field. |
| `ConfirmModal` | `ui/ConfirmModal.tsx` | `open`, `title`, `children` (text), `confirmLabel`, `cancelLabel?`, `confirmVariant?` (`primary` default, `danger` for deletes), `onCancel`, `onConfirm` (async; spinner until it settles) | Small yes/no dialog built on `Modal`; Cancel gets focus. Used for planner overlaps, removing To Schedule items, deleting materials, removing the semester calendar and the "Leave without saving?" warning. |
| `Switch` | `ui/Switch.tsx` | `checked`, `onChange(checked)`, `label`, `description?`, `disabled?`, `disabledReason?` | On/off setting that **applies immediately**. A `role="switch"` button with `aria-checked`; label on the left (clickable), track on the right. On = `primary-fill` track with a `surface` thumb; off = `canvas` track, `line-strong` border, `ink-muted` thumb. Disabled = 60% opacity; give `disabledReason` (shown under the label) so it's clear why, e.g. "Always on". |
| `Toast` | `ui/Toast.tsx` (+ `hooks/useToast.ts`) | `toast` (`tone`: `success` · `danger`, `message`, `action?` `{ label, onClick }`), `onDismiss` | One message at a time, fixed bottom-center (full width on phones), `shadow-overlay`, close button. Success = `role="status"`, auto-hides after 8s; warning/danger = `role="alert"`, stay until dismissed unless the message sets `autoHide` (used for minor warnings like "That item is no longer available."). `useToast()` returns `{ toast, showToast, dismissToast }`; `queueToast(message)` shows a toast on the next page that opens (sign out → sign-in page, sign up → Overview). Used by the Study Planner (with Undo), Settings ("Saved"), the Overview and the sign-in page. |

Helper: `cn()` (`src/lib/cn.ts`) joins conditional class names.

**Responsive cards:** when a card's inner layout depends on the **card's** width (not the window's), mark the card `@container` and use Tailwind v4 container variants (`@lg:flex-row`). Example: deadline rows in a narrow two-column card. **Hiding a component responsively:** wrap it (`<span className="hidden sm:block"><Badge/></span>`) instead of passing `hidden` via `className`, since display classes conflict.

**Button usage guide:** `primary` for the main action (Save, Generate schedule), `secondary` for alternatives (Cancel, Export), `ghost` for low-emphasis actions in toolbars/cards ("View all"), `danger` only for destructive confirmations.

When adding a component, build it from these tokens, match the existing sizing (40px controls, `rounded-control`), and add it to this table.

## App shell patterns

- **Sidebar:** white (`bg-surface`) with `border-r border-line`, 256px wide. Logo centered in a 112px header. Nav grouped under small muted section labels (Workspace, Learning, Account). Semester info card (`bg-canvas`) pinned at the bottom. **Short windows (`short:`, ≤ 640px tall; D-034):** nav `py-3`, section gap `mb-3`, label `pb-1`, items 36px, and the semester card becomes one line, "Fall 2026 · Week 11" (week from the student record), so every item including Settings fits down to about 530px tall. Below that the nav scrolls and a 32px fade (`from-surface`) at its bottom shows while there is more below (`useHasMoreBelow`). Same in the mobile drawer.
- **Nav item:** 40px tall (36px on short windows), `rounded-control`, `text-sm font-medium`, `size-5` icon, `gap-3`.
  - **Active:** `bg-primary-50` + `text-primary-600` text/icon + a 4px navy bar on the left edge.
  - **Inactive:** `text-ink-muted`; hover `bg-canvas text-ink`.
- **Top bar:** 64px, white, `border-b border-line`, sticky. Breadcrumb in `text-sm` (parent muted, current `font-medium text-ink`).
- **Notification indicator:** 8px navy `bg-primary-600` dot (periwinkle in dark, D-032: unread isn't overdue) with a `surface`-colored ring on the bell icon, shown while anything is unread. The bell's `aria-label` includes the count ("Notifications, 5 unread").
- **Bell panel** (`NotificationBell`, D-027): the only list of notifications (there is no Notifications page).
  - Popover style (`rounded-overlay border-line bg-surface shadow-overlay`), 384px (`w-96`) anchored under the bell on the right; on phones `fixed` under the top bar with 8px side margins. Height capped with the `max-h-popover` utility (`index.css`, ≈ 70% of the screen), the list scrolls inside.
  - Header: "Notifications" + "N unread", ghost `sm` "Mark all as read" (disabled at 0). Full-width All / Unread `SegmentedControl` (Unread shows its count).
  - Rows grouped "Today" / "Earlier": type icon tile (`NOTIFICATION_TYPE_STYLE`, same as the Overview card; overdue red, grade green, deadline reminders and tips neutral, the rest navy), title (`font-semibold` when unread), message clamped to 2 lines, course code with its accent dot · relative time, and an 8px `primary-600` unread dot. Unread rows get a `bg-primary-50/60` tint (navy-tinted in light, deep navy in dark); hover `bg-canvas`.
  - A row with a destination is a link (marks read, closes, opens the item). Without one (study tips) it is a "Mark as read: …" button while unread and plain text once read, with no arrow.
  - Empty: `EmptyState` "You're all caught up". Footer link "Notification settings" → Settings, Notifications section.
  - Closes on Escape, outside click and route change; focus returns to the bell. Only one top-bar popover is open at a time.
- **Search dropdown** (`SearchCombobox`, D-029):
  - **Field:** the shared `Input` (Search icon, placeholder "Search Scholara…", `type="text"` so the browser's own Escape/✕ don't interfere). Inside on the right: a muted `kbd` hint (`⌘K` on Apple devices, `Ctrl K` elsewhere; `border-line bg-canvas text-xs`, desktop only) while empty, an icon-only ghost "Clear search" ✕ button (28px) once there is text. Wrapped in `<form role="search">`.
  - **Panel:** same surface as the bell panel (`rounded-overlay border-line bg-surface shadow-overlay`, `max-h-popover`, scrolls inside). Desktop: 480px (`w-120`), right-aligned under the field, 8px gap. Phones/tablets: under the search row, full width with 8px side margins.
  - **Groups** (Courses · Assignments & exams · Materials · Pages & settings): small muted header (`text-xs font-medium text-ink-muted`) with the count on the right. Empty query: one "Jump to" group with the sidebar pages.
  - **Row:** 36px icon tile (`rounded-control`; courses and materials use the course accent tile, assignments/exams/pages a neutral `bg-canvas text-ink-muted` tile) + title (`text-sm font-medium`, truncated) + meta line (`text-xs text-ink-muted`, parts joined with " · ", e.g. "CS315 · Lab · Due Mon 7 Dec · **Overdue**" with Overdue in `text-danger font-medium`; "CS301 · Lecture slides · PPTX"; "CS315 · Dr. Rana Saleh").
  - **Highlight:** matched words in the title use `<mark>` with `bg-primary-100 text-ink font-semibold rounded-sm` (contrast ≥ 8.5:1 in both themes).
  - **Active option** (keyboard or hover): `bg-primary-50/60`, the same tint as unread notifications (muted text 4.53:1 light / 6.34:1 dark).
  - **"See all N in …"** row (when a group has more than 5): `text-sm font-medium text-primary-600` + `ArrowRight`.
  - **States:** "Searching…" (muted `text-xs` row) while data loads; "No results for “…”" `EmptyState` with the hint "Try a course code like CS315, or part of a title."
  - **Behaviour:** WAI-ARIA combobox (focus stays in the field, `aria-activedescendant`); ↑/↓ wrap, Enter opens, Escape closes then clears, Tab leaves; "/" or Ctrl/⌘+K focuses it. Closes on outside click and route change; exclusive with the bell and profile menu.
- **Profile menu:** 288px (`w-72`) popover: `lg` avatar (photo or initials) + display name + email; a details list (`dl`, `text-xs`, muted labels left, values right, truncated with a `title` tooltip, empty optional fields hidden); the Theme row; links "Profile & settings" and "Change photo"; a divider and "Sign out".
- **Popovers/menus:** `rounded-overlay border border-line bg-surface shadow-overlay p-1.5`. Items are 36px tall, `rounded-control`, hover `bg-canvas`.
- **Profile menu Theme row:** below the user info, a "Theme" label with an icon-only `SegmentedControl` (Sun · Moon · Monitor = Light · Dark · System). Same `useTheme()` state as Settings → Appearance.
- **Mobile drawer backdrop:** `bg-backdrop`. Drawer slides in over 200ms (the only motion in the shell).
- **Loading placeholders:** static `bg-line` blocks in the shape of the content (no shimmer animation).

## Open items

- **Logo variants:** a transparent-background PNG/SVG, a horizontal version (mark + wordmark side by side) for the sidebar/top bar, and an icon-only mark for the favicon. Also, the logo's navy appears slightly darker than `#263F70`; confirm the official brand hex with the designer.
- **Favicon:** still the default Vite icon (`public/favicon.svg`). Replace once an icon-only logo file exists. Don't create one.
- **Logo in dark mode:** the logo PNG has a white background, so it shows as a white box in the dark sidebar. Needs a transparent or dark-background version from the designer. The logo and its container were intentionally **not** changed.
