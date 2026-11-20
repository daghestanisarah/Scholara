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

Runtime: Node.js 26 LTS (installed via nvm), npm 11.

## Folder structure

```
frontnd/
├── CLAUDE.md               # Rules for Claude Code sessions
├── docs/                   # Permanent project documentation
├── index.html              # HTML entry (title, Inter font link)
├── public/                 # Static files served as-is (favicon)
├── src/
│   ├── main.tsx            # App entry: mounts <RouterProvider>, imports index.css
│   ├── index.css           # Tailwind import + design tokens (@theme)
│   ├── routes/
│   │   ├── router.tsx      # Route tree (createBrowserRouter)
│   │   └── paths.ts        # ROUTES constants (use these, not raw strings)
│   ├── layouts/            # Route layouts that render <Outlet /> (RootLayout, later AppLayout)
│   ├── pages/              # One component per route (HomePage, NotFoundPage, …)
│   ├── components/
│   │   ├── ui/             # Generic reusable primitives (Button, Card, Badge, Input, …)
│   │   └── layout/         # App-shell pieces (Sidebar, Topbar, PageHeader, …)
│   ├── data/mock/          # Mock data (typed), used until the backend exists
│   ├── services/           # Data-access functions; the ONLY place pages get data from
│   ├── hooks/              # Reusable custom hooks
│   ├── types/              # Shared TypeScript types (Course, Assignment, …)
│   ├── lib/                # Small pure helpers (date formatting, class merging, …)
│   └── assets/             # Images/SVGs imported from code
├── vite.config.ts          # Plugins (react, tailwindcss) + `@` alias
├── tsconfig*.json          # TS config (`@/*` path alias in tsconfig.app.json)
└── .oxlintrc.json          # Lint rules
```

Empty folders contain a `.gitkeep` so they are kept in version control. Delete it once the folder has real files.

### Where does new code go?

| You are creating… | Put it in |
|---|---|
| A new screen reachable by URL | `src/pages/XxxPage.tsx` + route in `router.tsx` + path in `paths.ts` |
| A layout with shared chrome (sidebar etc.) | `src/layouts/` |
| A generic, reusable UI element | `src/components/ui/` |
| A sidebar/topbar/header piece | `src/components/layout/` |
| A component used by only one feature | Next to its page first. Move it to `components/` once a second place needs it. If a feature grows large, group it in `src/features/<feature>/` (record that in DECISIONS.md). |
| Fake data | `src/data/mock/` |
| Fetching/changing data | `src/services/` |
| A shared type | `src/types/` |

## Routing

- Defined in `src/routes/router.tsx` using `createBrowserRouter` + `<RouterProvider>` (in `main.tsx`).
- `RootLayout` wraps all routes. `NotFoundPage` is the `errorElement`, so unknown URLs and render errors show the 404 page.
- Current routes: `/` → `HomePage` (temporary placeholder).
- **Planned:** a nested `AppLayout` (sidebar + topbar) for the authenticated app pages, with `/login` outside it.
- Always link with `ROUTES.X` from `@/routes/paths`.

## Data flow (mock now, API later)

```
Page / component  →  service function (src/services)  →  mock data (src/data/mock)
                                                     ↘  (later) fetch() to backend API
```

- Pages/components **never import mock data directly**. They call service functions.
- Service functions should be `async` and return typed data (e.g. `getCourses(): Promise<Course[]>`), even with mocks. Swapping in the real API then changes nothing above the service layer.
- State: use React's built-in state (`useState`, `useReducer`, Context) first. Adding a state library (Zustand, TanStack Query, …) is an architectural change: ask first and record it in DECISIONS.md.

## Conventions

- **Imports:** use the `@/` alias for anything in `src/` (`@/components/ui/Button`). Relative imports are fine within the same folder.
- **Components:** PascalCase file names, one component per file, `export default` for pages/layouts and named or default exports for components (stay consistent within a folder).
- **Types:** `type` imports must use `import type { … }` (`verbatimModuleSyntax` is on).
- **TypeScript:** `erasableSyntaxOnly` is on, so use union types or `as const` objects instead of `enum`s.
- **Styling:** Tailwind utility classes using design tokens only. See DESIGN_SYSTEM.md.
- **Icons:** `lucide-react` only. Decorative icons get `aria-hidden="true"`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start dev server at http://localhost:5173 |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run oxlint |
