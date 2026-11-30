import { and, eq, ne, sql } from "drizzle-orm";
import { schema as s } from "@/db";
import { withActor } from "@/db/actor";
import type { Role } from "@/db/schema";

export class RoleChangeError extends Error {}

/**
 * Change a user's role (FR14 / UC-013).
 * - Only system admins may change roles.
 * - Every change is written to role_changes (and to audit_log by the trigger).
 * - At least one system admin must always remain.
 */
export async function changeUserRole(opts: {
  actorUserId: string;
  targetUserId: string;
  newRole: Role;
  reason?: string;
}) {
  return withActor({ userId: opts.actorUserId }, async (tx) => {
    const [actor] = await tx.select().from(s.users).where(eq(s.users.id, opts.actorUserId));
    if (!actor || actor.role !== "system_admin") throw new RoleChangeError("Only system admins can change roles.");

    // Lock the target row so two admins can't demote each other at the same time.
    const [target] = await tx.select().from(s.users).where(eq(s.users.id, opts.targetUserId)).for("update");
    if (!target) throw new RoleChangeError("User not found.");
    if (target.role === opts.newRole) return target;

    if (target.role === "system_admin") {
      // Lock all admin rows, then count the others.
      const others = await tx
        .select({ id: s.users.id })
        .from(s.users)
        .where(and(eq(s.users.role, "system_admin"), ne(s.users.id, target.id)))
        .for("update");
      if (others.length === 0) throw new RoleChangeError("At least one system admin must remain.");
    }

    const [updated] = await tx
      .update(s.users)
      .set({ role: opts.newRole, updatedAt: sql`now()` })
      .where(eq(s.users.id, target.id))
      .returning();
    await tx.insert(s.roleChanges).values({
      userId: target.id,
      fromRole: target.role,
      toRole: opts.newRole,
      changedBy: opts.actorUserId,
      reason: opts.reason ?? null,
    });
    return updated;
  });
}
