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
