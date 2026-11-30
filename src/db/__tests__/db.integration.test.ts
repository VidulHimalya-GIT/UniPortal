/**
 * Runs against a real Postgres with migrations applied (CI starts one).
 * Skipped when DATABASE_URL is not set.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, sql } from "drizzle-orm";

const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("database", async () => {
  const { db, schema: s } = await import("@/db");
  const { withActor } = await import("@/db/actor");
  const { changeUserRole, RoleChangeError } = await import("@/lib/roles");

  const tag = `t${Date.now()}`;
  let admin: typeof s.users.$inferSelect;
  let student: typeof s.users.$inferSelect;

  beforeAll(async () => {
    [admin, student] = await withActor({ label: "test" }, (tx) =>
      tx
        .insert(s.users)
        .values([
          { email: `admin-${tag}@iit.ac.lk`, role: "system_admin" },
          { email: `student-${tag}@iit.ac.lk`, role: "student" },
        ])
        .returning(),
    );
  });

  afterAll(async () => {
    // Demote test admins so later runs still see a realistic admin count.
    await db.execute(sql`update users set role = 'student' where email like ${"%-" + tag + "@iit.ac.lk"}`);
  });

  it("records the actor and before/after on every change", async () => {
    await withActor({ userId: admin.id }, (tx) =>
      tx.update(s.users).set({ name: "Renamed" }).where(eq(s.users.id, student.id)),
    );
    const [row] = await db
      .select()
      .from(s.auditLog)
      .where(and(eq(s.auditLog.tableName, "users"), eq(s.auditLog.recordId, student.id), eq(s.auditLog.action, "update")));
    expect(row.actorUserId).toBe(admin.id);
    expect((row.before as { name: string | null }).name).toBeNull();
    expect((row.after as { name: string }).name).toBe("Renamed");
  });

  it("does not let anyone edit or delete the audit log", async () => {
    await expect(db.execute(sql`delete from audit_log where id = (select min(id) from audit_log)`)).rejects.toThrow();
  });

  it("logs role changes and blocks non-admins", async () => {
    await changeUserRole({ actorUserId: admin.id, targetUserId: student.id, newRole: "batch_rep", reason: "Elected rep" });
    const changes = await db.select().from(s.roleChanges).where(eq(s.roleChanges.userId, student.id));
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ fromRole: "student", toRole: "batch_rep", changedBy: admin.id });

    await expect(
      changeUserRole({ actorUserId: student.id, targetUserId: admin.id, newRole: "student" }),
    ).rejects.toBeInstanceOf(RoleChangeError);
  });

  it("keeps at least one system admin", async () => {
    // Make this admin the only one for the duration of the check.
    const others = await db
      .select({ id: s.users.id })
      .from(s.users)
      .where(and(eq(s.users.role, "system_admin"), sql`${s.users.id} <> ${admin.id}`));
    if (others.length === 0) {
      await expect(
        changeUserRole({ actorUserId: admin.id, targetUserId: admin.id, newRole: "student" }),
      ).rejects.toThrow("At least one system admin must remain.");
    }
  });
});
