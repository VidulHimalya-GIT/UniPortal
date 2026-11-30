/** Runs against a real Postgres with migrations applied. Skipped when DATABASE_URL is not set. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";

const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("admin console", async () => {
  const { db, schema: s } = await import("@/db");
  const { withActor } = await import("@/db/actor");
  const { listAudit, listRoleChanges, listUsers, updateUserAccess } = await import("@/lib/admin");
  const { campusNow } = await import("@/lib/time");

  const tag = `a${Date.now()}`;
  let admin: typeof s.users.$inferSelect;
  let staff: typeof s.users.$inferSelect;
  let dept: typeof s.departments.$inferSelect;

  beforeAll(async () => {
    [admin, staff] = await withActor({ label: "test" }, (tx) =>
      tx
        .insert(s.users)
        .values([
          { email: `admin-${tag}@iit.ac.lk`, name: `Admin ${tag}`, role: "system_admin" },
          { email: `staff-${tag}@iit.ac.lk`, name: `Staff ${tag}`, role: "student" },
        ])
        .returning(),
    );
    [dept] = await withActor({ label: "test" }, (tx) => tx.insert(s.departments).values({ code: `D-${tag}`, name: `Dept ${tag}` }).returning());
  });

  afterAll(async () => {
    await db.execute(sql`update users set role = 'student' where email like ${"%-" + tag + "@iit.ac.lk"}`);
  });

  it("finds users by name or email and role", async () => {
    expect((await listUsers({ q: tag })).map((u) => u.id).sort()).toEqual([admin.id, staff.id].sort());
    expect((await listUsers({ q: tag, role: "system_admin" })).map((u) => u.id)).toEqual([admin.id]);
    // % is matched literally, not as a wildcard.
    expect(await listUsers({ q: `${tag}%` })).toHaveLength(0);
  });

  it("changes role and department together, logging both with the actor", async () => {
    await updateUserAccess({ actorUserId: admin.id, targetUserId: staff.id, role: "admin_staff", departmentId: dept.id, reason: "Joined registry" });
    const [u] = await db.select().from(s.users).where(eq(s.users.id, staff.id));
    expect(u).toMatchObject({ role: "admin_staff", departmentId: dept.id });

    const history = await listRoleChanges({ userId: staff.id });
    expect(history[0]).toMatchObject({ fromRole: "student", toRole: "admin_staff", changedByEmail: admin.email, reason: "Joined registry" });

    const { rows } = await listAudit({ table: "users", user: `admin-${tag}`, from: campusNow().isoDate, to: campusNow().isoDate });
    expect(rows.some((r) => r.recordId === staff.id && (r.after as { department_id: string }).department_id === dept.id)).toBe(true);
    expect(rows.every((r) => r.actorEmail === admin.email)).toBe(true);
  });

  it("refuses non-admins and unknown departments without half-applying", async () => {
    await expect(updateUserAccess({ actorUserId: staff.id, targetUserId: admin.id, role: "student" })).rejects.toThrow(/Only system admins/);
    await expect(
      updateUserAccess({ actorUserId: admin.id, targetUserId: staff.id, role: "lecturer", departmentId: "00000000-0000-0000-0000-000000000000" }),
    ).rejects.toThrow("Department not found.");
    await expect(updateUserAccess({ actorUserId: admin.id, targetUserId: staff.id, role: "lecturer", reason: "  " })).rejects.toThrow(
      "Give a reason for the role change.",
    );
    const [u] = await db.select().from(s.users).where(eq(s.users.id, staff.id));
    expect(u.role).toBe("admin_staff");
  });

  it("filters the audit log by date range", async () => {
    const { rows } = await listAudit({ table: "users", user: `admin-${tag}`, to: "2000-01-01" });
    expect(rows).toHaveLength(0);
  });
});
