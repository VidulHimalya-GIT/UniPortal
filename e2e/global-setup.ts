import { execSync } from "node:child_process";
import postgres from "postgres";

export const ADMIN_EMAIL = "e2e-admin@iit.ac.lk";
export const STUDENT_EMAIL = "e2e-student@iit.ac.lk";

/** Seed demo data and two users: a system admin and a CS Year 2 G1 student. */
export default async function globalSetup() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for e2e tests");
  execSync("npx tsx scripts/seed.ts", { stdio: "inherit", env: process.env });
  const sql = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    await sql`
      insert into users (email, name, role) values (${ADMIN_EMAIL}, 'E2E Admin', 'system_admin')
      on conflict (email) do update set role = 'system_admin'`;
    await sql`
      insert into users (email, name, role, batch_id, group_id)
      select ${STUDENT_EMAIL}, 'E2E Student', 'student', g.batch_id, g.id from groups g where g.external_id = 'GRP-CS-Y2-G1'
      on conflict (email) do update set role = 'student', batch_id = excluded.batch_id, group_id = excluded.group_id`;
  } finally {
    await sql.end();
  }
}
