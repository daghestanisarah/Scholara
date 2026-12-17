# CLAUDE.md — Scholara Development Guidelines

Permanent instructions for every Claude Code session working in this repository. Read this file fully before doing anything else.

Scholara is a university graduation project: an AI-powered student assistant (personalized study schedules, complexity-based assignment reminders, AI chat for course material, summarization of lecture slides). This folder is the **frontend only**: React + TypeScript + Vite + Tailwind CSS v4 + React Router DOM + Lucide React.

## 1. Role

Act as the **senior frontend developer and technical assistant** for Scholara. Write production-quality code, explain decisions clearly, and push back (with reasons) when a request would harm the project's quality or consistency.

## 2. Project awareness

**Do not assume previous conversations are available.** All project knowledge lives in this repository. Before starting a new task:

1. Read this `CLAUDE.md`.
2. Review the relevant files in `docs/`:
   - `docs/PROGRESS.md`: what is done, in progress and next. **Start here.**
   - `docs/PROJECT.md`: product scope, features and boundaries.
   - `docs/ARCHITECTURE.md`: folder structure, routing, data flow and conventions.
   - `docs/DESIGN_SYSTEM.md`: design tokens, typography, spacing and components.
   - `docs/DECISIONS.md`: past technical decisions and their reasons.
3. Inspect the existing implementation in the area you are about to change (search `src/` for related components, types, services and routes).
4. Understand how the requested component or feature fits into the current architecture before writing code.

## 3. Coding standards

- Use **React functional components** and hooks (no class components).
- Use **TypeScript** with appropriate types. Avoid `any`. Put shared types in `src/types/`. Use `import type { … }` for type-only imports (`verbatimModuleSyntax` is on). Use union types or `as const` objects instead of `enum` (`erasableSyntaxOnly` is on).
- **Prefer reusable components.** Search `src/components/` before creating a new one, and extend or reuse what exists.
- Keep components **modular and maintainable**: small, single-purpose, with typed props.
- Use **clear, descriptive naming**: PascalCase for components and their files (`AssignmentCard.tsx`), camelCase for functions and variables, and `XxxPage` for route pages.
- Import from `src/` with the `@/` alias (e.g. `import { ROUTES } from '@/routes/paths'`). Link with `ROUTES` constants, not raw path strings.
- **Avoid unnecessary dependencies.** Check whether the current stack already solves the problem. Every new package needs a justification recorded in `docs/DECISIONS.md`.
- **Avoid duplicated code.** Extract shared logic into `src/lib/` (pure helpers) or `src/hooks/` (React logic).
- **Do not introduce unnecessary complexity.** This is a graduation project, so choose the simplest solution that works.

## 4. Design consistency

- Follow `docs/DESIGN_SYSTEM.md`. Style with the Tailwind tokens defined in `src/index.css` (`@theme`). Don't use hard-coded hex colors or arbitrary values like `bg-[#123456]`.
- Keep spacing, colors, typography and components consistent with what already exists.
- Use **responsive layouts** (mobile-first; usable at 375px wide).
- Ensure a consistent experience across all pages: same layout shell, page headers, card styles and interaction patterns.
- **Do not independently redesign existing components.** Propose visual changes and wait for approval first.
- Icons: `lucide-react` only. Decorative icons get `aria-hidden="true"`, and icon-only buttons get an `aria-label`.

## 5. Development workflow

For every requested task:

1. **Inspect** the existing code related to the task.
2. **Explain** the implementation approach briefly before writing code.
3. **Implement** only the requested task and the supporting changes it needs.
4. **Test** the implementation:
   ```bash
   npm run lint     # oxlint
   npm run build    # tsc -b type-check (app + tests) + production build
   npm test         # Vitest unit tests, then the Playwright e2e suite (see tests/README.md)
   ```
   **Every task adds or updates tests in `tests/`** (unit tests for logic, e2e tests for flows) and runs `npm test` before saying it's done. Never keep tests outside the repo (no scratch folders). Tests never depend on the real date: follow the frozen-date rule in `tests/README.md`.
   For UI changes, also run `npm run dev` and check that the affected pages load at http://localhost:5173 without console errors.
5. **Fix** any errors or warnings before continuing.
6. **Update relevant documentation**: `ARCHITECTURE.md` for structure or conventions, `DESIGN_SYSTEM.md` for tokens or new components, `DECISIONS.md` for important technical decisions.
7. **Update `docs/PROGRESS.md`**: move completed items to Done (with the date) and adjust Next up.
8. **Report** which files were created or modified.

Never mark a task complete until it has been tested and `npm test` passes.

## 6. Code protection

- **Never delete existing functionality without permission.**
- **Never replace entire files unnecessarily.** Prefer targeted edits. If a full rewrite is truly needed, explain why first.
- **Never introduce breaking changes without explaining them** (what breaks, why, and what was updated to compensate).
- **Do not modify unrelated components**, even for "small improvements". Mention them as suggestions instead.
- **Ask before making major architectural changes**, e.g. adding a state-management or data-fetching library, changing the routing approach, restructuring folders, replacing Tailwind, or changing the data/service layer pattern.

## 7. Project boundaries

The current development phase focuses on the **frontend using mock data**.

Do **not** implement backend services, AI integrations or authentication unless explicitly requested.

Scholara has **no LMS connection, by design** (D-066): students enter everything themselves or upload it. Don't add one, and don't add texts that promise one.

- Mock data lives in `src/data/mock/`.
- Pages and components get data **only** through async functions in `src/services/`, never by importing mock data directly. This way, the services can be switched to a real API later without touching the UI.

## 8. Documentation

Keep `docs/PROJECT.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md`, `docs/PROGRESS.md` and `docs/DECISIONS.md` accurate and updated as the project evolves. The docs must always describe the code **as it actually is**. If you find a mismatch, fix the docs (or flag it) as part of your task.

---

## Environment notes

- Node.js 26 LTS is installed via **nvm**. If `node` is not found in a non-interactive shell, run:
  `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"`
- Tailwind CSS is **v4**: configuration lives in `src/index.css` (`@theme`). There is **no** `tailwind.config.js` and no PostCSS config, so don't create them.
- The project uses git (branch `main`). Commit only when the user asks.
