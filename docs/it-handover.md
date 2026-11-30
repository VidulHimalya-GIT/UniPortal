# UniPortal: hosting, patching and support handover for IIT IT

For: IIT IT department (Mr Lochana)
Status: pilot (MVP). Last checked against the code on 30 November 2026, commit `2a5ea72`.

This note answers the questions IT raised during the requirements interviews:

1. Is the data encrypted?
2. Who runs the server?
3. Who applies security patches?
4. How long is the system supported?
5. How does it fit with the lecturers' Engagement Hub on SharePoint?
6. Will it be open source (MIT or Apache)?

Where something is still a decision for IIT and the UniPortal team, it is marked **Open** rather than guessed.

## 1. What the system is

| Part | What it uses | Where it is in the code |
|---|---|---|
| Web app | Next.js 16 (App Router) on Node 22 | `src/app/` |
| Database | PostgreSQL 17, accessed with Drizzle ORM | `src/db/schema.ts`, migrations in `drizzle/` |
| Sign-in | Auth.js with Google only, limited to `@iit.ac.lk` accounts | `src/auth.ts`, `src/lib/email-domain.ts` |
| Data feed | One-way copy from department Google Sheets into Postgres, daily and on demand | `src/sync/` |
| Scheduler | Vercel Cron calls `/api/cron/sync` daily at 06:00 Sri Lanka time | `vercel.json` |

The portal never writes back to Google Sheets, Blackboard, Moodle, the SOC system or the lecturers' intranet. It reads department Sheets with a read-only Google service account.

## 2. Is the data encrypted?

**In transit: yes.** 

- Browsers reach the portal over HTTPS only. Vercel issues and renews the TLS certificate automatically. A self-hosted install must put the app behind a TLS-terminating reverse proxy (for example nginx or IIS) with IIT's certificate.
- The app talks to Google (sign-in and the Sheets API) over HTTPS.
- The app talks to Postgres with the connection string in `DATABASE_URL`. For any database that is not on the same machine, that string must end in `?sslmode=require` so the connection is encrypted. Managed providers give you a string that already does this.

**At rest: yes, through the database provider.** The managed Postgres services the team would use (for example Neon or Supabase, both available through the Vercel Marketplace) encrypt storage and backups at rest. If IIT hosts the database itself, disk encryption is IIT's to switch on (for example BitLocker or LUKS on the database volume). **Open:** confirm the exact provider and record its encryption statement here once hosting is agreed.

**Inside the app:**

- **No passwords are stored.** Everyone signs in with their IIT Google account, so passwords and two-step verification stay with IIT's Google Workspace.
- **Sessions** are an encrypted, signed cookie (Auth.js JWT session, keyed by `AUTH_SECRET`). Nothing about the session is kept in the database.
- **Roles are checked on the server** on every protected page and action (`requireRole()` in `src/lib/authz.ts`), and roles are re-read from the database, so a demotion takes effect on the next request.
- **Secrets** (`AUTH_SECRET`, `AUTH_GOOGLE_SECRET`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `CRON_SECRET`, `DATABASE_URL`) live only in the host's environment variables, never in the repository. On Vercel they are stored encrypted.
- Individual columns are **not** encrypted separately inside the database. Disk-level encryption plus TLS is the standard approach for this kind of data; if IIT requires column-level encryption for a specific field, raise it before go-live.

