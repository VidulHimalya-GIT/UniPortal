# Go-live checklist: uniportal.live on Vercel

The short, ordered list of clicks for putting UniPortal live at `https://uniportal.live`. The [full setup guide](setup-vercel-google.md) explains each step in more depth.

What the repository already handles, so you don't have to:

- `vercel.json` pins the Next.js preset, runs functions in Singapore (`sin1`) and schedules the daily Sheets sync (06:00 Sri Lanka time).
- Every **Production** deploy applies pending database migrations before building (`scripts/vercel-build.mjs`). Preview deploys never touch the database. You don't need to run migrations from your own machine.
- The database client works with Neon's pooled connection string.

Do the steps in this order. Steps 1 to 4 take about 30 minutes.

## 1. Import the project into Vercel

1. Vercel > **Add New > Project** > import `VidulHimalya-GIT/UniPortal`. Keep the detected settings (the build command comes from `vercel.json`).
2. Don't deploy yet if Vercel lets you skip; if it deploys straight away, the first build fails because there is no database. That is expected, and step 5 redeploys.

## 2. Create the database (Neon, Singapore)

1. In the project: **Storage > Create Database > Neon (Postgres)**. Region: **Singapore (aws-ap-southeast-1)**. The free plan is enough to start.
2. Connect it to the UniPortal project for **Production** and **Preview**. Vercel adds `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) for you. Both are used: the app reads `DATABASE_URL`, migrations use `DATABASE_URL_UNPOOLED`.

If you create the database on neon.tech directly instead, add `DATABASE_URL` (the pooled string) and `DATABASE_URL_UNPOOLED` (the direct string) yourself, both ending in `?sslmode=require`.

**Never run `npm run db:seed` against this database once real students use it.** It loads made-up demo data. For a demo deployment, `npm run db:seed:demo` is the supported way to fill it (see the README's "Demo data" section).

## 3. Create the Google sign-in client

[Google Cloud console](https://console.cloud.google.com/), ideally in a project inside IIT's Google Workspace:

1. **Google Auth Platform > Branding / Audience**: app name `UniPortal`, audience **Internal** if offered (IIT accounts only), otherwise **External** and publish it. Scopes: `openid`, `email`, `profile` only.
2. **Clients > Create client > Web application**:
   - Authorised JavaScript origins:
     - `https://uniportal.live`
     - `http://localhost:3000`
   - Authorised redirect URIs:
     - `https://uniportal.live/api/auth/callback/google`
     - `http://localhost:3000/api/auth/callback/google`
3. Copy the **Client ID** and **Client secret** for step 4.

Sign-in works only on `uniportal.live` (and localhost), not on `*.vercel.app` preview URLs, unless you add those exact URLs too.

## 4. Set the environment variables

Vercel > project > **Settings > Environment Variables**, environment **Production** (and Preview if you will test previews):

| Name | Value |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Added by step 2 already |
| `AUTH_SECRET` | Output of `npx auth secret` (or `openssl rand -base64 33`). Use a different one for Preview. |
| `AUTH_GOOGLE_ID` | Client ID from step 3 |
| `AUTH_GOOGLE_SECRET` | Client secret from step 3 |
| `ALLOWED_EMAIL_DOMAIN` | `iit.ac.lk` |
| `CRON_SECRET` | Output of `openssl rand -hex 32` |
| `SYNC_BAD_ROW_POLICY` | `skip` |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | The Sheets service account key ([setup guide step 4](setup-vercel-google.md#4-create-the-sheets-sync-service-account)). Can be added later; only the Sheets sync needs it. |

## 5. Deploy

**Deployments > ⋯ on the latest > Redeploy** (or push to `main`). In the build log you should see `vercel-build: applying database migrations` then `migrations applied successfully`. Open the `*.vercel.app` URL: the sign-in page should load (Google sign-in itself waits for the domain, step 6).

## 6. Point uniportal.live at Vercel

1. Vercel > **Settings > Domains**: make sure both `uniportal.live` and `www.uniportal.live` are added. Set `uniportal.live` as the main one and `www.uniportal.live` to **redirect** to it.
2. Each domain row shows the exact DNS record Vercel wants. At your domain registrar's DNS settings, add those records. They normally look like this (use Vercel's values if they differ):

   | Type | Host / Name | Value |
   |---|---|---|
   | `A` | `@` | `76.76.21.21` |
   | `CNAME` | `www` | `cname.vercel-dns.com` |

3. **Delete** any other `A`, `AAAA` or `CNAME` records on `@` and `www`, such as the registrar's parking page or URL forwarding. These are the usual cause of "Invalid Configuration".
4. Wait for both rows in Vercel to turn to **Valid Configuration** (minutes, sometimes up to a few hours). Vercel issues the HTTPS certificate automatically.

Alternative: instead of step 2, change the domain's nameservers at the registrar to `ns1.vercel-dns.com` and `ns2.vercel-dns.com`, and Vercel manages all DNS. Only do this if the domain has no email or other records you need to keep.

## 7. Make yourself the first admin

1. Open `https://uniportal.live`, sign in with your `@iit.ac.lk` account.
2. In Vercel > **Storage > your Neon database > Open in Neon > SQL Editor**, run:

   ```sql
   update users set role = 'system_admin' where email = 'your.name@iit.ac.lk';

   insert into departments (code, name) values
     ('SOC', 'School of Computing'),
     ('SRU', 'Student Representative Union'),
     ('REG', 'Registry')
   on conflict (code) do update set name = excluded.name;
   ```

3. Sign out and back in. The **Admin** link appears in the header. From now on, change roles at `/admin/users`.

## 8. Connect the sheets (when ready)

Once `GOOGLE_SERVICE_ACCOUNT_JSON` is set, open `/admin/sync` and connect each department's sheet as described in the [Sheets template guide](sheets-templates.md). The daily sync shows under **Settings > Cron Jobs**.

## If something goes wrong

| Symptom | Fix |
|---|---|
| Build fails at "applying database migrations" | `DATABASE_URL` / `DATABASE_URL_UNPOOLED` missing for Production. To deploy without migrating, set `SKIP_DB_MIGRATE=1`. |
| Google says `redirect_uri_mismatch` | You're not on `https://uniportal.live` exactly, or step 3's redirect URI has a typo |
| Back on the sign-in page after picking an account | Not an `@iit.ac.lk` account, or `ALLOWED_EMAIL_DOMAIN` is wrong |
| Domain still "Invalid Configuration" | An old parking `A`/`AAAA` record or URL forward is still there, or DNS hasn't propagated yet |
