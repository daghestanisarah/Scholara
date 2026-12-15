# Scholara — Frontend

AI-powered student assistant (university graduation project).

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
```

Other scripts: `npm run build`, `npm run preview`, `npm run lint`, `npm test` (see [tests/README.md](tests/README.md)).

## Run with a real database (Supabase, local)

The app runs on mock data by default. To run the local database (backend step 1 is in progress: the services move to it part by part, see [docs/PROGRESS.md](docs/PROGRESS.md)):

1. Install Docker. On macOS 13 (this project's Mac), Docker Desktop and OrbStack no longer install: use [Colima](https://github.com/abiosoft/colima) and the Docker CLI (`brew install colima docker`, or their release downloads in `~/.local/bin` on your `PATH`), then `colima start`.
2. `npm run db:start` starts Postgres, Auth, the API and a mail inbox (http://127.0.0.1:54324), and loads the migrations and the demo seed.
3. `cp .env.example .env.local`, set `VITE_DATA_SOURCE=supabase` and fill `VITE_SUPABASE_ANON_KEY` with the publishable key from `npm run db:status`. **Only the public key goes here, never the service-role or secret key** (the build refuses them).
4. `npm run dev`. Demo account: `lina.haddad@student.example.edu`, password `scholara-demo-local` (local only), or sign up: the confirmation and reset emails arrive in the local inbox. `npm run db:reset` reloads the demo with current dates. So far the sign-in, profile, preferences and notification settings come from the database; the rest of the app still shows mock data.
5. `npm run test:integration` runs the database tests, `npm run test:e2e:supabase` the sign-in flows in a supabase build. `npm run db:stop` (and `colima stop`) when done.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) → "The Supabase layer".

## Documentation

- [CLAUDE.md](CLAUDE.md): working rules for Claude Code sessions
- [docs/PROJECT.md](docs/PROJECT.md): product overview and scope
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): stack, structure and conventions
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md): design tokens and UI rules
- [docs/PROGRESS.md](docs/PROGRESS.md): what's done and what's next
- [docs/DECISIONS.md](docs/DECISIONS.md): technical decision log
