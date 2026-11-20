# Design System

> Status: **foundation only.** Tokens are defined. Components will be added (and documented here) when the dashboard is built.
> Source of truth for tokens: `src/index.css` (`@theme` block). Keep this file in sync with it.

## Principles

- **Clean and calm:** students use this to reduce stress. Light backgrounds, generous whitespace, one accent color.
- **Consistent:** use tokens, never raw hex values or arbitrary Tailwind values (`bg-[#123456]`).
- **Accessible:** body text contrast ≥ 4.5:1, visible focus states, icons paired with text or `aria-label`.
- **Responsive:** design mobile-first. The app must be usable at 375px wide.

## Color tokens

Defined in `src/index.css`. Each one becomes Tailwind utilities (`bg-*`, `text-*`, `border-*`, …).

### Brand: `primary` (indigo)

| Token | Hex | Typical use |
|---|---|---|
| `primary-50` | `#eef2ff` | Subtle backgrounds, icon tiles, selected rows |
| `primary-100` | `#e0e7ff` | Hover backgrounds |
| `primary-200` | `#c7d2fe` | Borders on primary elements |
| `primary-500` | `#6366f1` | Focus rings, accents |
| `primary-600` | `#4f46e5` | **Main brand color**: primary buttons, links, active nav |
| `primary-700` | `#4338ca` | Hover/pressed state of primary-600 |
| `primary-900` | `#312e81` | Dark accents |

### Neutrals / surfaces

| Token | Hex | Use |
|---|---|---|
| `canvas` | `#f8fafc` | Page background (set on `<html>`) |
| `surface` | `#ffffff` | Cards, panels, modals |
| `ink` | `#0f172a` | Primary text (default on `<html>`) |
| `ink-muted` | `#64748b` | Secondary text, captions, placeholders |
| `line` | `#e2e8f0` | Borders and dividers |

Tailwind's built-in `slate-*` scale may be used for extra neutral shades if a token is missing. Prefer adding a semantic token if it's needed repeatedly.

### Status

| Token | Hex | Use |
|---|---|---|
| `success` | `#16a34a` | Completed, synced, low complexity |
| `warning` | `#d97706` | Due soon, medium complexity |
| `danger` | `#dc2626` | Overdue, errors, high complexity |
| `info` | `#0284c7` | Informational notices |

**Assignment complexity mapping** (for reminders): Low → `success`, Medium → `warning`, High → `danger`. Always show the label text too, not just the color.

For tinted backgrounds, use opacity modifiers, e.g. `bg-danger/10 text-danger`.

## Typography

- Font: **Inter** (loaded from Google Fonts in `index.html`), with a system-font fallback. Token: `font-sans` (default).
- Scale (Tailwind defaults):

| Role | Classes |
|---|---|
| Page title | `text-2xl font-semibold` |
| Section title | `text-lg font-semibold` |
| Card title | `text-base font-medium` |
| Body | `text-sm` (app UI) / `text-base` (long-form text, e.g. summaries, chat) |
| Caption / meta | `text-xs text-ink-muted` |

## Spacing, radius, shadow

- Spacing: Tailwind's 4px scale. Page padding `p-6` (`p-4` on mobile), gap between cards `gap-4`/`gap-6`.
- Radius: `rounded-lg` for buttons/inputs, `rounded-xl` for small tiles, `rounded-2xl` for cards.
- Shadow: `shadow-sm` on cards, at most. Rely on `border-line` for separation.

## Card pattern (reference)

```tsx
<div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">…</div>
```

## Icons

- Library: `lucide-react` only.
- Sizes: `size-4` inline with text, `size-5` in buttons/nav, `size-6` for feature tiles.
- Decorative icons: `aria-hidden="true"`. Icon-only buttons: add `aria-label`.

## Components

None yet. When creating reusable components in `src/components/ui/`, list each here with its purpose and variants, e.g.:

| Component | Path | Variants / props | Notes |
|---|---|---|---|
| _(none yet)_ | | | |

## Not decided yet

- Dark mode (not planned for v1; record the decision in DECISIONS.md if added).
- Final logo / favicon (currently the default Vite favicon in `public/favicon.svg`).
- **Course accent colors:** each course has a `color` key in the data (`indigo | emerald | amber | sky | rose`, type `CourseColor`). Tailwind classes for each key (calendar blocks, badges) are chosen when the first UI uses them. Document the mapping here then.