**What personal data the portal holds** (relevant to Sri Lanka's PDPA):

| Table | Personal data |
|---|---|
| `users` | Name, IIT email, Google profile picture URL, role, last sign-in time |
| `staff` | Staff name, IIT email, title, phone (from the staff Sheet) |
| `batch_reps` | Student representative name, phone, email (from the reps Sheet) |
| `role_changes`, `audit_log` | Who changed what, with before and after values |

Students' academic records, grades and payment data are **not** stored. Timetables are linked to groups, not to individual students.

**Audit trail.** A Postgres trigger (`drizzle/0001_audit_triggers.sql`) writes every insert, update and delete on the main tables to `audit_log`, with before and after values and who made the change (a user, or a process such as `sync:<run id>`). Every role change is also written to `role_changes` with who made it and why, and the app refuses to remove the last system admin (`src/lib/roles.ts`). System admins can read both in the portal at `/admin/roles` and `/admin/audit`, filtered by table, person or process, and date.

## 3. Who runs the server?

There are two ways to host. **Open:** IIT has not chosen yet.

### Option A: the UniPortal team hosts it on Vercel (current pilot)

- App on Vercel, database on a managed Postgres provider, sign-in through a Google Cloud project.
- The team owns the Vercel and database accounts and pays for them, and gives IIT IT read access to logs and the admin pages on request.
- Nothing to install on IIT servers. IIT only provides: the Google OAuth client inside IIT's Google Workspace (so sign-in is restricted to IIT), and Viewer access on the department Sheets for the sync service account.
- Note: Vercel's free Hobby plan is for personal, non-commercial projects and allows one cron run a day. A production service for IIT should run on Vercel Pro (or IIT's own account).

### Option B: IIT hosts it

- The same code runs on any server with Node 22 and Postgres 17: `npm ci`, `npm run build`, `npm run db:migrate`, `npm start`, behind IIT's reverse proxy with HTTPS. Set `AUTH_TRUST_HOST=true` and the same environment variables as `.env.example`.
- The daily sync then needs a scheduled task on IIT's side that calls `GET https://<portal>/api/cron/sync` with the header `Authorization: Bearer <CRON_SECRET>` (Windows Task Scheduler or cron, at 06:00).
- A ready-made Docker image and install guide are planned after the MVP. They do not exist yet.

### Responsibilities

| Area | Option A (team hosts) | Option B (IIT hosts) |
|---|---|---|
| Server, OS, Node runtime | Vercel | IIT IT |
| Postgres, backups, encryption at rest | Team, through the managed provider | IIT IT |
| TLS certificate | Vercel (automatic) | IIT IT |
| App code fixes and security updates | UniPortal team | UniPortal team ships the update; IIT IT deploys it |
| Google Workspace, OAuth client, sign-in policy | IIT IT | IIT IT |
| Sheet contents and fixing rows the sync rejects | Department sheet owners | Department sheet owners |
| Granting admin and staff roles | IIT system admins in the portal | IIT system admins in the portal |
| Uptime monitoring and incident first response | Team | IIT IT |

## 4. Who applies security patches?

| Layer | Who patches | How |
|---|---|---|
| Operating system, Node runtime, TLS | Vercel (Option A) or IIT IT (Option B) | Vercel updates the platform itself. Self-hosted: normal OS patch cycle, stay on a supported Node LTS. |
| Postgres engine | Managed provider (Option A) or IIT IT (Option B) | Minor versions are applied by the provider. Self-hosted: apply Postgres 17 minor releases. |
| App dependencies (Next.js, Auth.js, Drizzle, etc.) | UniPortal team | See the routine below. |
| Google sign-in and Workspace | IIT IT (Google maintains the service) | Nothing to patch; keep the OAuth client secret rotated. |

**Patching routine the team commits to** (Open: confirm in the support agreement):

1. **Critical security advisories** (for example a Next.js or Auth.js advisory rated high or critical): patch, run CI, deploy within **3 working days** of the fix being published. Self-hosted: the team publishes the fixed version and tells IIT IT the same day.
2. **Monthly maintenance:** run `npm audit` and `npm outdated`, update dependencies, run the full CI check (lint, type check, tests against Postgres, production build), then deploy.
3. **Every change** goes through a pull request and must pass CI (`.github/workflows/ci.yml`) before it reaches `main`. Vercel builds a preview of each pull request so it can be checked before release.
4. **Database changes** are versioned SQL migrations in `drizzle/` and are applied with `npm run db:migrate` before the new version goes live. Migrations are additive where possible so a rollback of the app does not need a database rollback.

