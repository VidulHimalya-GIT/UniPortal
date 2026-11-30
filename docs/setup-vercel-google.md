# Setting up UniPortal on Vercel with Google sign-in

For the short go-live list for `uniportal.live`, see [deploy-uniportal-live.md](deploy-uniportal-live.md).

This guide takes UniPortal from the repository to a working deployment: database, Google sign-in for `@iit.ac.lk` accounts, the Google Sheets sync, and the daily cron job. Allow about an hour the first time.

You need:

- Owner access to the GitHub repository
- A Vercel account (Pro for a production service; Hobby is for personal, non-commercial projects)
- A Google Cloud project, ideally created **inside IIT's Google Workspace organisation** by IIT IT, so sign-in can be made "Internal" (IIT accounts only)
- Node 22 on your own machine, to run the database migrations

Every environment variable mentioned here is listed, with comments, in [`.env.example`](../.env.example).

## 1. Create the database

1. In Vercel, open **Storage** (or the **Marketplace**) and add a Postgres database, for example Neon. Choose a region close to Sri Lanka, such as Singapore.
2. Connect it to the UniPortal project. Vercel adds the connection string as an environment variable. If it is not called `DATABASE_URL`, add `DATABASE_URL` yourself with the same value.
3. Check the string ends with `?sslmode=require` (or includes it). This keeps the connection encrypted.
4. Use any other Postgres 17 host the same way: all the app needs is `DATABASE_URL`.

## 2. Apply the migrations

Production deploys on Vercel apply pending migrations automatically: `vercel.json` sets the build command to `npm run vercel-build`, which runs `drizzle-kit migrate` before `next build` when `VERCEL_ENV` is `production`. It uses `MIGRATION_DATABASE_URL`, else `DATABASE_URL_UNPOOLED` (added by the Neon integration), else `DATABASE_URL`. Preview deploys never touch the database. Set `SKIP_DB_MIGRATE=1` to turn this off.

To run them by hand instead (for example outside Vercel):

```bash
npm ci
DATABASE_URL='postgres://...?sslmode=require' npm run db:migrate
```

If your provider offers both a pooled and a direct connection string, use the direct one here. `npm run db:migrate` does not read `.env.local`, so pass the variable in the command as shown.

