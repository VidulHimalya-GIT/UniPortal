// Build step used by Vercel (see vercel.json "buildCommand").
// On production deployments only, apply pending Drizzle migrations before `next build`,
// so the database schema always matches the code being deployed.
// Preview deployments never touch the database. Set SKIP_DB_MIGRATE=1 to turn this off.
import { execSync } from "node:child_process";

const run = (cmd, env = process.env) => execSync(cmd, { stdio: "inherit", env });

if (process.env.VERCEL_ENV === "production" && process.env.SKIP_DB_MIGRATE !== "1") {
  // Migrations need a direct (non-pooled) connection. The Neon integration adds
  // DATABASE_URL_UNPOOLED; otherwise set MIGRATION_DATABASE_URL, or DATABASE_URL is used.
  const url =
    process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) {
    console.error("vercel-build: DATABASE_URL is not set for Production. Add it in Vercel > Settings > Environment Variables.");
    process.exit(1);
  }
  console.log("vercel-build: applying database migrations");
  run("npx drizzle-kit migrate", { ...process.env, DATABASE_URL: url });
} else {
  console.log(`vercel-build: skipping migrations (VERCEL_ENV=${process.env.VERCEL_ENV ?? "unset"})`);
}

run("npx next build");
