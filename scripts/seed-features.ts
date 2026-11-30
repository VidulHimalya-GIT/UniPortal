/**
 * Demo data for the day planner, notice digest and Ask UniPortal.
 *
 * Run after the base seed (and, if you use it, the demo seed):
 *   npm run db:seed:features
 *
 * Everything is placed relative to today, so run it again on the morning of a demo to
 * refresh it. Safe to re-run: rows are matched on external_id or title and updated.
 * - 5 notices posted "today", so the digest has something to summarise
 * - 3 coursework deadlines in the next week for the busiest group's batch
 * - 1 make-up lab that clashes with a class tomorrow, so the planner has a clash to show
 * - for made-up demo students only (demo.iit.ac.lk): their own plans today and tomorrow,
 *   some clashing with classes, and digest settings in English, Sinhala and Tamil
 *
 * Refuses to touch a non-local database unless you name its host:
 *   npm run db:seed:features -- --remote=<db host>
 */
import { and, count, desc, eq, inArray, like, sql } from "drizzle-orm";
import { db, schema as s } from "../src/db";
import { withActor } from "../src/db/actor";
import { addDays, campusNow, WEEK } from "../src/lib/time";

function checkTarget() {
  const url = new URL(process.env.DATABASE_URL!);
  const host = url.hostname;
  const local = ["localhost", "127.0.0.1", "::1", "[::1]", "db", "postgres"].includes(host);
  const remoteArg = process.argv.find((a) => a.startsWith("--remote="))?.slice("--remote=".length);
  if (!local && remoteArg !== host) {
    console.error(`Refusing to load demo data into ${host}.\nIf this really is a demo database, run again with --remote=${host}`);
    process.exit(1);
  }
  console.log(`Loading feature demo data into ${host}${url.pathname}`);
}

const DEMO_USERS = "%@demo.iit.ac.lk";
const weekdayOf = (iso: string) => WEEK[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];
const hhmm = (t: string) => t.slice(0, 5);
const shift = (t: string, mins: number) => {
  const [h, m] = t.split(":").map(Number);
  const v = Math.max(0, Math.min(23 * 60 + 59, h * 60 + m + mins));
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
};

