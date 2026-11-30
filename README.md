# UniPortal

IIT student intranet MVP. Next.js (App Router) full-stack app with Postgres, Drizzle ORM and Auth.js (Google sign-in limited to `@iit.ac.lk`).

## Getting started

Requirements: Node 22, Docker (for Postgres).

```bash
npm install
cp .env.example .env.local      # fill in AUTH_SECRET and the Google OAuth client
docker compose up -d            # Postgres on localhost:5432
npm run db:migrate              # apply migrations in ./drizzle
npm run db:seed                 # optional: demo data (made-up names)
npm run dev                     # http://localhost:3000
```

Create the Google OAuth client in Google Cloud console (APIs & Services > Credentials, type "Web application") with the redirect URI `http://localhost:3000/api/auth/callback/google`. Add the Vercel preview and production URLs later.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` / `npm test` | Checks that CI runs on every push and PR |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Load demo programmes, timetable, calendar, documents and announcements |
| `npm run db:studio` | Browse the database |

## Layout

```
src/auth.ts            Auth.js config: Google only, @iit.ac.lk only, role in the session
src/proxy.ts           Redirects signed-out users to /signin
src/db/schema.ts       Drizzle schema
src/lib/               Shared server code
drizzle/               SQL migrations
```

## Data model and audit trail

`src/db/schema.ts` holds every table: departments, users and role changes, staff, programmes, batches, groups, modules, timetable entries, calendar events, batch reps, clubs, documents, announcements, quick links and the audit log.

- Every record that can come from a Google Sheet has an `external_id`, the stable ID the sync matches on. Row numbers are never used.
- A Postgres trigger writes every insert, update and delete on these tables to `audit_log`, with the before and after values. The log is append-only.
- Wrap writes in `withActor()` from `src/db/actor.ts` so each change is attributed to a user or to a process such as `sync:<run id>`.
- Change roles only through `changeUserRole()` in `src/lib/roles.ts`. It logs the change to `role_changes` and refuses to remove the last system admin.

Integration tests in `src/db/__tests__` run when `DATABASE_URL` is set. CI starts Postgres and runs them.

## Notes for contributors

- This uses Next.js 16, which differs from older versions (for example `proxy.ts` replaces `middleware.ts`, and Cache Components is on). Read `node_modules/next/dist/docs/` before relying on older patterns.
- Every new user starts as `student`. Promote the first admin directly in the database until the admin console lands.
