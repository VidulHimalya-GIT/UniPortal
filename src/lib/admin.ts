/**
 * Queries and writes behind the admin console (UC-013).
 * Pages call requireRole() first; the write helpers re-check the actor themselves.
 */
import { and, desc, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema as s } from "@/db";
import { withActor } from "@/db/actor";
import { AUDITED_TABLES, ROLES, type Role } from "@/db/schema";
import { CAMPUS_TZ } from "@/lib/time";
import { changeUserRole, RoleChangeError } from "@/lib/roles";

export const ROLE_LABEL: Record<Role, string> = {
  student: "Student",
  lecturer: "Lecturer",
  batch_rep: "Batch rep",
  content_manager: "Content manager",
  admin_staff: "Admin staff",
  system_admin: "System admin",
};

/** One line per role for the users page; keep in step with requireRole() and canSee(). */
export const ROLE_HELP: Record<Role, string> = {
  student: "Dashboard, timetable, modules and search. Sees notices meant for students.",
  lecturer: "Same pages as a student. Sees notices meant for lecturers.",
  batch_rep: "Same pages as a student. Sees notices meant for batch reps.",
  content_manager: "Sees every notice and the Admin page, with no admin tools yet.",
  admin_staff: "Sees every notice. Runs Sheets sync and CSV uploads.",
  system_admin: "Everything, including users and roles, the audit log and connecting sheets.",
};

export const PAGE_SIZE = 50;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Escape % and _ so a search term is matched literally inside ILIKE. */
const likeTerm = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

// ---------- users ----------

export type UserFilter = { q?: string; role?: Role; departmentId?: string };

export async function listUsers(f: UserFilter = {}) {
  const where: SQL[] = [];
  if (f.q) where.push(or(ilike(s.users.email, likeTerm(f.q)), ilike(s.users.name, likeTerm(f.q)))!);
  if (f.role) where.push(eq(s.users.role, f.role));
  if (f.departmentId) where.push(eq(s.users.departmentId, f.departmentId));
  return db
    .select({
      id: s.users.id,
      email: s.users.email,
      name: s.users.name,
      role: s.users.role,
      departmentId: s.users.departmentId,
      lastSignInAt: s.users.lastSignInAt,
    })
    .from(s.users)
    .where(and(...where))
    .orderBy(s.users.email)
    .limit(200);
}

export function listDepartments() {
  return db.select({ id: s.departments.id, code: s.departments.code, name: s.departments.name }).from(s.departments).orderBy(s.departments.name);
}

/**
 * Change a user's role and/or department in one go.
 * Role changes go through changeUserRole() so they are logged in role_changes
 * and the last system admin is protected. Department changes are written with
 * withActor() so the audit trigger records who made them.
 */
export async function updateUserAccess(opts: {
  actorUserId: string;
  targetUserId: string;
  role?: Role;
  departmentId?: string | null;
  reason?: string;
}) {
  const [actor] = await db.select({ role: s.users.role }).from(s.users).where(eq(s.users.id, opts.actorUserId));
  if (actor?.role !== "system_admin") throw new RoleChangeError("Only system admins can change roles and departments.");
  if (opts.role && !ROLES.includes(opts.role)) throw new RoleChangeError("Unknown role.");
  if (opts.departmentId) {
    const [dept] = await db.select({ id: s.departments.id }).from(s.departments).where(eq(s.departments.id, opts.departmentId));
    if (!dept) throw new RoleChangeError("Department not found.");
  }

  if (opts.role && !opts.reason?.trim()) {
    const [target] = await db.select({ role: s.users.role }).from(s.users).where(eq(s.users.id, opts.targetUserId));
    if (target && target.role !== opts.role) throw new RoleChangeError("Give a reason for the role change.");
  }

  // Role first: it is the change most likely to be refused (last admin), so nothing is half-applied.
  if (opts.role) {
    await changeUserRole({ actorUserId: opts.actorUserId, targetUserId: opts.targetUserId, newRole: opts.role, reason: opts.reason });
  }
  if (opts.departmentId !== undefined) {
    await withActor({ userId: opts.actorUserId }, (tx) =>
      tx
        .update(s.users)
        .set({ departmentId: opts.departmentId, updatedAt: sql`now()` })
        .where(and(eq(s.users.id, opts.targetUserId), sql`${s.users.departmentId} is distinct from ${opts.departmentId}`)),
    );
  }
}

