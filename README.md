# Scholara — Frontend

AI-powered student assistant (university graduation project).

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
```

Other scripts: `npm run build`, `npm run preview`, `npm run lint`, `npm test` (see [tests/README.md](tests/README.md)).

## Run with a real database (Supabase, local)

The app runs on mock data by default. To run the local database instead:

1. Install Docker. On macOS 13 (this project's Mac), Docker Desktop and OrbStack no longer install: use [Colima](https://github.com/abiosoft/colima) and the Docker CLI (`brew install colima docker`, or their release downloads in `~/.local/bin` on your `PATH`), then `colima start`.
2. `npm run db:start` starts Postgres, Auth, the API and a mail inbox (http://127.0.0.1:54324), and loads the migrations and the demo seed.
3. `cp .env.example .env.local`, set `VITE_DATA_SOURCE=supabase` and fill `VITE_SUPABASE_ANON_KEY` with the publishable key from `npm run db:status`. **Only the public key goes here, never the service-role or secret key** (the build refuses them).
4. `npm run dev`. Demo account: `lina.haddad@student.example.edu`, password `scholara-demo-local` (local only), or sign up: the confirmation and reset emails arrive in the local inbox. `npm run db:reset` reloads the demo with current dates. Everything is saved in the database, except uploaded files, the Moodle connection and the AI features (see [docs/PROGRESS.md](docs/PROGRESS.md)).
5. `npm run test:integration` runs the database tests, `npm run test:e2e:supabase` the main flows, every page and an empty account in a supabase build. `npm run db:stop` (and `colima stop`) when done.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) → "The Supabase layer".

## Put it online

The app is hosted on **Cloudflare Workers** (free for static files; it supports our security headers and page addresses like `/planner`) with a **Supabase** project as the database. The full beginner's guide, with every setting and where it goes, is [docs/ARCHITECTURE.md → "Putting Scholara online"](docs/ARCHITECTURE.md#putting-scholara-online-d-063). In short:

1. **Supabase project** in Frankfurt (`eu-central-1`; the region can't be changed later).
2. **Tables:** `npx supabase login`, `npx supabase link`, `npx supabase db push --remote --dry-run`, then `npx supabase db push --remote`. **Never** load `supabase/seed.sql` there: no `--include-seed`, no `db reset --remote`.
3. **Sign-in settings:** keep "Confirm email" on.
4. **Cloudflare:** Workers & Pages → Create application → this repository, name `scholara`, build command `npm run build`. Add the **build** variables and switch preview builds off:

   | Variable | Value |
   |---|---|
   | `VITE_DATA_SOURCE` | `supabase` (a hosted build without it is refused) |
   | `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | the publishable key, **never** the secret or `service_role` key |

5. **Addresses:** put the site's address in Supabase → Authentication → URL Configuration (Site URL and the three redirect URLs).
6. **Emails:** connect a real email provider (SMTP) in the Supabase dashboard before real students sign up. The built-in one only writes to your own Supabase team, about 2 emails an hour.
7. **Check:** sign up, confirm the email, reset the password, add a course, reload, look at the security headers, open an uploaded PDF. The full checklist is in step 7 of the guide.

After that, every push to `main` publishes a new version.

## Documentation

- [CLAUDE.md](CLAUDE.md): working rules for Claude Code sessions
- [docs/PROJECT.md](docs/PROJECT.md): product overview and scope
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): stack, structure and conventions
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md): design tokens and UI rules
- [docs/PROGRESS.md](docs/PROGRESS.md): what's done and what's next
- [docs/DECISIONS.md](docs/DECISIONS.md): technical decision log
