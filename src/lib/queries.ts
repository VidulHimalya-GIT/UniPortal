import { aliasedTable, and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { Role, User } from "@/db/schema";
import { canSee } from "./audience";

/** The student's programme, batch and group, or whatever the filters picked. */
export type Cohort = { programmeId: string | null; batchId: string | null; groupId: string | null };

export async function cohortFor(user: User, override?: Partial<Cohort>): Promise<Cohort> {
  let groupId = override?.groupId ?? (override?.batchId || override?.programmeId ? null : user.groupId);
  let batchId = override?.batchId ?? (override?.programmeId ? null : user.batchId);
  let programmeId = override?.programmeId ?? null;
  if (groupId) {
    const [g] = await db.select({ batchId: s.groups.batchId }).from(s.groups).where(eq(s.groups.id, groupId));
    if (!g) groupId = null;
    else batchId = g.batchId;
  }
  if (batchId) {
    const [b] = await db.select({ programmeId: s.batches.programmeId }).from(s.batches).where(eq(s.batches.id, batchId));
    if (!b) batchId = null;
    else programmeId = b.programmeId;
  }
  return { programmeId, batchId, groupId };
}

export async function filterOptions(c: Cohort) {
  const [programmes, batches, groups] = await Promise.all([
    db.select({ id: s.programmes.id, name: s.programmes.name }).from(s.programmes).orderBy(asc(s.programmes.name)),
    c.programmeId
      ? db.select({ id: s.batches.id, name: s.batches.name, year: s.batches.yearOfStudy }).from(s.batches).where(eq(s.batches.programmeId, c.programmeId)).orderBy(asc(s.batches.yearOfStudy))
      : Promise.resolve([]),
    c.batchId
      ? db.select({ id: s.groups.id, code: s.groups.code }).from(s.groups).where(eq(s.groups.batchId, c.batchId)).orderBy(asc(s.groups.code))
      : Promise.resolve([]),
  ]);
  return { programmes, batches, groups };
}

const lecturer = aliasedTable(s.staff, "lecturer");

export type Session = Awaited<ReturnType<typeof timetableFor>>[number];

/** Weekly sessions for a group, or for every group in a batch when no group is picked. */
export async function timetableFor(c: Cohort) {
  if (!c.groupId && !c.batchId) return [];
  const where = c.groupId
    ? eq(s.timetableEntries.groupId, c.groupId)
    : inArray(s.timetableEntries.groupId, db.select({ id: s.groups.id }).from(s.groups).where(eq(s.groups.batchId, c.batchId!)));
  return db
    .select({
      id: s.timetableEntries.id,
      day: s.timetableEntries.day,
      startTime: s.timetableEntries.startTime,
      endTime: s.timetableEntries.endTime,
      room: s.timetableEntries.room,
      sessionType: s.timetableEntries.sessionType,
      status: s.timetableEntries.status,
      statusNote: s.timetableEntries.statusNote,
      moduleId: s.modules.id,
      moduleCode: s.modules.code,
      moduleName: s.modules.name,
      groupCode: s.groups.code,
      lecturerName: lecturer.name,
    })
    .from(s.timetableEntries)
    .innerJoin(s.modules, eq(s.modules.id, s.timetableEntries.moduleId))
    .innerJoin(s.groups, eq(s.groups.id, s.timetableEntries.groupId))
    .leftJoin(lecturer, eq(lecturer.id, s.timetableEntries.lecturerStaffId))
    .where(where)
    .orderBy(asc(s.timetableEntries.startTime), asc(s.groups.code));
}

/** Calendar items between two dates that apply to everyone, the programme, or a module the batch takes. */
export async function calendarFor(c: Cohort, from: string, to: string) {
  const batchModuleIds = c.batchId
    ? db.select({ id: s.batchModules.moduleId }).from(s.batchModules).where(eq(s.batchModules.batchId, c.batchId))
    : null;
  const scope = or(
    and(isNull(s.calendarEvents.programmeId), isNull(s.calendarEvents.moduleId)),
    c.programmeId ? eq(s.calendarEvents.programmeId, c.programmeId) : sql`false`,
    batchModuleIds ? inArray(s.calendarEvents.moduleId, batchModuleIds) : sql`false`,
  );
  return db
    .select({
      id: s.calendarEvents.id,
      title: s.calendarEvents.title,
      kind: s.calendarEvents.kind,
      startsOn: s.calendarEvents.startsOn,
      endsOn: s.calendarEvents.endsOn,
      moduleCode: s.modules.code,
    })
    .from(s.calendarEvents)
    .leftJoin(s.modules, eq(s.modules.id, s.calendarEvents.moduleId))
    .where(
      and(
        scope,
        // overlaps [from, to]
        lte(s.calendarEvents.startsOn, to),
        gte(sql`coalesce(${s.calendarEvents.endsOn}, ${s.calendarEvents.startsOn})`, from),
      ),
    )
    .orderBy(asc(s.calendarEvents.startsOn));
}

export async function announcementsFor(viewer: { role: Role } & Cohort, limit = 20) {
  const rows = await db
    .select()
    .from(s.announcements)
    .where(and(lte(s.announcements.publishedAt, sql`now()`), or(isNull(s.announcements.expiresAt), gte(s.announcements.expiresAt, sql`now()`))))
    .orderBy(desc(s.announcements.pinned), desc(s.announcements.publishedAt))
    .limit(200);
  return rows.filter((a) => canSee(a.audience, viewer)).slice(0, limit);
}

export async function quickLinksFor(role: Role) {
  const rows = await db.select().from(s.quickLinks).orderBy(asc(s.quickLinks.sortOrder), asc(s.quickLinks.label));
  return rows.filter((l) => l.roles.length === 0 || l.roles.includes(role));
}
