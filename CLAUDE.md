# CLAUDE.md — Scholara Frontend

Instructions for every Claude Code session working in this repository. Read this file fully before doing anything else.

## What this is

Scholara is a university graduation project: an AI-powered student assistant (study schedules, complexity-based reminders, AI chat, material summarization, Moodle integration). This folder is the **frontend only** (React + TypeScript + Vite + Tailwind CSS v4 + React Router + Lucide React).

## Before you start

1. **Read the docs before any significant change.** In order:
   - `docs/PROGRESS.md`: what is done, what is in progress, what comes next. **Start here.**
   - `docs/PROJECT.md`: product scope, features and boundaries.
   - `docs/ARCHITECTURE.md`: folder structure, routing, data flow and conventions.
   - `docs/DESIGN_SYSTEM.md`: colors, typography, spacing and component rules.
   - `docs/DECISIONS.md`: past technical decisions and why they were made.
2. Look at the existing code in the area you are about to change before writing new code.

## Rules

- **Follow the existing architecture and design system.** Put files where `docs/ARCHITECTURE.md` says they go. Style with the Tailwind tokens in `src/index.css` / `docs/DESIGN_SYSTEM.md`. Don't use hard-coded hex colors or one-off styles.
- **Preserve existing functionality.** Don't break or remove working features, routes or components unless the task requires it.
- **Never overwrite existing work without a good reason.** Prefer targeted edits over rewriting files. If a rewrite is truly needed, explain why first.
- **Avoid unnecessary dependencies.** Check whether the current stack already solves the problem. Any new package needs a justification recorded in `docs/DECISIONS.md`.
- **Avoid duplicated components.** Search `src/components/` before creating a component. Extend or reuse existing ones.
- **Ask before major architectural changes**, e.g. adding a state-management library, changing the routing approach, restructuring folders, replacing Tailwind, or adding a backend/API layer pattern.
- **Respect project boundaries** (see `docs/PROJECT.md`). Until told otherwise: no real backend, no real AI calls, no real Moodle integration. Use mock data from `src/data/mock/` accessed through `src/services/`.
- **Keep it appropriate for a graduation project.** Choose the simplest solution that works and avoid overengineering.

## Testing before marking anything complete

Run all of these, and fix any failures, before saying a task is done:

```bash
npm run lint     # oxlint
npm run build    # tsc -b type-check + production build
```

For UI changes, also run `npm run dev` and check that the affected pages load at http://localhost:5173 without console errors.

## Keeping documentation in sync

- **After each major task:** update `docs/PROGRESS.md` (move items to Done, add the date, note what's next).
- **After any important technical decision** (new dependency, new pattern, deviation from the docs): add an entry to `docs/DECISIONS.md`.
- **When the code changes structure, tokens or conventions:** update `ARCHITECTURE.md` / `DESIGN_SYSTEM.md` in the same task. The docs must always describe the code as it actually is.

## Environment notes

- Node.js is installed via **nvm** (Node 26 LTS). If `node` is not found in a non-interactive shell, run:
  `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"`
- Import from `src/` with the `@/` alias (e.g. `import { ROUTES } from '@/routes/paths'`).
- Tailwind CSS is **v4**: configuration lives in `src/index.css` (`@theme`). There is **no** `tailwind.config.js` and no PostCSS config, so don't create them.