async function main() {
  checkTarget();
  const now = campusNow();
  const today = now.isoDate;
  const tomorrow = addDays(today, 1);
  const academicYear = "2026/27";

  // ---------- the group with the fullest timetable ----------
  const [busiest] = await db
    .select({ groupId: s.timetableEntries.groupId, n: count() })
    .from(s.timetableEntries)
    .groupBy(s.timetableEntries.groupId)
    .orderBy(desc(count()))
    .limit(1);
  if (!busiest) throw new Error("No timetable yet. Run npm run db:seed (and the demo seed) first.");
  const [group] = await db.select().from(s.groups).where(eq(s.groups.id, busiest.groupId));
  const [batch] = await db.select().from(s.batches).where(eq(s.batches.id, group.batchId));
  const sessions = await db.select().from(s.timetableEntries).where(and(eq(s.timetableEntries.groupId, group.id), eq(s.timetableEntries.status, "scheduled")));

  await withActor({ label: "demo seed (features)" }, async (tx) => {
    // ---------- a clash tomorrow ----------
    const tomorrowDay = weekdayOf(tomorrow);
    const target =
      sessions.filter((x) => x.day === tomorrowDay && x.externalId !== "DEMO-CLASH-1").sort((a, b) => a.startTime.localeCompare(b.startTime))[0] ??
      sessions.filter((x) => x.externalId !== "DEMO-CLASH-1").sort((a, b) => WEEK.indexOf(a.day) - WEEK.indexOf(b.day))[0];
    if (target) {
      const clash = {
        externalId: "DEMO-CLASH-1",
        moduleId: target.moduleId,
        groupId: group.id,
        lecturerStaffId: target.lecturerStaffId,
        day: target.day,
        startTime: shift(target.startTime, 60),
        endTime: shift(target.startTime, 180),
        room: "Lab 4.2",
        sessionType: "Lab",
        status: "scheduled" as const,
        statusNote: "Make-up lab for last week's cancelled session",
      };
      await tx.insert(s.timetableEntries).values(clash).onConflictDoUpdate({ target: s.timetableEntries.externalId, set: clash });
      console.log(`Clash: make-up lab on ${target.day} ${clash.startTime} for ${batch.name} ${group.code}`);
    }

    // ---------- deadlines in the next week ----------
    const mods = await tx
      .select({ id: s.modules.id, code: s.modules.code, name: s.modules.name })
      .from(s.batchModules)
      .innerJoin(s.modules, eq(s.modules.id, s.batchModules.moduleId))
      .where(eq(s.batchModules.batchId, batch.id))
      .orderBy(s.modules.code);
    const dl = [
      { ext: "DEMO-DL-1", days: 1, title: (m: string) => `${m} lab report due` },
      { ext: "DEMO-DL-2", days: 3, title: (m: string) => `${m} group project milestone` },
      { ext: "DEMO-DL-3", days: 6, title: (m: string) => `${m} coursework 1 due` },
    ];
    for (const [i, d] of dl.entries()) {
      const m = mods[i % Math.max(mods.length, 1)];
      if (!m) break;
      const row = { externalId: d.ext, title: d.title(m.name), kind: "deadline" as const, startsOn: addDays(today, d.days), endsOn: null, academicYear, programmeId: null, moduleId: m.id };
      await tx.insert(s.calendarEvents).values(row).onConflictDoUpdate({ target: s.calendarEvents.externalId, set: row });
    }
    console.log(`Deadlines: ${Math.min(dl.length, mods.length)} for ${batch.name}`);

    // ---------- notices posted today ----------
    const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000);
    const notices = [
      { title: "Today: Wi-Fi maintenance in the 4th floor labs", body: "Campus Wi-Fi in the 4th floor labs will be down from 2 PM to 4 PM today for an upgrade. Use the wired desks in Lab 4.1, or the library, during that time.", category: "academic" as const, publishedAt: hoursAgo(1), pinned: true },
      { title: "Coursework extension requests close Friday", body: "If you need an extension for a December deadline, send the coursework extension request form to the Registry by 5 PM this Friday. Late requests need mitigating circumstances evidence.", category: "academic" as const, publishedAt: hoursAgo(3) },
      { title: "Guest lecture: building AI products in Sri Lanka", body: "Join a guest lecture from a Colombo startup founder on Thursday at 3 PM in the Auditorium, 5th floor. Open to all students. Register with the SRU desk to reserve a seat.", category: "sru" as const, publishedAt: hoursAgo(4) },
      { title: "Room change for this week's tutorials", body: "Tutorials normally held in Room 3B move to Room 5A for the rest of this week while 3B is repainted. Lectures are not affected.", category: "academic" as const, publishedAt: hoursAgo(6) },
      { title: "Sports day team sign-ups are open", body: "Sign up for cricket, futsal, netball and athletics teams for inter-faculty sports day on 13 December. Sign-ups close on 6 December at the SRU office or through the club pages.", category: "sru" as const, publishedAt: hoursAgo(8) },
    ];
    for (const n of notices) {
      const [existing] = await tx.select({ id: s.announcements.id }).from(s.announcements).where(eq(s.announcements.title, n.title));
      if (existing) await tx.update(s.announcements).set({ publishedAt: n.publishedAt, body: n.body, expiresAt: null }).where(eq(s.announcements.id, existing.id));
      else await tx.insert(s.announcements).values({ ...n, audience: {} });
    }
    console.log(`Notices: ${notices.length} posted today`);
  });

  // ---------- demo students: their own plans and digest settings ----------
  const students = await db
    .select({ id: s.users.id, groupId: s.users.groupId })
    .from(s.users)
    .where(and(like(s.users.email, DEMO_USERS), inArray(s.users.role, ["student", "batch_rep"]), sql`${s.users.groupId} is not null`))
    .orderBy(s.users.email)
    .limit(60);
  if (students.length === 0) {
    console.log("No demo students (demo.iit.ac.lk) found, so no personal plans or digest settings were added. Run the demo seed first for those.");
    return;
  }
  const PLANS = ["Part-time shift at the café", "Cricket practice", "Study group in the library", "Club committee meeting", "Gym session"];
  const ids = students.map((u) => u.id);
  await db.delete(s.plannerItems).where(and(inArray(s.plannerItems.userId, ids), inArray(s.plannerItems.title, PLANS)));
  const allSessions = await db.select({ groupId: s.timetableEntries.groupId, day: s.timetableEntries.day, startTime: s.timetableEntries.startTime }).from(s.timetableEntries).where(inArray(s.timetableEntries.groupId, [...new Set(students.map((u) => u.groupId!))]));
  const items: (typeof s.plannerItems.$inferInsert)[] = [];
  students.forEach((u, i) => {
    for (const [j, date] of [today, tomorrow].entries()) {
      const title = PLANS[(i + j) % PLANS.length];
      // Every third student's plan lands on a class, so the planner has clashes to show.
      const cls = allSessions.find((x) => x.groupId === u.groupId && x.day === weekdayOf(date));
      const start = i % 3 === 0 && cls ? shift(hhmm(cls.startTime), 30) : ["16:30", "17:00", "12:00", "15:00", "18:00"][(i + j) % 5];
      items.push({ userId: u.id, title, onDate: date, startTime: start, endTime: shift(start, 90) });
    }
  });
  await db.insert(s.plannerItems).values(items);
  console.log(`Own plans: ${items.length} for ${students.length} demo students`);

  const langs = ["en", "si", "ta"] as const;
  await db
    .insert(s.digestSubscriptions)
    .values(students.map((u, i) => ({ userId: u.id, enabled: i % 5 !== 4, channel: i % 3 === 1 ? ("whatsapp" as const) : ("email" as const), language: langs[i % 3], phone: i % 3 === 1 ? `+9477${String(1000000 + i * 7919).slice(-7)}` : null })))
    .onConflictDoNothing();
  console.log(`Digest settings: ${students.length} demo students (nothing is ever sent to demo accounts)`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
