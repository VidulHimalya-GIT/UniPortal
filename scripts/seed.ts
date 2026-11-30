/**
 * Demo data shaped like IIT's programme Sheets. All names and contacts are made up.
 * Run: npm run db:seed (safe to re-run: it upserts on external_id).
 */
import { sql } from "drizzle-orm";
import { schema as s } from "../src/db";
import { withActor } from "../src/db/actor";

const AY = "2026/27";

async function main() {
  await withActor({ label: "seed" }, async (tx) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic upsert over any seeded table
    const upsert = <T extends { externalId: string }>(table: any, rows: T[]) =>
      tx
        .insert(table)
        .values(rows)
        .onConflictDoUpdate({ target: table.externalId, set: Object.fromEntries(Object.keys(rows[0]).filter((k) => k !== "externalId").map((k) => [k, sql.raw(`excluded."${toSnake(k)}"`)])) })
        .returning();

    const [soc, sru, registry] = await tx
      .insert(s.departments)
      .values([
        { code: "SOC", name: "School of Computing" },
        { code: "SRU", name: "Student Representative Union" },
        { code: "REG", name: "Registry" },
      ])
      .onConflictDoUpdate({ target: s.departments.code, set: { name: sql`excluded.name` } })
      .returning();

    const staffRows = await upsert(s.staff, [
      { externalId: "STF-001", name: "Dr. Nimal Perera", title: "Senior Lecturer", email: "nimal.p@iit.ac.lk", departmentId: soc.id },
      { externalId: "STF-002", name: "Ms. Ayesha Fernando", title: "Lecturer", email: "ayesha.f@iit.ac.lk", departmentId: soc.id },
      { externalId: "STF-003", name: "Mr. Kasun Silva", title: "Lecturer", email: "kasun.s@iit.ac.lk", departmentId: soc.id },
      { externalId: "STF-004", name: "Ms. Dilani Jayasinghe", title: "Student Services Officer", email: "dilani.j@iit.ac.lk", departmentId: registry.id },
    ]);
    const [nimal, ayesha, kasun] = staffRows;

    const [cs, se] = await upsert(s.programmes, [
      { externalId: "PRG-BSC-CS", name: "BSc (Hons) Computer Science", level: "BSc", awardingBody: "westminster" as const, departmentId: soc.id, studentCount: 420 },
      { externalId: "PRG-BENG-SE", name: "BEng (Hons) Software Engineering", level: "BEng", awardingBody: "westminster" as const, departmentId: soc.id, studentCount: 380 },
    ]);

    const [csY2, seY2] = await upsert(s.batches, [
      { externalId: "BAT-CS-Y2-2627", programmeId: cs.id, name: "CS Year 2", yearOfStudy: 2, academicYear: AY, studentCount: 140 },
      { externalId: "BAT-SE-Y2-2627", programmeId: se.id, name: "SE Year 2", yearOfStudy: 2, academicYear: AY, studentCount: 120 },
    ]);

    const [csG1, csG2, seG1] = await upsert(s.groups, [
      { externalId: "GRP-CS-Y2-G1", batchId: csY2.id, code: "G1", level: "L5", studentCount: 70 },
      { externalId: "GRP-CS-Y2-G2", batchId: csY2.id, code: "G2", level: "L5", studentCount: 70 },
      { externalId: "GRP-SE-Y2-G1", batchId: seY2.id, code: "G1", level: "L5", studentCount: 60 },
    ]);

    const mods = await upsert(s.modules, [
      { externalId: "MOD-5COSC021C", code: "5COSC021C", name: "Software Development Group Project", credits: 20, length: "Full year", type: "Core", leaderStaffId: nimal.id, assessmentWeighting: [{ component: "Coursework", weight: 100 }], deliveryPlanUrl: "https://example.org/delivery/5COSC021C", handbookUrl: "https://example.org/handbook/5COSC021C" },
      { externalId: "MOD-5COSC022C", code: "5COSC022C", name: "Client-Server Architectures", credits: 20, length: "Semester 1", type: "Core", leaderStaffId: ayesha.id, assessmentWeighting: [{ component: "Coursework", weight: 50 }, { component: "Exam", weight: 50 }] },
      { externalId: "MOD-5COSC023C", code: "5COSC023C", name: "Mobile Application Development", credits: 20, length: "Semester 2", type: "Core", leaderStaffId: kasun.id, assessmentWeighting: [{ component: "Coursework", weight: 60 }, { component: "Exam", weight: 40 }] },
      { externalId: "MOD-5SENG003C", code: "5SENG003C", name: "Algorithms: Theory, Design and Implementation", credits: 20, length: "Semester 1", type: "Core", leaderStaffId: nimal.id, assessmentWeighting: [{ component: "Coursework", weight: 40 }, { component: "Exam", weight: 60 }] },
    ]);
    const [sdgp, csa, mad, algo] = mods;

    await tx
      .insert(s.batchModules)
      .values([csY2, seY2].flatMap((b) => mods.map((m) => ({ batchId: b.id, moduleId: m.id }))))
      .onConflictDoNothing();
    await tx
      .insert(s.moduleLecturers)
      .values([
        { moduleId: sdgp.id, staffId: nimal.id },
        { moduleId: csa.id, staffId: ayesha.id },
        { moduleId: mad.id, staffId: kasun.id },
        { moduleId: algo.id, staffId: nimal.id },
      ])
      .onConflictDoNothing();

    type Day = (typeof s.weekdayEnum.enumValues)[number];
    const slot = (id: string, m: typeof sdgp, g: typeof csG1, lec: typeof nimal, day: Day, start: string, end: string, room: string, type: string, status: "scheduled" | "cancelled" | "online" = "scheduled", statusNote?: string) => ({
      externalId: id, moduleId: m.id, groupId: g.id, lecturerStaffId: lec.id, day, startTime: start, endTime: end, room, sessionType: type, status, statusNote: statusNote ?? null,
    });
    await upsert(s.timetableEntries, [
      slot("TT-001", csa, csG1, ayesha, "mon", "08:30", "10:30", "GP-L3", "Lecture"),
      slot("TT-002", csa, csG1, ayesha, "mon", "10:30", "12:30", "SP-Lab 2", "Tutorial"),
      slot("TT-003", algo, csG1, nimal, "tue", "13:30", "15:30", "GP-L1", "Lecture", "online", "Moved online this week: link on Blackboard"),
      slot("TT-004", sdgp, csG1, nimal, "wed", "09:00", "11:00", "SP-4LA", "Lecture"),
      slot("TT-005", csa, csG2, ayesha, "mon", "13:30", "15:30", "GP-L3", "Lecture"),
      slot("TT-006", algo, csG2, nimal, "thu", "08:30", "10:30", "GP-L1", "Lecture", "cancelled", "Lecturer unwell, recording will be shared"),
      slot("TT-007", sdgp, seG1, nimal, "wed", "13:30", "15:30", "SP-4LA", "Lecture"),
      slot("TT-008", algo, seG1, nimal, "fri", "10:30", "12:30", "GP-L2", "Lecture"),
    ]);

    await upsert(s.calendarEvents, [
      { externalId: "CAL-2627-S1", title: "Semester 1 teaching", kind: "term" as const, startsOn: "2026-09-21", endsOn: "2026-12-18", academicYear: AY, programmeId: null, moduleId: null },
      { externalId: "CAL-2627-XMAS", title: "Christmas break", kind: "holiday" as const, startsOn: "2026-12-21", endsOn: "2027-01-01", academicYear: AY, programmeId: null, moduleId: null },
      { externalId: "CAL-2627-EX1", title: "Semester 1 exams", kind: "exam" as const, startsOn: "2027-01-11", endsOn: "2027-01-22", academicYear: AY, programmeId: null, moduleId: null },
      { externalId: "CAL-2627-CSA-CW1", title: "Client-Server Architectures coursework 1 due", kind: "deadline" as const, startsOn: "2026-12-08", endsOn: null, academicYear: AY, programmeId: null, moduleId: csa.id },
      { externalId: "CAL-2627-SDGP-PP", title: "SDGP project proposal due", kind: "deadline" as const, startsOn: "2026-12-14", endsOn: null, academicYear: AY, programmeId: null, moduleId: sdgp.id },
    ]);

    await upsert(s.batchReps, [
      { externalId: "REP-CS-Y2-1", batchId: csY2.id, name: "Sahan Wijesinghe", phone: "+94 77 000 0001", email: "sahan.w@iit.ac.lk" },
      { externalId: "REP-SE-Y2-1", batchId: seY2.id, name: "Tharushi de Mel", phone: "+94 77 000 0002", email: "tharushi.d@iit.ac.lk" },
    ]);

    await upsert(s.clubs, [
      { externalId: "CLB-IEEE", name: "IEEE Student Branch", overview: "Technical talks, hackathons and workshops.", committeeContacts: [{ name: "Chair", email: "ieee@iit.ac.lk" }], memberCount: 210, signupUrl: "https://example.org/forms/ieee" },
      { externalId: "CLB-LEO", name: "Leo Club", overview: "Community service projects.", committeeContacts: [{ name: "President", email: "leo@iit.ac.lk" }], memberCount: 95, signupUrl: "https://example.org/forms/leo" },
    ]);

    await upsert(s.documents, [
      { externalId: "DOC-MITIGATION", title: "Mitigating circumstances form", category: "westminster" as const, kind: "form" as const, fileUrl: "https://example.org/docs/mitigation.pdf", version: "2026.1", departmentId: registry.id },
      { externalId: "DOC-ACADREG", title: "Academic regulations", category: "westminster" as const, kind: "policy" as const, fileUrl: "https://example.org/docs/academic-regulations.pdf", version: "2026/27", departmentId: registry.id },
      { externalId: "DOC-CONDUCT", title: "Student code of conduct", category: "iit" as const, kind: "policy" as const, fileUrl: "https://example.org/docs/conduct.pdf", version: "3.2", departmentId: sru.id },
      { externalId: "DOC-CS-HANDBOOK", title: "BSc Computer Science programme handbook", category: "westminster" as const, kind: "handbook" as const, fileUrl: "https://example.org/docs/cs-handbook.pdf", version: "2026/27", departmentId: soc.id },
    ]);

    const existing = await tx.select({ n: sql<number>`count(*)::int` }).from(s.announcements);
    if (existing[0].n === 0) {
      await tx.insert(s.announcements).values([
        { title: "Semester 1 exam timetable published", body: "Check your exam slots in the calendar. Report clashes to the Registry by 15 December.", category: "academic", pinned: true },
        { title: "SRU annual general meeting", body: "All students are welcome at the SRU AGM on 10 December, 4 PM, main auditorium.", category: "sru" },
        { title: "CS Year 2: SDGP group registration", body: "Register your SDGP group with your batch rep by Friday.", category: "academic", audience: { batchIds: [csY2.id] } },
      ]);
    }

    const links = await tx.select({ n: sql<number>`count(*)::int` }).from(s.quickLinks);
    if (links[0].n === 0) {
      await tx.insert(s.quickLinks).values([
        { label: "Blackboard", url: "https://example.org/blackboard", sortOrder: 1 },
        { label: "Moodle", url: "https://example.org/moodle", sortOrder: 2 },
        { label: "Student Online Centre (SOC)", url: "https://example.org/soc", sortOrder: 3 },
        { label: "Engagement Hub", url: "https://example.org/sharepoint", roles: ["lecturer", "admin_staff"], sortOrder: 4 },
      ]);
    }
  });
  console.log("Seed complete.");
}

function toSnake(k: string) {
  return k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
