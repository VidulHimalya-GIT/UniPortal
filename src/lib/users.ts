import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

export async function upsertUserOnSignIn(u: { email: string; name: string | null; image: string | null }) {
  await db
    .insert(schema.users)
    .values({ email: u.email.toLowerCase(), name: u.name, image: u.image, lastSignInAt: new Date() })
    .onConflictDoUpdate({
      target: schema.users.email,
      set: { name: u.name, image: u.image, lastSignInAt: sql`now()` },
    });
}

export async function getRoleByEmail(email: string) {
  const [row] = await db
    .select({ role: schema.users.role })
    .from(schema.users)
    .where(eq(schema.users.email, email.toLowerCase()))
    .limit(1);
  return row?.role;
}