// ---------- role-change history ----------

export async function listRoleChanges(f: { userId?: string; before?: string } = {}) {
  const target = alias(s.users, "target");
  const changer = alias(s.users, "changer");
  const where: SQL[] = [];
  if (f.userId && UUID.test(f.userId)) where.push(eq(s.roleChanges.userId, f.userId));
  if (f.before && !Number.isNaN(Date.parse(f.before))) where.push(lt(s.roleChanges.changedAt, new Date(f.before)));
  return db
    .select({
      id: s.roleChanges.id,
      userId: s.roleChanges.userId,
      userEmail: target.email,
      userName: target.name,
      fromRole: s.roleChanges.fromRole,
      toRole: s.roleChanges.toRole,
      changedByEmail: changer.email,
      reason: s.roleChanges.reason,
      changedAt: s.roleChanges.changedAt,
    })
    .from(s.roleChanges)
    .innerJoin(target, eq(target.id, s.roleChanges.userId))
    .leftJoin(changer, eq(changer.id, s.roleChanges.changedBy))
    .where(and(...where))
    .orderBy(desc(s.roleChanges.changedAt))
    .limit(PAGE_SIZE);
}

// ---------- audit log ----------

export type AuditFilter = {
  table?: string;
  /** Actor email (partial match) or a process label such as "seed" or "sync:". */
  user?: string;
  /** Campus-time dates, inclusive. */
  from?: string;
  to?: string;
  /** Show entries older than this id (paging). */
  beforeId?: number;
};

/** Read raw search params into a clean filter. Bad values are dropped, not errors. */
export function parseAuditFilter(sp: Record<string, string | string[] | undefined>): AuditFilter {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const table = one("table");
  const from = one("from");
  const to = one("to");
  const before = Number(one("before"));
  return {
    table: (AUDITED_TABLES as readonly string[]).includes(table) ? table : undefined,
    user: one("user") || undefined,
    from: ISO_DATE.test(from) ? from : undefined,
    to: ISO_DATE.test(to) ? to : undefined,
    beforeId: Number.isInteger(before) && before > 0 ? before : undefined,
  };
}

export async function listAudit(f: AuditFilter) {
  const actor = alias(s.users, "actor");
  const where: SQL[] = [];
  if (f.table) where.push(eq(s.auditLog.tableName, f.table));
  if (f.user) where.push(or(ilike(actor.email, likeTerm(f.user)), ilike(actor.name, likeTerm(f.user)), ilike(s.auditLog.actorLabel, likeTerm(f.user)))!);
  if (f.from) where.push(gte(s.auditLog.at, sql`(${f.from}::date)::timestamp at time zone ${CAMPUS_TZ}`));
  if (f.to) where.push(lt(s.auditLog.at, sql`(${f.to}::date + 1)::timestamp at time zone ${CAMPUS_TZ}`));
  if (f.beforeId) where.push(lt(s.auditLog.id, f.beforeId));
  const rows = await db
    .select({
      id: s.auditLog.id,
      tableName: s.auditLog.tableName,
      recordId: s.auditLog.recordId,
      action: s.auditLog.action,
      actorEmail: actor.email,
      actorLabel: s.auditLog.actorLabel,
      before: s.auditLog.before,
      after: s.auditLog.after,
      at: s.auditLog.at,
    })
    .from(s.auditLog)
    .leftJoin(actor, eq(actor.id, s.auditLog.actorUserId))
    .where(and(...where))
    .orderBy(desc(s.auditLog.id))
    .limit(PAGE_SIZE + 1);
  return { rows: rows.slice(0, PAGE_SIZE), nextBeforeId: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1].id : undefined };
}

const NOISE = new Set(["updated_at", "created_at", "last_sign_in_at"]);

/** The fields that changed between two audit snapshots, ignoring timestamps. */
export function changedFields(before: unknown, after: unknown) {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => !NOISE.has(k));
  return keys
    .filter((k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]))
    .map((k) => ({ field: k, before: b[k], after: a[k] }));
}

export function formatCampusTime(d: Date) {
  return d.toLocaleString("en-GB", { timeZone: CAMPUS_TZ, dateStyle: "medium", timeStyle: "short" });
}