**Rotating secrets.** If a secret leaks or a team member leaves: create a new value, update it in the host's environment variables, redeploy. Rotating `AUTH_SECRET` signs everyone out, which is safe. Rotate the service account key in Google Cloud (create the new key, update `GOOGLE_SERVICE_ACCOUNT_JSON`, then delete the old key).

## 5. How long is it supported?

**Open, for the agreement between IIT and the team.** The team's proposal:

- **Pilot period** (until the end of the pilot semester): bug fixes and security patches at no charge, best-effort response in working hours.
- **After the pilot:** a support period agreed in writing (suggested minimum 12 months), covering security patches, bug fixes and critical errors. New features are separate.
- **Suggested response times** for that period:

| Severity | Example | First response | Target fix |
|---|---|---|---|
| Critical | Nobody can sign in; data exposed | 4 working hours | 1 working day |
| High | Timetable or sync broken for a whole programme | 1 working day | 3 working days |
| Normal | A page error for some users, wrong label | 3 working days | Next monthly release |

- **If support ends**, IIT keeps a working system: the code, the migrations and these docs are in the repository, the data is in a standard Postgres database IIT can export with `pg_dump`, and the department Sheets remain the source of truth for synced data.

**How IT reports a problem:** **Open**, to be agreed (email address or ticket queue). Useful details: the page URL, the time, the user's role, and for sync problems the run listed on `/admin/sync`.

## 6. Backups and recovery

- **Option A:** the managed provider keeps automatic backups with point-in-time restore. **Open:** record the provider's retention period here.
- **Option B:** IIT runs a nightly `pg_dump` and keeps copies off the server.
- **Sheets-sourced data** (programmes, batches, groups, staff, modules, timetable, calendar, reps, clubs, documents) can be rebuilt at any time by running a full sync from `/admin/sync`.
- **Data only in the portal** (users and their roles, role changes, audit log, announcements, quick links, sync settings) needs the database backup.

## 7. Monitoring

- `/admin/audit` shows every change to the data, and `/admin/roles` every role change, for system admins.
- `/admin/sync` lists every sync run with start and end time, counts, status (succeeded, partial or failed) and a downloadable issues list. A failed scheduled run shows there the next morning.
- Vercel (Option A) keeps request and function logs, including errors from the cron job. Self-hosted, the app logs to standard output.
- **Open:** an uptime check on the home page (any free uptime monitor) with alerts to the team and to IT.

## 8. Engagement Hub on SharePoint

The portal does not replace or copy the lecturers' Engagement Hub. The plan is a link to it from the portal's quick links (the `quick_links` table supports per-role links, so it can be shown to lecturers only). No SharePoint integration or Microsoft account sign-in is planned.

## 9. Licence

**Open.** IT suggested an open-source licence such as MIT or Apache 2.0. The repository has no licence file yet, so by default all rights are reserved by the authors. The team needs to decide the licence (and how it fits the planned commercial model) before the code is shared outside the team. All runtime dependencies are open source under permissive licences: Next.js, React, Zod and PapaParse (MIT), Auth.js (ISC), Drizzle and google-auth-library (Apache 2.0), and the `postgres` driver (Unlicense, public domain).

## 10. Before go-live checklist for IT

- [ ] Hosting option chosen (A or B) and owner named
- [ ] Database provider or server chosen; encryption at rest and backup retention recorded in section 2 and 6
- [ ] Google OAuth client created inside IIT's Google Workspace (see [setup guide](setup-vercel-google.md))
- [ ] Sync service account email given Viewer access on each department Sheet
- [ ] First system admin set (see the setup guide)
- [ ] Support period, response times and contact channel agreed (section 5)
- [ ] Licence decided (section 9)
- [ ] Engagement Hub link added for lecturers