**Do not run `npm run db:seed` against production once real students use it.** It loads made-up demo programmes, staff and timetables. For a demo deployment use `npm run db:seed:demo` (see the README's "Demo data" section).

## 3. Create the Google sign-in (OAuth) client

In [Google Cloud console](https://console.cloud.google.com/) for your project:

1. **APIs & Services > OAuth consent screen** (shown as **Google Auth Platform** in newer consoles):
   - User type: **Internal** if the project belongs to IIT's Workspace. This alone stops non-IIT accounts. If you cannot choose Internal, choose External and keep it in testing or publish it; the app still rejects any account that is not `@iit.ac.lk`.
   - App name "UniPortal", support email, and the IIT logo if wanted.
   - Scopes: only `openid`, `email` and `profile`. The app asks for nothing else.
2. **APIs & Services > Credentials > Create credentials > OAuth client ID**:
   - Application type: **Web application**
   - Authorised JavaScript origins: `https://<your-domain>` (and `http://localhost:3000` for development)
   - Authorised redirect URIs: `https://<your-domain>/api/auth/callback/google` (and `http://localhost:3000/api/auth/callback/google`)
3. Copy the client ID and secret into Vercel as `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

**Preview deployments:** Google needs every redirect URI listed exactly and does not accept wildcards, while each Vercel preview gets a new URL. Sign-in therefore works only on URLs you register. Register the production domain and, if you test on previews, the stable branch URL Vercel shows for that branch (for example `https://uniportal-git-<branch>-<team>.vercel.app/api/auth/callback/google`).

How the app enforces IIT-only sign-in (`src/auth.ts`):

- It asks Google to show only accounts on `ALLOWED_EMAIL_DOMAIN` (the `hd` parameter).
- It then checks, on the server, that the account's email is verified and ends in `@` + `ALLOWED_EMAIL_DOMAIN`. Anyone else is turned back to the sign-in page.
- Every new account starts as a `student`.

## 4. Create the Sheets sync service account

1. In the same Google Cloud project, **APIs & Services > Library**, enable the **Google Sheets API**.
2. **IAM & Admin > Service accounts > Create service account**, name it for example `uniportal-sync`. It needs no project roles.
3. Open it, **Keys > Add key > Create new key > JSON**. A file downloads. If key creation is blocked, IIT's Workspace has an organisation policy against service account keys; ask IIT IT to allow it for this project.
4. Put the whole JSON file into Vercel as `GOOGLE_SERVICE_ACCOUNT_JSON`. Either paste the raw JSON, or base64 it first (`base64 -w0 key.json`); the app accepts both.
5. Note the service account's email (it looks like `uniportal-sync@<project>.iam.gserviceaccount.com`). Each department shares its sheet with this address as a **Viewer**. The app only ever asks for read-only access (`spreadsheets.readonly`).
6. Delete the downloaded key file from your machine once it is in Vercel.

## 5. Set the environment variables in Vercel

**Project > Settings > Environment Variables**, for Production (and Preview if you use previews):

| Variable | Value |
|---|---|
| `DATABASE_URL` | From step 1, with `sslmode=require` |
| `AUTH_SECRET` | A random secret: run `npx auth secret` and copy the value |
| `AUTH_GOOGLE_ID` | From step 3 |
| `AUTH_GOOGLE_SECRET` | From step 3 |
| `ALLOWED_EMAIL_DOMAIN` | `iit.ac.lk` |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | From step 4 |
| `CRON_SECRET` | A random string of at least 16 characters, for example from `openssl rand -hex 32` |
| `SYNC_BAD_ROW_POLICY` | `skip` (import good rows, list bad ones) or `fail` (reject the whole run if any row is bad) |

Use a different `AUTH_SECRET` for Preview and Production. Changing it later signs everyone out, which is harmless.

## 6. Deploy

1. **Add New > Project**, import the GitHub repository. Vercel detects Next.js; keep the default build settings.
2. `vercel.json` already runs functions in Singapore (`sin1`). If your database is elsewhere, change `regions` there to the closest region.
3. Deploy. Every push to `main` deploys to production, and every pull request gets a preview.
4. Under **Settings > Domains**, add the portal's domain. Then make sure step 3's redirect URI uses that exact domain.

## 7. The daily sync (Vercel Cron)

`vercel.json` already schedules `GET /api/cron/sync` at `30 0 * * *` (00:30 UTC, which is 06:00 in Sri Lanka). Vercel sends `Authorization: Bearer $CRON_SECRET` with the request, and the route refuses any call without it. Nothing else to configure: once `CRON_SECRET` is set and the project is deployed, the job appears under **Settings > Cron Jobs**.

The job syncs every enabled sheet in a fixed order (programmes, batches, groups, staff, modules, timetable, calendar, reps, clubs, documents), so records exist before others refer to them. Admins can also run any sheet on demand from `/admin/sync`.

The Hobby plan allows only one cron run a day; Pro allows more if you change the schedule.

## 8. First-time data

**Make yourself the first system admin.** Sign in once so your account exists, then in the database (Neon's SQL editor, `npm run db:studio`, or `psql`):

```sql
update users set role = 'system_admin' where email = 'your.name@iit.ac.lk';
```

You can open `/admin/sync` straight away, because admin pages check the role in the database on every request. Sign out and back in to see the Admin link in the header, which reads the role saved at sign-in. This SQL step is only for the very first admin. After that, change roles at `/admin/users`, which asks for a reason, logs every change (see `/admin/roles`) and refuses to remove the last system admin. The available roles are `student`, `lecturer`, `batch_rep`, `content_manager`, `admin_staff` and `system_admin`. `/admin/sync` is open to `system_admin` and `admin_staff`; only `system_admin` can connect or switch off sheets, and only `system_admin` can open users and roles, role history and the audit log.

**Add the departments.** Departments are not synced from a sheet. Sheets refer to them by a short code in `department_code`, so create the ones you need:

```sql
insert into departments (code, name) values
  ('SOC', 'School of Computing'),
  ('SRU', 'Student Representative Union'),
  ('REG', 'Registry')
on conflict (code) do update set name = excluded.name;
```

**Connect the sheets.** On `/admin/sync`, under **Connect a sheet**, paste each sheet's link, pick its dataset, enter the tab name (for example `Timetable`) and the owner's email, then **Run now**. See the [Sheets template guide](sheets-templates.md) for what each sheet must contain. Connect them in the order in section 7 the first time.

## 9. Running it outside Vercel

The app is a standard Next.js server. On any machine with Node 22 and access to Postgres 17:

```bash
npm ci
npm run build
DATABASE_URL=... npm run db:migrate
npm start            # listens on port 3000
```

Set the same environment variables as step 5, plus `AUTH_TRUST_HOST=true` so Auth.js accepts the host name it is served on. Put it behind a reverse proxy with HTTPS, and register `https://<that-host>/api/auth/callback/google` in step 3. Replace Vercel Cron with a scheduled task that runs at 06:00:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<that-host>/api/cron/sync
```

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Google says `redirect_uri_mismatch` | The URL you are on is not in the client's redirect URIs exactly (check https, domain and the `/api/auth/callback/google` path) |
| Back on the sign-in page after choosing an account | The account is not on `ALLOWED_EMAIL_DOMAIN`, or its email is not verified |
| Every page errors with `DATABASE_URL is not set` | The variable is missing for this environment (Production vs Preview) |
| A sync run says "Could not read the sheet" | The sheet is not shared with the service account email, the Sheets API is not enabled, or the tab name is wrong |
| Cron job returns 401 | `CRON_SECRET` is missing or was changed without redeploying |
| `/admin/sync` shows "forbidden" | Your role in the `users` table is not `system_admin` or `admin_staff` |
