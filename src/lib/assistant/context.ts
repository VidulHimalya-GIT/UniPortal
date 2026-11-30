/**
 * What "Ask UniPortal" knows about the person asking. Everything here is read with the same
 * rules the pages use (cohort, audience, role), so the assistant can never see more than
 * the person could see on UniPortal themselves.
 */
import { and, asc, count, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { User } from "@/db/schema";
import { ROLE_LABEL } from "@/lib/admin";
import { modulesFor } from "@/lib/modules";
import { clock } from "@/lib/planner";
import { planFor } from "@/lib/planner-data";
import { announcementsFor, calendarFor, cohortFor, timetableFor } from "@/lib/queries";
import { addDays, CAMPUS_TZ, campusNow, DAY_LABEL, formatDate, WEEK } from "@/lib/time";

const STAFF_ROLES = ["system_admin", "admin_staff", "content_manager"];

export async function assistantContext(user: User): Promise<string> {
  const cohort = await cohortFor(user);
  const now = campusNow();
  const out: string[] = [];

  // ---- who ----
  const [names] = cohort.batchId
    ? await db
        .select({ programme: s.programmes.name, batch: s.batches.name, year: s.batches.yearOfStudy, academicYear: s.batches.academicYear })
        .from(s.batches)
        .innerJoin(s.programmes, eq(s.programmes.id, s.batches.programmeId))
        .where(eq(s.batches.id, cohort.batchId))
    : [];
  const [group] = cohort.groupId ? await db.select({ code: s.groups.code }).from(s.groups).where(eq(s.groups.id, cohort.groupId)) : [];
  out.push(
    `<person>\nName: ${user.name ?? "unknown"}\nRole: ${ROLE_LABEL[user.role]}\n${
      names ? `Programme: ${names.programme}\nBatch: ${names.batch} (year ${names.year}, ${names.academicYear})\nGroup: ${group?.code ?? "not set"}` : "No programme or batch is linked to this account."
    }\n</person>`,
  );

  // ---- timetable for the week ----
  const sessions = cohort.groupId ? await timetableFor(cohort) : [];
  if (sessions.length) {
    const lines = WEEK.flatMap((d) =>
      sessions
        .filter((x) => x.day === d)
        .map((x) => `${DAY_LABEL[d]} ${clock(x.startTime)}–${clock(x.endTime)}: ${x.moduleCode} ${x.moduleName}, ${x.sessionType ?? "class"}, ${x.status === "online" ? "online" : x.room ?? "room TBC"}${x.lecturerName ? `, ${x.lecturerName}` : ""}${x.status === "cancelled" ? " (CANCELLED)" : ""}${x.statusNote ? ` [${x.statusNote}]` : ""}`),
    );
    out.push(`<weekly_timetable group="${group?.code ?? ""}">\n${lines.join("\n")}\n</weekly_timetable>`);
  }

  // ---- lecturers: their own teaching ----
  if (user.role === "lecturer") {
    const teaching = await db
      .select({ day: s.timetableEntries.day, start: s.timetableEntries.startTime, end: s.timetableEntries.endTime, room: s.timetableEntries.room, type: s.timetableEntries.sessionType, code: s.modules.code, group: s.groups.code, batch: s.batches.name })
      .from(s.timetableEntries)
      .innerJoin(s.staff, eq(s.staff.id, s.timetableEntries.lecturerStaffId))
      .innerJoin(s.modules, eq(s.modules.id, s.timetableEntries.moduleId))
      .innerJoin(s.groups, eq(s.groups.id, s.timetableEntries.groupId))
      .innerJoin(s.batches, eq(s.batches.id, s.groups.batchId))
      .where(eq(s.staff.userId, user.id))
      .orderBy(asc(s.timetableEntries.day), asc(s.timetableEntries.startTime));
    if (teaching.length) out.push(`<my_teaching>\n${teaching.map((t) => `${DAY_LABEL[t.day]} ${clock(t.start)}–${clock(t.end)}: ${t.code} ${t.type ?? ""} for ${t.batch} ${t.group}, ${t.room ?? "room TBC"}`).join("\n")}\n</my_teaching>`);
  }

  // ---- today's and tomorrow's plan ----
  for (const [label, date] of [["today", now.isoDate], ["tomorrow", addDays(now.isoDate, 1)]] as const) {
    const { plan } = await planFor(user.id, cohort, date, label === "today" ? now.hhmm : undefined);
    const blocks = plan.blocks.map((b) => `${clock(b.start)}–${clock(b.end)} ${b.kind}: ${b.title}${b.detail ? ` (${b.detail})` : ""}${b.clash ? " CLASH" : ""}${b.cancelled ? " CANCELLED" : ""}`);
    out.push(`<day_plan day="${label}" date="${date}">\n${blocks.join("\n") || "Nothing scheduled."}\nNudges:\n${plan.nudges.map((n) => `- ${n.text}`).join("\n") || "- none"}\n</day_plan>`);
  }

  // ---- calendar ----
  const cal = await calendarFor(cohort, addDays(now.isoDate, -7), addDays(now.isoDate, 45));
  if (cal.length) out.push(`<academic_calendar from="${addDays(now.isoDate, -7)}" to="${addDays(now.isoDate, 45)}">\n${cal.map((e) => `${formatDate(e.startsOn, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}${e.endsOn && e.endsOn !== e.startsOn ? ` to ${formatDate(e.endsOn, { day: "numeric", month: "short" })}` : ""}: ${e.kind} – ${e.title}${e.moduleCode ? ` (${e.moduleCode})` : ""}`).join("\n")}\n</academic_calendar>`);

  // ---- modules ----
  if (cohort.batchId) {
    const mods = await modulesFor(cohort);
    out.push(`<modules>\n${mods.map((m) => `${m.code} ${m.name}: ${m.credits ?? "?"} credits, ${m.type ?? ""} ${m.length ?? ""}, leader ${m.leaderName ?? "TBC"}${m.leaderEmail ? ` <${m.leaderEmail}>` : ""}${m.assessmentWeighting?.length ? `, assessed by ${m.assessmentWeighting.map((a) => `${a.component} ${a.weight}%`).join(" + ")}` : ""}`).join("\n")}\n</modules>`);
  }

  // ---- notices ----
  const notices = await announcementsFor({ role: user.role, ...cohort }, 20);
  if (notices.length) {
    const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: CAMPUS_TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    out.push(`<notices newest_first="true">\n${notices.map((n) => `<notice posted="${when(n.publishedAt)}" category="${n.category === "sru" ? "SRU" : "Academic"}"${n.pinned ? ' pinned="true"' : ""}>\n${n.title}\n${n.body}\n</notice>`).join("\n")}\n</notices>`);
  }

  // ---- staff: numbers across the portal ----
  if (STAFF_ROLES.includes(user.role)) out.push(await staffStats());

  return out.join("\n\n");
}

async function staffStats() {
  const weekAgo = sql`now() - interval '7 days'`;
  const [byRole, batches, recentNotices, syncs, digest] = await Promise.all([
    db.select({ role: s.users.role, n: count() }).from(s.users).groupBy(s.users.role),
    db
      .select({ programme: s.programmes.name, batch: s.batches.name, year: s.batches.yearOfStudy, listed: s.batches.studentCount, signedUp: sql<number>`(select count(*) from users u where u.batch_id = ${s.batches.id})`.mapWith(Number) })
      .from(s.batches)
      .innerJoin(s.programmes, eq(s.programmes.id, s.batches.programmeId))
      .orderBy(asc(s.programmes.name), asc(s.batches.yearOfStudy)),
    db.select({ title: s.announcements.title, at: s.announcements.publishedAt, audience: s.announcements.audience }).from(s.announcements).where(gte(s.announcements.publishedAt, weekAgo)).orderBy(desc(s.announcements.publishedAt)),
    db.select({ dataset: s.syncRuns.dataset, status: s.syncRuns.status, startedAt: s.syncRuns.startedAt, issues: s.syncRuns.issues, skipped: s.syncRuns.skipped }).from(s.syncRuns).orderBy(desc(s.syncRuns.startedAt)).limit(15),
    db.select({ channel: s.digestSubscriptions.channel, language: s.digestSubscriptions.language, n: count() }).from(s.digestSubscriptions).where(and(eq(s.digestSubscriptions.enabled, true))).groupBy(s.digestSubscriptions.channel, s.digestSubscriptions.language),
  ]);
  const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: CAMPUS_TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return `<portal_stats note="Visible because this person is staff. UniPortal does not track who has read a notice.">
Users by role: ${byRole.map((r) => `${ROLE_LABEL[r.role]} ${r.n}`).join(", ")}
Batches (students on the register / signed in to UniPortal):
${batches.map((b) => `- ${b.programme}, ${b.batch} (year ${b.year}): ${b.listed ?? "?"} / ${b.signedUp}`).join("\n")}
Notices posted in the last 7 days: ${recentNotices.length}
${recentNotices.map((n) => `- ${when(n.at)}: ${n.title}${Object.keys(n.audience ?? {}).length ? " (targeted)" : " (everyone)"}`).join("\n")}
Latest Sheets sync runs:
${syncs.map((r) => `- ${when(r.startedAt)} ${r.dataset}: ${r.status}, ${r.issues.length} issues, ${r.skipped} rows skipped`).join("\n") || "- none"}
Notice digest subscribers: ${digest.map((d) => `${d.n} by ${d.channel} in ${d.language}`).join(", ") || "none"}
</portal_stats>`;
}

export function nowLine() {
  const now = campusNow();
  return `It is now ${DAY_LABEL[now.day]} ${formatDate(now.isoDate, { day: "numeric", month: "long", year: "numeric" })}, ${clock(now.hhmm)} campus time (Sri Lanka).`;
}
