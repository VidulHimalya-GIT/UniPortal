# UniPortal

IIT student intranet MVP. Next.js (App Router) full-stack app with Postgres, Drizzle ORM and Auth.js (Google sign-in limited to `@iit.ac.lk`).

Students sign in with their IIT Google account and see their day: today's classes, upcoming calendar dates, announcements and quick links, plus a full timetable filtered by programme, year and group. Department staff keep their timetables and lists in Google Sheets; UniPortal copies them in every morning.

## Documentation

| Guide | For |
|---|---|
| [Setting up on Vercel with Google sign-in](docs/setup-vercel-google.md) | Whoever deploys it: database, OAuth client, service account, env vars, cron, first admin |
| [Hosting, patching and support handover](docs/it-handover.md) | IIT IT: encryption, who hosts, who patches, support period, backups, open decisions |
| [Google Sheets templates](docs/sheets-templates.md) | Department staff who own the sheets: columns, formats, fixing rejected rows |

## What's in the app

| Page | Who | What |
|---|---|---|
| `/` | Everyone signed in | Dashboard: today's sessions, next three weeks of calendar dates, announcements, quick links |
| `/timetable` | Everyone signed in | Weekly timetable with programme, year and group filters |
| `/modules`, `/modules/<code>` | Everyone signed in | Module cards for a batch, and each module's leader, credits, assessment weighting, handbook and delivery plan |
| `/planner` | Everyone signed in | Smart day planner: classes, own plans, study slots for upcoming deadlines, clash warnings |
| `/digest` | Everyone signed in | Notice digest: AI summary of the day's notices in English, Sinhala or Tamil, by email or WhatsApp |
| Ask UniPortal | Everyone signed in | Chat panel on every page that answers from the person's own timetable, deadlines and notices (staff also get portal numbers) |
| `/search` | Everyone signed in | Search across the portal's content |
| `/admin` | `system_admin`, `admin_staff`, `content_manager` | Admin home: links to the tools each role can use |
| `/admin/users` | `system_admin` | Change a person's role or department, with a logged reason |
| `/admin/roles` | `system_admin` | Role change history |
| `/admin/audit` | `system_admin` | Audit log, filtered by table, person or process, and date |
| `/admin/sync` | `system_admin`, `admin_staff` | Connect sheets, run a sync, upload a CSV, see runs and download issues |
| `/signin` | Public | Google sign-in |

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

Create the Google OAuth client in Google Cloud console (APIs & Services > Credentials, type "Web application") with the redirect URI `http://localhost:3000/api/auth/callback/google`. For production, follow [the setup guide](docs/setup-vercel-google.md).

