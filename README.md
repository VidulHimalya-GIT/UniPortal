# UniPortal

IIT student intranet MVP. Next.js (App Router) full-stack app with Postgres, Drizzle ORM and Auth.js (Google sign-in limited to `@iit.ac.lk`).

## Getting started

Requirements: Node 22, Docker (for Postgres).

```bash
npm install
cp .env.example .env.local      # fill in AUTH_SECRET and the Google OAuth client
docker compose up -d            # Postgres on localhost:5432
npm run db:migrate              # apply migrations in ./drizzle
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
| `npm run db:studio` | Browse the database |

## Layout

```
src/auth.ts            Auth.js config: Google only, @iit.ac.lk only, role in the session
src/proxy.ts           Redirects signed-out users to /signin
src/db/schema.ts       Drizzle schema
src/lib/               Shared server code
drizzle/               SQL migrations
```

## Notes for contributors

- This uses Next.js 16, which differs from older versions (for example `proxy.ts` replaces `middleware.ts`, and Cache Components is on). Read `node_modules/next/dist/docs/` before relying on older patterns.
- Every new user starts as `student`. Promote the first admin directly in the database until the admin console lands.
