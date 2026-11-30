import { forbidden, redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { db, schema as s } from "@/db";
import type { Role } from "@/db/schema";
import { eq } from "drizzle-orm";

/** Load the signed-in user from the database (roles can change after sign-in). */
export async function currentUser() {
  await connection(); // see site-header.tsx
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return null;
  const [u] = await db.select().from(s.users).where(eq(s.users.email, email.toLowerCase()));
  return u ?? null;
}

/** Use at the top of server components, server actions and route handlers. */
export async function requireRole(roles: Role[]) {
  const u = await currentUser();
  if (!u) redirect("/signin");
  if (!roles.includes(u.role)) forbidden();
  return u;
}

export const SYNC_ADMIN_ROLES: Role[] = ["system_admin", "admin_staff"];