To use the admin pages locally, sign in once and then promote yourself: `update users set role = 'system_admin' where email = 'you@iit.ac.lk';` (with `npm run db:studio` or `psql`).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` / `npm test` / `npm run test:e2e` | Checks that CI runs on every push and PR |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Load demo programmes, timetable, calendar, documents and announcements |
| `npm run db:seed:demo` | Fuller demo for showing the portal: 5 programmes, 23 groups with clash-free timetables, 25 staff, 150 made-up users (100 students, 10 per other role), role history, sync history and audit trail. See [Demo data](#demo-data) |
| `npm run db:seed:features` | Demo data for the planner, digest and assistant, placed relative to today (run again on a demo morning) |
| `npm run db:studio` | Browse the database |

## Demo data

`npm run db:seed:demo` loads a full demo on top of `db:seed`, so every page has something to show. It is safe to re-run: records are matched on their IDs, emails or titles, and users that already exist are left alone, so role changes you make in the admin panel stick.

- Everyone in it is made up. Their emails end in `@demo.iit.ac.lk`, which is not the sign-in domain, so a real IIT account can never match a demo user or inherit its role, and nobody can sign in as one.
- The demo connected sheets are paused, so the scheduled sync never tries to read them.
- It refuses to run against a database that isn't on this machine unless you name the database host: `DATABASE_URL='postgres://...' npm run db:seed:demo -- --remote=<host>`. Only do that for a demo deployment.
- Integration and end-to-end tests don't use it: they create their own rows.

## Layout

```
src/auth.ts            Auth.js config: Google only, @iit.ac.lk only, role in the session
src/proxy.ts           Redirects signed-out users to /signin
src/db/schema.ts       Drizzle schema
src/sync/              Sheets sync: parsers, dataset templates, run engine
src/app/               Pages: dashboard, timetable, modules, search, sign-in, admin/sync; API routes for auth, cron and issue downloads
src/app/admin/sync/    Sync admin page
src/lib/               Shared server code (authz, roles, queries, time)
drizzle/               SQL migrations
docs/                  Setup, IT handover and Sheets template guides
```

## Data model and audit trail

`src/db/schema.ts` holds every table: departments, users and role changes, staff, programmes, batches, groups, modules, timetable entries, calendar events, batch reps, clubs, documents, announcements, quick links and the audit log.

- Every record that can come from a Google Sheet has an `external_id`, the stable ID the sync matches on. Row numbers are never used.
- A Postgres trigger writes every insert, update and delete on these tables to `audit_log`, with the before and after values. The log is append-only.
- Wrap writes in `withActor()` from `src/db/actor.ts` so each change is attributed to a user or to a process such as `sync:<run id>`.
- Change roles only through `changeUserRole()` in `src/lib/roles.ts`. It logs the change to `role_changes` and refuses to remove the last system admin.

Integration tests in `src/db/__tests__` run when `DATABASE_URL` is set. CI starts Postgres and runs them.

## Google Sheets sync (phase 1)

During development the department Sheets stay the source of truth. UniPortal copies them one way (Sheets to Postgres) and never writes back.

- **Admin page:** `/admin/sync` (system admins and administrative staff). Connect a sheet, run a sync now, upload a CSV in the agreed template, see every run and download its issues list for the sheet owner.
- **Schedule:** Vercel Cron calls `/api/cron/sync` daily at 06:00 Sri Lanka time (`vercel.json`; the Hobby plan allows one run a day). It needs `CRON_SECRET`.
- **Google access:** create a service account, put its key in `GOOGLE_SERVICE_ACCOUNT_JSON`, and share each sheet with the service account email as a Viewer. Staff keep editing their sheets as they do now.
- **Templates:** `src/sync/datasets.ts` lists the columns for each dataset. Headers are matched loosely ("Start Time", "start_time" and "From" all work), and extra columns are ignored. [docs/sheets-templates.md](docs/sheets-templates.md) is the staff-facing version; update it when you change a dataset.
- **Matching:** every row needs a stable ID column (for example `session_id`). Rows are matched on it, never on row numbers.
- **Bad data:** a missing required column stops the run and saves nothing. A bad row is skipped and listed with its row number, column and the reason; set `SYNC_BAD_ROW_POLICY=fail` to reject the whole run instead. Records that disappear from a sheet are reported, not deleted.
- **Audit:** every change a sync makes is logged in `audit_log` as `sync:<run id>`.
- **Order:** a full sync runs programmes, batches, groups, staff, modules, then timetable, calendar, reps, clubs and documents, so references exist first.

## AI features and digest delivery

- **Ask UniPortal** (`src/app/api/assistant`, `src/lib/assistant`) and the **digest summary** (`src/lib/digest/summarize.ts`) use the AI provider set by `AI_PROVIDER` (`src/lib/ai.ts`): `gemini` (free Google AI Studio key in `GEMINI_API_KEY`, for testing and demos with demo data only, since the free tier may use prompts for training) or `anthropic` (Claude API, `ANTHROPIC_API_KEY`, model `claude-opus-5-5` by default). The assistant only gets data the person could already see on UniPortal. Without a key the assistant says it is switched off and the digest shows a plain English list.
- Digest summaries are cached per notice set and language (`digest_cache`), so a whole cohort shares one AI call.
- **Delivery** is pluggable (`src/lib/digest/channels.ts`): email through Resend (`RESEND_API_KEY`, `DIGEST_FROM_EMAIL`) and WhatsApp through Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`). A channel switches on when its keys are set. Vercel Cron calls `/api/cron/digest` at 6 PM Sri Lanka time. Nothing is ever sent to `demo.iit.ac.lk` accounts.

## Tests

| Command | What it covers |
|---|---|
| `npm test` | Unit tests, plus integration tests against Postgres when `DATABASE_URL` is set |
| `npm run build && npm run test:e2e` | Browser tests with Playwright: sign-in redirects, the role checks, timetable filters, search, CSV import, and an axe scan of every page against WCAG 2.1 A and AA (NFR6) |

The end-to-end tests seed demo data and two users into the database in `DATABASE_URL`, then sign in by minting an Auth.js session cookie, so no Google account is needed. Use a throwaway database. Locally, set `PW_CHANNEL=chrome` to use an installed Chrome instead of downloading Chromium. CI runs everything on every pull request.

## Notes for contributors

- This uses Next.js 16, which differs from older versions (for example `proxy.ts` replaces `middleware.ts`, and Cache Components is on). Read `node_modules/next/dist/docs/` before relying on older patterns.
- Every new user starts as `student`. Promote the very first system admin in the database once (see above); after that, change roles at `/admin/users`.
- Departments are not synced. Create them in the database (see the setup guide) before sheets refer to their codes.
- `npm run db:migrate` reads `DATABASE_URL` from the shell, not `.env.local`. Vercel builds do not run migrations.
