import { and, asc, eq, gte, ilike, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { Role } from "@/db/schema";
import { canSee } from "./audience";
import type { Cohort } from "./queries";

/** Module cards (UC-003). With a batch picked, only that batch's modules. */
export async function modulesFor(c: Cohort) {
  const base = db
    .select({
      id: s.modules.id,
      code: s.modules.code,
      name: s.modules.name,
      credits: s.modules.credits,
      length: s.modules.length,
      type: s.modules.type,
      assessmentWeighting: s.modules.assessmentWeighting,
      leaderName: s.staff.name,
      leaderEmail: s.staff.email,
    })
    .from(s.modules)
    .leftJoin(s.staff, eq(s.staff.id, s.modules.leaderStaffId));
  const q = c.batchId
    ? base.where(inArray(s.modules.id, db.select({ id: s.batchModules.moduleId }).from(s.batchModules).where(eq(s.batchModules.batchId, c.batchId))))
    : base;
  return q.orderBy(asc(s.modules.code));
}

export async function moduleByCode(code: string) {
  const [m] = await db.select().from(s.modules).where(ilike(s.modules.code, code.replace(/[%_\\]/g, "")));
  if (!m) return null;
  const today = new Date().toISOString().slice(0, 10);
  const [leader, lecturers, sessions, dates] = await Promise.all([
    m.leaderStaffId ? db.select().from(s.staff).where(eq(s.staff.id, m.leaderStaffId)).then((r) => r[0] ?? null) : null,
    db
      .select({ id: s.staff.id, name: s.staff.name, email: s.staff.email, title: s.staff.title })
      .from(s.moduleLecturers)
      .innerJoin(s.staff, eq(s.staff.id, s.moduleLecturers.staffId))
      .where(eq(s.moduleLecturers.moduleId, m.id))
      .orderBy(asc(s.staff.name)),
    db
      .select({
        id: s.timetableEntries.id,
        day: s.timetableEntries.day,
        startTime: s.timetableEntries.startTime,
        endTime: s.timetableEntries.endTime,
        room: s.timetableEntries.room,
        sessionType: s.timetableEntries.sessionType,
        status: s.timetableEntries.status,
        groupCode: s.groups.code,
        batchName: s.batches.name,
      })
      .from(s.timetableEntries)
      .innerJoin(s.groups, eq(s.groups.id, s.timetableEntries.groupId))
      .innerJoin(s.batches, eq(s.batches.id, s.groups.batchId))
      .where(eq(s.timetableEntries.moduleId, m.id))
      .orderBy(s.timetableEntries.day, s.timetableEntries.startTime),
    db
      .select()
      .from(s.calendarEvents)
      .where(and(eq(s.calendarEvents.moduleId, m.id), gte(sql`coalesce(${s.calendarEvents.endsOn}, ${s.calendarEvents.startsOn})`, today)))
      .orderBy(asc(s.calendarEvents.startsOn)),
  ]);
  return { module: m, leader, lecturers, sessions, dates };
}

export type SearchHit = { kind: "Module" | "Document" | "Class" | "Notice" | "Calendar" | "Contact"; title: string; detail: string; href: string };

/** Escape LIKE wildcards in user input. */
const like = (q: string) => `%${q.replace(/[%_\\]/g, (c) => "\\" + c)}%`;

/**
 * Global search (FR6) across modules, documents and policies, timetable, notices,
 * calendar and staff contacts. Case-insensitive substring match; fine for one university's data.
 */
export async function search(raw: string, viewer: { role: Role } & Cohort, limitPer = 8): Promise<SearchHit[]> {
  const q = raw.trim().slice(0, 100);
  if (q.length < 2) return [];
  const p = like(q);
  const [mods, docs, classes, notices, cal, people] = await Promise.all([
    db.select({ code: s.modules.code, name: s.modules.name }).from(s.modules).where(or(ilike(s.modules.code, p), ilike(s.modules.name, p))).limit(limitPer),
    db.select({ title: s.documents.title, kind: s.documents.kind, category: s.documents.category, url: s.documents.fileUrl }).from(s.documents).where(ilike(s.documents.title, p)).limit(limitPer),
    db
      .selectDistinct({ code: s.modules.code, name: s.modules.name, room: s.timetableEntries.room, day: s.timetableEntries.day, start: s.timetableEntries.startTime })
      .from(s.timetableEntries)
      .innerJoin(s.modules, eq(s.modules.id, s.timetableEntries.moduleId))
      .where(ilike(s.timetableEntries.room, p))
      .limit(limitPer),
    db
      .select({ title: s.announcements.title, body: s.announcements.body, audience: s.announcements.audience })
      .from(s.announcements)
      .where(and(or(ilike(s.announcements.title, p), ilike(s.announcements.body, p)), or(isNull(s.announcements.expiresAt), gte(s.announcements.expiresAt, sql`now()`)), lte(s.announcements.publishedAt, sql`now()`)))
      .limit(50)
      .then((rows) => rows.filter((n) => canSee(n.audience, viewer)).slice(0, limitPer)),
    db.select({ title: s.calendarEvents.title, startsOn: s.calendarEvents.startsOn, kind: s.calendarEvents.kind }).from(s.calendarEvents).where(ilike(s.calendarEvents.title, p)).limit(limitPer),
    db.select({ name: s.staff.name, title: s.staff.title, email: s.staff.email }).from(s.staff).where(or(ilike(s.staff.name, p), ilike(s.staff.email, p))).limit(limitPer),
  ]);
  return [
    ...mods.map((m) => ({ kind: "Module" as const, title: `${m.code} ${m.name}`, detail: "Module details, staff and dates", href: `/modules/${encodeURIComponent(m.code)}` })),
    ...docs.map((d) => ({ kind: "Document" as const, title: d.title, detail: `${d.category === "iit" ? "IIT" : "Westminster"} ${d.kind}`, href: d.url })),
    ...classes.map((c) => ({ kind: "Class" as const, title: `${c.name} in ${c.room}`, detail: `${c.code} · ${c.day.toUpperCase()} ${c.start.slice(0, 5)}`, href: `/modules/${encodeURIComponent(c.code)}` })),
    ...notices.map((n) => ({ kind: "Notice" as const, title: n.title, detail: n.body.slice(0, 120), href: "/" })),
    ...cal.map((e) => ({ kind: "Calendar" as const, title: e.title, detail: `${e.kind} · ${e.startsOn}`, href: "/" })),
    ...people.map((x) => ({ kind: "Contact" as const, title: x.name, detail: `${x.title ?? "Staff"} · ${x.email}`, href: `mailto:${x.email}` })),
  ];
}
