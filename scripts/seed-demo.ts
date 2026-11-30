/**
 * Demo data for showing UniPortal: every module filled in, plus 150 made-up people
 * (100 students, 10 system admins and 10 of each other role).
 *
 * Run: npm run db:seed:demo
 *
 * - Runs the base seed (scripts/seed.ts) first, then adds to it.
 * - Safe to re-run: records are matched on external_id, email or title, and
 *   users that already exist are left alone (so role changes made in the UI stick).
 * - Every person is fictional. Their emails use demo.iit.ac.lk, which is NOT the
 *   sign-in domain, so no real IIT account can ever match (or inherit the role of) a
 *   demo user. Nobody can sign in as them.
 * - Refuses to touch a non-local database unless you name its host:
 *     npm run db:seed:demo -- --remote=<db host>
 */
import { execSync } from "node:child_process";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { db, schema as s } from "../src/db";
import { withActor } from "../src/db/actor";
import type { Dataset, Role } from "../src/db/schema";

const AY = "2026/27";
export const DEMO_DOMAIN = "demo.iit.ac.lk";

// ---------- safety ----------

function checkTarget() {
  const url = new URL(process.env.DATABASE_URL!);
  const host = url.hostname;
  const local = ["localhost", "127.0.0.1", "::1", "[::1]", "db", "postgres"].includes(host);
  const remoteArg = process.argv.find((a) => a.startsWith("--remote="))?.slice("--remote=".length);
  if (!local && remoteArg !== host) {
    console.error(
      `Refusing to load demo data into ${host}.\nIf this really is a demo database, run again with --remote=${host}`,
    );
    process.exit(1);
  }
  console.log(`Loading demo data into ${host}${url.pathname}`);
}

// ---------- deterministic random ----------

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261130);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];

// ---------- names (made up; common Sri Lankan first names and surnames) ----------

const NAME_POOLS = [
  {
    weight: 7,
    first: ["Kasun", "Nuwan", "Chamara", "Dinesh", "Isuru", "Pasindu", "Ravindu", "Tharindu", "Hasitha", "Lahiru", "Chathura", "Dilshan", "Kavindu", "Janith", "Sandun", "Supun", "Malith", "Yasiru", "Pramod", "Ashan", "Buddhika", "Gayan", "Nethmi", "Sachini", "Dilini", "Hiruni", "Kaveesha", "Imasha", "Sanduni", "Piumi", "Nadeesha", "Chamodi", "Sewwandi", "Oshadhi", "Dulani", "Rashmi", "Thilini", "Yashodha", "Senuri", "Methmi"],
    last: ["Perera", "Fernando", "Silva", "Jayasinghe", "Wijesinghe", "Gunawardena", "Bandara", "Dissanayake", "Herath", "Wickramasinghe", "Ranasinghe", "Karunaratne", "Gamage", "Liyanage", "Weerasinghe", "Abeysekara", "Samarasinghe", "Rathnayake", "Ekanayake", "Hettiarachchi", "Amarasinghe", "Peiris", "Mendis", "Jayawardena", "Kumarasinghe", "Wijeratne"],
  },
  {
    weight: 2,
    first: ["Arjun", "Karthik", "Pranavan", "Thushanth", "Vithusan", "Kajan", "Niroshan", "Sanjeev", "Kavitha", "Tharani", "Abirami", "Nivetha", "Janani", "Shalini", "Mathumitha", "Lakshika"],
    last: ["Sivakumar", "Rajendran", "Selvarajah", "Thevarajah", "Kanagaratnam", "Nadarajah", "Balasubramaniam", "Yogarajah"],
  },
  {
    weight: 1,
    first: ["Aadil", "Rizwan", "Imran", "Hafeez", "Shazni", "Fathima", "Aysha", "Nuha", "Shifna", "Rifka"],
    last: ["Mohamed", "Rizvi", "Farook", "Nizar", "Cassim", "Marikar"],
  },
];
const usedEmails = new Set<string>();
function person(): { name: string; first: string; last: string; email: string } {
  const total = NAME_POOLS.reduce((n, p) => n + p.weight, 0);
  let r = rand() * total;
  const pool = NAME_POOLS.find((p) => (r -= p.weight) < 0) ?? NAME_POOLS[0];
  for (;;) {
    const first = pick(pool.first);
    const last = pick(pool.last);
    const email = emailFor(first, last);
    if (usedEmails.has(email)) continue;
    usedEmails.add(email);
    return { name: `${first} ${last}`, first, last, email };
  }
}
function emailFor(first: string, last: string) {
  return `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, "") + "@" + DEMO_DOMAIN;
}
const fixedPerson = (name: string) => {
  const parts = name.replace(/^(Dr|Prof|Mr|Ms|Mrs)\.? /, "").split(" ");
  const email = emailFor(parts[0], parts.slice(1).join(""));
  usedEmails.add(email);
  return { name, email };
};
const phone = (n: number) => `+94 77 ${String(100 + n).padStart(3, "0")} ${String(1000 + n * 37).slice(-4)}`;

// ---------- catalogue ----------

const DEPARTMENTS = [
  { code: "SOC", name: "School of Computing" },
  { code: "SBM", name: "School of Business and Management" },
  { code: "FDN", name: "Foundation School" },
  { code: "SRU", name: "Student Representative Union" },
  { code: "REG", name: "Registry" },
  { code: "SSO", name: "Student Services" },
  { code: "LIB", name: "Library" },
  { code: "ITS", name: "IT Services" },
  { code: "MKT", name: "Marketing and Communications" },
];

type ProgSpec = { ext: string; name: string; level: string; body: "iit" | "westminster" | "rgu"; dept: string; students: number; short: string; years: number[] };
const PROGRAMMES: ProgSpec[] = [
  { ext: "PRG-BSC-CS", name: "BSc (Hons) Computer Science", level: "BSc", body: "westminster", dept: "SOC", students: 420, short: "CS", years: [1, 2, 3] },
  { ext: "PRG-BENG-SE", name: "BEng (Hons) Software Engineering", level: "BEng", body: "westminster", dept: "SOC", students: 380, short: "SE", years: [1, 2, 3] },
  { ext: "PRG-BSC-AIDS", name: "BSc (Hons) Artificial Intelligence and Data Science", level: "BSc", body: "rgu", dept: "SOC", students: 240, short: "AIDS", years: [1, 2] },
  { ext: "PRG-BA-BIS", name: "BA (Hons) Business Information Systems", level: "BA", body: "westminster", dept: "SBM", students: 210, short: "BIS", years: [1, 2] },
  { ext: "PRG-FDN-IT", name: "Foundation Certificate in Information Technology", level: "Foundation", body: "iit", dept: "FDN", students: 300, short: "FDN", years: [1] },
];

/** Staff directory. `account` gives the person a demo login with that role. */
type StaffSpec = { ext: string; name: string; title: string; dept: string; account?: Role };
const STAFF: StaffSpec[] = [
  // Base seed staff (same external IDs; demo seed moves their emails to the demo domain)
  { ext: "STF-001", name: "Dr. Nimal Perera", title: "Senior Lecturer", dept: "SOC", account: "lecturer" },
  { ext: "STF-002", name: "Ms. Ayesha Fernando", title: "Lecturer", dept: "SOC", account: "lecturer" },
  { ext: "STF-003", name: "Mr. Kasun Silva", title: "Lecturer", dept: "SOC", account: "lecturer" },
  { ext: "STF-004", name: "Ms. Dilani Jayasinghe", title: "Student Services Officer", dept: "SSO", account: "admin_staff" },
  // Lecturers
  { ext: "STF-005", name: "Dr. Ruwan Wickramasinghe", title: "Head of Computing", dept: "SOC", account: "lecturer" },
  { ext: "STF-006", name: "Ms. Nadeesha Gunawardena", title: "Lecturer", dept: "SOC", account: "lecturer" },
  { ext: "STF-007", name: "Mr. Pranavan Sivakumar", title: "Lecturer", dept: "SOC", account: "lecturer" },
  { ext: "STF-008", name: "Dr. Fathima Rizvi", title: "Senior Lecturer", dept: "SOC", account: "lecturer" },
  { ext: "STF-009", name: "Mr. Chathura Herath", title: "Lecturer", dept: "SBM", account: "lecturer" },
  { ext: "STF-010", name: "Ms. Kavitha Rajendran", title: "Senior Lecturer", dept: "SBM", account: "lecturer" },
  { ext: "STF-011", name: "Mr. Isuru Liyanage", title: "Lecturer", dept: "FDN", account: "lecturer" },
  { ext: "STF-012", name: "Ms. Sewwandi Ekanayake", title: "Assistant Lecturer", dept: "SOC" },
  { ext: "STF-013", name: "Mr. Dinesh Amarasinghe", title: "Visiting Lecturer", dept: "SOC" },
  { ext: "STF-014", name: "Ms. Abirami Nadarajah", title: "Assistant Lecturer", dept: "FDN" },
  { ext: "STF-015", name: "Mr. Imran Farook", title: "Visiting Lecturer", dept: "SBM" },
  // Professional services
  { ext: "STF-016", name: "Mrs. Thilini Bandara", title: "Senior Registrar", dept: "REG", account: "admin_staff" },
  { ext: "STF-017", name: "Mr. Lahiru Karunaratne", title: "Assistant Registrar", dept: "REG", account: "admin_staff" },
  { ext: "STF-018", name: "Ms. Janani Selvarajah", title: "Examinations Officer", dept: "REG", account: "admin_staff" },
  { ext: "STF-019", name: "Mr. Hasitha Ranasinghe", title: "Programme Administrator", dept: "SOC", account: "admin_staff" },
  { ext: "STF-020", name: "Ms. Piumi Weerasinghe", title: "Programme Administrator", dept: "SBM", account: "admin_staff" },
  { ext: "STF-021", name: "Mrs. Rashmi Abeysekara", title: "Student Counsellor", dept: "SSO", account: "admin_staff" },
  { ext: "STF-022", name: "Mr. Gayan Peiris", title: "Librarian", dept: "LIB", account: "admin_staff" },
  { ext: "STF-023", name: "Ms. Nuha Cassim", title: "International Office Coordinator", dept: "SSO", account: "admin_staff" },
  { ext: "STF-024", name: "Mr. Sandun Mendis", title: "IT Service Desk Lead", dept: "ITS", account: "admin_staff" },
  { ext: "STF-025", name: "Ms. Hiruni Gamage", title: "Communications Executive", dept: "MKT" },
];

type ModSpec = { code: string; name: string; credits: number; length: string; type: string; leader: string; weights: [string, number][] };
const M = (code: string, name: string, leader: string, length = "Semester 1", weights: [string, number][] = [["Coursework", 50], ["Exam", 50]], type = "Core", credits = 20): ModSpec => ({ code, name, credits, length, type, leader, weights });
/** Module codes taken by each programme/year. Year-2 CS/SE modules come from the base seed. */
const CURRICULUM: Record<string, ModSpec[]> = {
  "CS-1": [M("4COSC006C", "Software Development I", "STF-003", "Full year", [["Coursework", 60], ["Exam", 40]]), M("4COSC007C", "Mathematics for Computing", "STF-012"), M("4COSC008C", "Computer Systems Fundamentals", "STF-007", "Semester 2"), M("4COSC009C", "Web Design and Development", "STF-006", "Semester 1", [["Coursework", 100]])],
  "SE-1": [M("4COSC006C", "", ""), M("4COSC007C", "", ""), M("4SENG001C", "Introduction to Software Engineering", "STF-005", "Semester 2"), M("4COSC009C", "", "")],
  "CS-2": [M("5COSC021C", "", ""), M("5COSC022C", "", ""), M("5COSC023C", "", ""), M("5SENG003C", "", "")],
  "SE-2": [M("5COSC021C", "", ""), M("5COSC022C", "", ""), M("5SENG003C", "", ""), M("5SENG004C", "Software Architecture and Design Patterns", "STF-005", "Semester 2")],
  "CS-3": [M("6COSC019C", "Final Year Project", "STF-001", "Full year", [["Coursework", 100]], "Core", 40), M("6COSC020C", "Security and Forensics", "STF-008"), M("6COSC021C", "Cloud Computing", "STF-002", "Semester 2"), M("6COSC022C", "Machine Learning", "STF-008", "Semester 1", [["Coursework", 50], ["Exam", 50]], "Optional")],
  "SE-3": [M("6COSC019C", "", ""), M("6COSC020C", "", ""), M("6SENG001C", "Software Quality and Testing", "STF-007", "Semester 2"), M("6SENG002C", "DevOps and Continuous Delivery", "STF-013", "Semester 1", [["Coursework", 100]], "Optional")],
  "AIDS-1": [M("CM1601", "Programming Fundamentals", "STF-006", "Semester 1", [["Coursework", 60], ["Exam", 40]], "Core", 15), M("CM1602", "Data Science Fundamentals", "STF-008", "Semester 1", undefined, "Core", 15), M("CM1603", "Statistics for Data Science", "STF-012", "Semester 2", undefined, "Core", 15), M("CM1604", "Computer Systems", "STF-007", "Semester 2", undefined, "Core", 15)],
  "AIDS-2": [M("CM2601", "Object Oriented Development", "STF-002", "Semester 1", [["Coursework", 60], ["Exam", 40]], "Core", 15), M("CM2602", "Artificial Intelligence", "STF-008", "Semester 1", undefined, "Core", 15), M("CM2603", "Data Engineering", "STF-013", "Semester 2", undefined, "Core", 15), M("CM2604", "Machine Learning", "STF-005", "Semester 2", undefined, "Core", 15)],
  "BIS-1": [M("4BUIS008C", "Business Information Systems Foundations", "STF-009"), M("4BUIS009C", "Accounting for Managers", "STF-015", "Semester 1", [["Coursework", 40], ["Exam", 60]]), M("4BUIS010C", "Database Systems", "STF-006", "Semester 2"), M("4BUIS011C", "Principles of Marketing", "STF-010", "Semester 2", [["Coursework", 100]])],
  "BIS-2": [M("5BUIS012C", "Enterprise Systems", "STF-009"), M("5BUIS013C", "Project Management", "STF-010", "Semester 1", [["Coursework", 100]]), M("5BUIS014C", "Business Analytics", "STF-015", "Semester 2"), M("5BUIS015C", "E-Business Strategy", "STF-010", "Semester 2", [["Coursework", 70], ["Exam", 30]], "Optional")],
  "FDN-1": [M("FDN001", "Academic English and Study Skills", "STF-014", "Full year", [["Coursework", 100]], "Core", 30), M("FDN002", "Introduction to Programming", "STF-011", "Full year", [["Coursework", 60], ["Exam", 40]], "Core", 30), M("FDN003", "Mathematics for IT", "STF-011", "Full year", [["Exam", 100]], "Core", 30), M("FDN004", "Business Fundamentals", "STF-015", "Full year", undefined, "Core", 30)],
};

const ROOMS = ["GP-L1", "GP-L2", "GP-L3", "GP-L4", "SP-4LA", "SP-4LB", "SP-Lab 1", "SP-Lab 2", "SP-Lab 3", "SP-Lab 4", "RD-Lab 1", "RD-Lab 2", "RD-201", "RD-202", "RD-305"];
const DAYS = ["mon", "tue", "wed", "thu", "fri"] as const;
const SLOTS = [["08:30", "10:30"], ["10:30", "12:30"], ["13:30", "15:30"], ["15:30", "17:30"]] as const;

// ---------- main ----------

async function main() {
  checkTarget();
  // The base seed brings the core records this builds on. Run it only once, so re-runs
  // don't flip the base contacts back and forth (and fill the audit log).
  const [base] = await db.select({ id: s.programmes.id }).from(s.programmes).where(eq(s.programmes.externalId, "PRG-BSC-CS"));
  if (!base) execSync("npx tsx scripts/seed.ts", { stdio: "inherit", env: process.env });

  const upsert = async <T extends { externalId: string }>(
    tx: Tx,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic upsert over any seeded table
    table: any,
    rows: T[],
  ) =>
    rows.length === 0
      ? []
      : tx
          .insert(table)
          .values(rows)
          .onConflictDoUpdate({
            target: table.externalId,
            set: Object.fromEntries(Object.keys(rows[0]).filter((k) => k !== "externalId").map((k) => [k, sql.raw(`excluded."${toSnake(k)}"`)])),
          })
          .returning();

  // Phase 1: organisation, catalogue, people (actor "seed:demo").
  const ctx = await withActor({ label: "seed:demo" }, async (tx) => {
    const depts = await tx
      .insert(s.departments)
      .values(DEPARTMENTS)
      .onConflictDoUpdate({ target: s.departments.code, set: { name: sql`excluded.name` } })
      .returning();
    const dept = (code: string) => depts.find((d) => d.code === code)!.id;

    // Phone numbers are set only when a contact is first added, so edits made later stick.
    const staffRows = await tx
      .insert(s.staff)
      .values(STAFF.map((st, i) => ({ externalId: st.ext, name: st.name, title: st.title, email: fixedPerson(st.name).email, phone: `+94 11 257 ${String(1000 + i * 113).slice(-4)}`, departmentId: dept(st.dept) })))
      .onConflictDoUpdate({ target: s.staff.externalId, set: { name: sql`excluded.name`, title: sql`excluded.title`, email: sql`excluded.email`, departmentId: sql`excluded.department_id` } })
      .returning();
    const staffId = (ext: string) => staffRows.find((r) => r.externalId === ext)!.id;

    const progRows = await upsert(
      tx,
      s.programmes,
      PROGRAMMES.map((p) => ({ externalId: p.ext, name: p.name, level: p.level, awardingBody: p.body, departmentId: dept(p.dept), studentCount: p.students })),
    );

    // Batches and groups. CS/SE Year 2 keep the base seed's IDs so its timetable stays.
    const batchSpecs = PROGRAMMES.flatMap((p) =>
      p.years.map((y) => ({ p, y, key: `${p.short}-${y}`, ext: `BAT-${p.short}-Y${y}-2627` })),
    );
    const batchRows = await upsert(
      tx,
      s.batches,
      batchSpecs.map((b) => ({
        externalId: b.ext,
        programmeId: progRows.find((r) => r.externalId === b.p.ext)!.id,
        name: b.p.short === "FDN" ? "Foundation 2026/27" : `${b.p.short} Year ${b.y}`,
        yearOfStudy: b.y,
        academicYear: AY,
        studentCount: Math.round(b.p.students / b.p.years.length),
      })),
    );
    const groupSpecs = batchSpecs.flatMap((b) => {
      const n = b.p.short === "FDN" ? 3 : 2;
      const level = b.p.short === "FDN" ? "L3" : `L${b.y + 3}`;
      return Array.from({ length: n }, (_, i) => ({ b, code: `G${i + 1}`, ext: `GRP-${b.p.short}-Y${b.y}-G${i + 1}`, level }));
    });
    const groupRows = await upsert(
      tx,
      s.groups,
      groupSpecs.map((g) => ({
        externalId: g.ext,
        batchId: batchRows.find((r) => r.externalId === g.b.ext)!.id,
        code: g.code,
        level: g.level,
        studentCount: Math.round(g.b.p.students / g.b.p.years.length / (g.b.p.short === "FDN" ? 3 : 2)),
      })),
    );

    // Modules: define each code once (first full spec wins), then link to batches.
    const modSpecs = new Map<string, ModSpec>();
    for (const list of Object.values(CURRICULUM)) for (const m of list) if (m.name && !modSpecs.has(m.code)) modSpecs.set(m.code, m);
    await upsert(
      tx,
      s.modules,
      [...modSpecs.values()].map((m) => ({
        externalId: `MOD-${m.code}`,
        code: m.code,
        name: m.name,
        credits: m.credits,
        length: m.length,
        type: m.type,
        leaderStaffId: staffId(m.leader),
        assessmentWeighting: m.weights.map(([component, weight]) => ({ component, weight })),
        deliveryPlanUrl: `https://example.org/delivery/${m.code}`,
        handbookUrl: `https://example.org/handbook/${m.code}`,
      })),
    );
    const allMods = await tx.select().from(s.modules);
    const modByCode = new Map(allMods.map((m) => [m.code, m]));

    const batchModuleRows = batchSpecs.flatMap((b) =>
      CURRICULUM[b.key].map((m) => ({ batchId: batchRows.find((r) => r.externalId === b.ext)!.id, moduleId: modByCode.get(m.code)!.id })),
    );
    await tx.insert(s.batchModules).values(batchModuleRows).onConflictDoNothing();
    // Every module leader teaches it; a second lecturer helps on the big Year-1 modules.
    const lecturerRows = allMods.filter((m) => m.leaderStaffId).map((m) => ({ moduleId: m.id, staffId: m.leaderStaffId! }));
    lecturerRows.push(
      { moduleId: modByCode.get("4COSC006C")!.id, staffId: staffId("STF-012") },
      { moduleId: modByCode.get("4COSC009C")!.id, staffId: staffId("STF-013") },
      { moduleId: modByCode.get("FDN002")!.id, staffId: staffId("STF-014") },
    );
    await tx.insert(s.moduleLecturers).values(lecturerRows).onConflictDoNothing();

    // Timetable: a lecture and a tutorial or lab per module per group, with no clashes
    // for the group, the lecturer or the room. Base-seed sessions are kept and worked around.
    const existing = await tx.select().from(s.timetableEntries).where(sql`${s.timetableEntries.externalId} not like 'TT-D-%'`);
    const busy = new Set<string>();
    const mark = (kind: string, id: string, day: string, start: string) => busy.add(`${kind}|${id}|${day}|${start.slice(0, 5)}`);
    const free = (kind: string, id: string, day: string, start: string) => !busy.has(`${kind}|${id}|${day}|${start}`);
    for (const e of existing) {
      mark("g", e.groupId, e.day, e.startTime);
      if (e.lecturerStaffId) mark("l", e.lecturerStaffId, e.day, e.startTime);
      if (e.room) mark("r", e.room, e.day, e.startTime);
    }
    const haveSession = new Set(existing.map((e) => `${e.groupId}|${e.moduleId}`));
    type Day = (typeof DAYS)[number];
    const tt: (typeof s.timetableEntries.$inferInsert & { externalId: string })[] = [];
    let slotSeed = 0;
    const unplaced: string[] = [];
    for (const g of groupSpecs) {
      const groupId = groupRows.find((r) => r.externalId === g.ext)!.id;
      for (const m of CURRICULUM[g.b.key]) {
        const mod = modByCode.get(m.code)!;
        if (haveSession.has(`${groupId}|${mod.id}`)) continue;
        const lecturerId = mod.leaderStaffId!;
        for (const kind of ["Lecture", g.b.p.short === "BIS" || g.b.p.short === "FDN" ? "Tutorial" : "Lab"] as const) {
          const n = DAYS.length * SLOTS.length;
          let placed = false;
          for (let k = 0; k < n; k++) {
            const idx = (slotSeed * 7 + k) % n;
            const day = DAYS[idx % DAYS.length] as Day;
            const [start, end] = SLOTS[Math.floor(idx / DAYS.length)];
            const rooms = kind === "Lab" ? ROOMS.filter((r) => r.includes("Lab")) : ROOMS.filter((r) => !r.includes("Lab"));
            const room = rooms.find((r) => free("r", r, day, start));
            if (!room || !free("g", groupId, day, start) || !free("l", lecturerId, day, start)) continue;
            mark("g", groupId, day, start);
            mark("l", lecturerId, day, start);
            mark("r", room, day, start);
            tt.push({
              externalId: `TT-D-${g.ext.slice(4)}-${m.code}-${kind === "Lecture" ? "L" : "T"}`,
              moduleId: mod.id,
              groupId,
              lecturerStaffId: lecturerId,
              day,
              startTime: start,
              endTime: end,
              room,
              sessionType: kind,
              status: "scheduled",
              statusNote: null,
            });
            placed = true;
            break;
          }
          if (!placed) unplaced.push(`${g.ext} ${m.code} ${kind}`);
          slotSeed++;
        }
      }
    }
    if (unplaced.length) console.warn(`No clash-free slot for ${unplaced.length} sessions:`, unplaced);
    // A few realistic changes this week.
    const changes: [string, "cancelled" | "online", string][] = [
      ["TT-D-CS-Y1-G2-4COSC007C-L", "cancelled", "Lecturer on exam board duty. Catch-up session on Saturday 9 AM."],
      ["TT-D-AIDS-Y2-G1-CM2602-L", "online", "Online this week on Teams: link on Moodle"],
      ["TT-D-BIS-Y1-G1-4BUIS009C-T", "cancelled", "Public holiday. Tutorial questions posted on Blackboard."],
      ["TT-D-SE-Y3-G1-6COSC020C-L", "online", "Guest lecture streamed from the Colombo campus"],
      ["TT-D-FDN-Y1-G3-FDN003-L", "online", "Online revision session"],
    ];
    for (const [ext, status, note] of changes) {
      const row = tt.find((t) => t.externalId === ext);
      if (row) Object.assign(row, { status, statusNote: note });
    }
    await upsert(tx, s.timetableEntries, tt);

    // Academic calendar.
    const progId = (ext: string) => progRows.find((r) => r.externalId === ext)!.id;
    const modId = (code: string) => modByCode.get(code)!.id;
    const cal = (externalId: string, title: string, kind: "term" | "exam" | "holiday" | "deadline" | "event", startsOn: string, endsOn: string | null = null, programmeId: string | null = null, moduleId: string | null = null) => ({ externalId, title, kind, startsOn, endsOn, academicYear: AY, programmeId, moduleId });
    await upsert(tx, s.calendarEvents, [
      cal("CAL-2627-ORIENT", "Orientation week for new students", "event", "2026-09-14", "2026-09-18"),
      cal("CAL-2627-S2", "Semester 2 teaching", "term", "2027-01-25", "2027-05-07"),
      cal("CAL-2627-EX2", "Semester 2 exams", "exam", "2027-05-17", "2027-05-28"),
      cal("CAL-2627-RESIT", "Resit exams", "exam", "2027-07-12", "2027-07-16"),
      cal("CAL-2627-FDN-EX", "Foundation mid-year exams", "exam", "2027-01-04", "2027-01-08", progId("PRG-FDN-IT")),
      cal("CAL-2627-PONGAL", "Thai Pongal (campus closed)", "holiday", "2027-01-14"),
      cal("CAL-2627-INDEP", "Independence Day (campus closed)", "holiday", "2027-02-04"),
      cal("CAL-2627-NEWYEAR", "Sinhala and Tamil New Year break", "holiday", "2027-04-12", "2027-04-16"),
      cal("CAL-2627-CUTTING", "Cutting Edge project exhibition", "event", "2026-12-12"),
      cal("CAL-2627-HACK", "IEEE IIT hackathon", "event", "2026-12-05", "2026-12-06"),
      cal("CAL-2627-CAREERS", "Industry careers fair", "event", "2027-02-18"),
      cal("CAL-2627-SPORTS", "Inter-faculty sports day", "event", "2027-03-06"),
      cal("CAL-2627-GRAD", "Graduation ceremony (class of 2026)", "event", "2027-03-20"),
      cal("CAL-2627-MITIG", "Mitigating circumstances deadline (Semester 1)", "deadline", "2027-01-25"),
      cal("CAL-2627-FYP-PPRS", "Final year project PPRS due", "deadline", "2026-12-04", null, null, modId("6COSC019C")),
      cal("CAL-2627-FYP-IPD", "Final year project interim demo", "deadline", "2027-02-12", null, null, modId("6COSC019C")),
      cal("CAL-2627-SD1-CW", "Software Development I coursework 1 due", "deadline", "2026-12-10", null, null, modId("4COSC006C")),
      cal("CAL-2627-WEB-CW", "Web Design portfolio submission", "deadline", "2026-12-15", null, null, modId("4COSC009C")),
      cal("CAL-2627-SEC-CW", "Security and Forensics report due", "deadline", "2026-12-17", null, null, modId("6COSC020C")),
      cal("CAL-2627-CM1602-CW", "Data Science Fundamentals notebook due", "deadline", "2026-12-11", null, null, modId("CM1602")),
      cal("CAL-2627-CM2602-CW", "AI coursework: search agents due", "deadline", "2026-12-16", null, null, modId("CM2602")),
      cal("CAL-2627-BIS-CW", "Accounting for Managers case study due", "deadline", "2026-12-09", null, null, modId("4BUIS009C")),
      cal("CAL-2627-PM-CW", "Project Management group report due", "deadline", "2026-12-18", null, null, modId("5BUIS013C")),
      cal("CAL-2627-FDN-ENG", "Academic English essay due", "deadline", "2026-12-07", null, null, modId("FDN001")),
      cal("CAL-2627-ALGO-CW", "Algorithms coursework due", "deadline", "2026-12-11", null, null, modId("5SENG003C")),
    ]);

    // Clubs and documents.
    await upsert(tx, s.clubs, [
      { externalId: "CLB-IEEE", name: "IEEE Student Branch", overview: "Technical talks, hackathons and workshops.", committeeContacts: [{ name: "Ravindu Herath", role: "Chair", email: `ieee@${DEMO_DOMAIN}` }], memberCount: 210, signupUrl: "https://example.org/forms/ieee" },
      { externalId: "CLB-LEO", name: "Leo Club", overview: "Community service projects.", committeeContacts: [{ name: "Sanduni Perera", role: "President", email: `leo@${DEMO_DOMAIN}` }], memberCount: 95, signupUrl: "https://example.org/forms/leo" },
      { externalId: "CLB-GDG", name: "Google Developer Student Club", overview: "Study jams, cloud and Android workshops, and the annual DevFest.", committeeContacts: [{ name: "Janith Bandara", role: "Lead", email: `gdsc@${DEMO_DOMAIN}` }], memberCount: 180, signupUrl: "https://example.org/forms/gdsc" },
      { externalId: "CLB-ROTARACT", name: "Rotaract Club", overview: "Leadership, fellowship and service with the wider Rotary family.", committeeContacts: [{ name: "Tharani Selvarajah", role: "President", email: `rotaract@${DEMO_DOMAIN}` }], memberCount: 120, signupUrl: "https://example.org/forms/rotaract" },
      { externalId: "CLB-MEDIA", name: "Media Unit", overview: "Photography, video and design for campus events.", committeeContacts: [{ name: "Kavindu Silva", role: "Head", email: `media@${DEMO_DOMAIN}` }], memberCount: 60, signupUrl: "https://example.org/forms/media" },
      { externalId: "CLB-CRICKET", name: "Cricket Club", overview: "Training twice a week and the inter-university tournament.", committeeContacts: [{ name: "Dilshan Fernando", role: "Captain", email: `cricket@${DEMO_DOMAIN}` }], memberCount: 45, signupUrl: "https://example.org/forms/cricket" },
      { externalId: "CLB-DEBATE", name: "Debating Society", overview: "British Parliamentary debating in English, Sinhala and Tamil.", committeeContacts: [{ name: "Aysha Nizar", role: "President", email: `debate@${DEMO_DOMAIN}` }], memberCount: 40, signupUrl: "https://example.org/forms/debate" },
      { externalId: "CLB-MUSIC", name: "Music Society", overview: "Jam sessions, the annual concert and the campus band.", committeeContacts: [{ name: "Oshadhi Wijeratne", role: "Secretary", email: `music@${DEMO_DOMAIN}` }], memberCount: 75, signupUrl: "https://example.org/forms/music" },
    ]);
    const doc = (ext: string, title: string, category: "iit" | "westminster", kind: "policy" | "handbook" | "form" | "guide", version: string, d: string) => ({ externalId: ext, title, category, kind, fileUrl: `https://example.org/docs/${ext.toLowerCase()}.pdf`, version, departmentId: dept(d) });
    await upsert(tx, s.documents, [
      doc("DOC-SE-HANDBOOK", "BEng Software Engineering programme handbook", "westminster", "handbook", "2026/27", "SOC"),
      doc("DOC-AIDS-HANDBOOK", "BSc AI and Data Science programme handbook", "iit", "handbook", "2026/27", "SOC"),
      doc("DOC-BIS-HANDBOOK", "BA Business Information Systems programme handbook", "westminster", "handbook", "2026/27", "SBM"),
      doc("DOC-FDN-HANDBOOK", "Foundation programme handbook", "iit", "handbook", "2026/27", "FDN"),
      doc("DOC-EXTENSION", "Coursework extension request form", "iit", "form", "2026.2", "REG"),
      doc("DOC-DEFERRAL", "Deferral and leave of absence form", "iit", "form", "2026.1", "REG"),
      doc("DOC-LETTER", "Student status letter request form", "iit", "form", "2025.3", "REG"),
      doc("DOC-PLAGIARISM", "Academic misconduct policy", "westminster", "policy", "2026/27", "REG"),
      doc("DOC-ATTEND", "Attendance and engagement policy", "iit", "policy", "4.0", "REG"),
      doc("DOC-IT-AUP", "IT acceptable use policy", "iit", "policy", "2.1", "ITS"),
      doc("DOC-REFERENCING", "Harvard referencing guide", "iit", "guide", "2026", "LIB"),
      doc("DOC-WIFI", "Connecting to campus Wi-Fi", "iit", "guide", "2026", "ITS"),
      doc("DOC-WELLBEING", "Student wellbeing and counselling guide", "iit", "guide", "2026", "SSO"),
    ]);

    // ---------- people ----------
    type U = typeof s.users.$inferInsert;
    const users: (U & { _staffExt?: string; _repBatchExt?: string })[] = [];
    // Staff with accounts (10 lecturers, 10 admin staff).
    for (const st of STAFF) if (st.account) users.push({ email: fixedPerson(st.name).email, name: st.name.replace(/^(Dr|Prof|Mr|Ms|Mrs)\.? /, ""), role: st.account, departmentId: dept(st.dept), _staffExt: st.ext });
    // Keep the base seed's two reps' names free for them.
    fixedPerson("Sahan Wijesinghe");
    fixedPerson("Tharushi de Mel");
    // Students: 100 spread over every group.
    for (let i = 0; i < 100; i++) {
      const g = groupSpecs[i % groupSpecs.length];
      const p = person();
      users.push({ email: p.email, name: p.name, role: "student", batchId: batchRows.find((r) => r.externalId === g.b.ext)!.id, groupId: groupRows.find((r) => r.externalId === g.ext)!.id });
    }
    // Batch reps: one for each of the first 10 batches. CS Y2 and SE Y2 keep the base seed's reps.
    const repBatches = batchSpecs.slice(0, 10);
    for (const b of repBatches) {
      const p = b.key === "CS-2" ? fixedPerson("Sahan Wijesinghe") : b.key === "SE-2" ? fixedPerson("Tharushi de Mel") : person();
      const g = groupSpecs.find((x) => x.b.ext === b.ext)!;
      users.push({ email: p.email, name: p.name, role: "batch_rep", batchId: batchRows.find((r) => r.externalId === b.ext)!.id, groupId: groupRows.find((r) => r.externalId === g.ext)!.id, _repBatchExt: b.ext });
    }
    // Content managers (10) and system admins (10).
    const cmDepts = ["MKT", "MKT", "MKT", "SRU", "SRU", "SRU", "SOC", "SBM", "REG", "LIB"];
    for (const d of cmDepts) users.push({ ...person(), role: "content_manager", departmentId: dept(d) });
    for (let i = 0; i < 10; i++) users.push({ ...person(), role: "system_admin", departmentId: dept("ITS") });

    const signInDays = (i: number) => new Date(Date.UTC(2026, 10, 30, 3) - (i % 21) * 86400000 - (i % 7) * 3600000);
    await tx
      .insert(s.users)
      .values(users.map((u, i) => ({ email: u.email, name: u.name, role: u.role, departmentId: u.departmentId, batchId: u.batchId, groupId: u.groupId, lastSignInAt: i % 9 === 0 ? null : signInDays(i) })))
      .onConflictDoNothing({ target: s.users.email });
    const userRows = await tx.select().from(s.users).where(inArray(s.users.email, users.map((u) => u.email)));
    const userByEmail = new Map(userRows.map((u) => [u.email, u]));

    // Link staff directory entries and batch reps to their accounts.
    for (const u of users) {
      const row = userByEmail.get(u.email)!;
      if (u._staffExt) await tx.update(s.staff).set({ userId: row.id }).where(and(eq(s.staff.externalId, u._staffExt), sql`${s.staff.userId} is distinct from ${row.id}`));
    }
    await upsert(
      tx,
      s.batchReps,
      users
        .filter((u) => u._repBatchExt)
        .map((u, i) => ({
          externalId: u._repBatchExt === "BAT-CS-Y2-2627" ? "REP-CS-Y2-1" : u._repBatchExt === "BAT-SE-Y2-2627" ? "REP-SE-Y2-1" : `REP-${u._repBatchExt!.slice(4, -5)}-1`,
          batchId: u.batchId!,
          name: u.name!,
          phone: phone(i + 1),
          email: u.email,
          userId: userByEmail.get(u.email)!.id,
        })),
    );

    const byRole = (r: Role) => users.filter((u) => u.role === r).map((u) => userByEmail.get(u.email)!);
    return {
      byRole,
      batchId: (ext: string) => batchRows.find((r) => r.externalId === ext)!.id,
      progId,
      dept,
    };
  });

  const admins = ctx.byRole("system_admin");
  const cms = ctx.byRole("content_manager");
  const adminStaff = ctx.byRole("admin_staff");

  // Phase 2: role history, written as a demo system admin so the admin pages show it.
  const demoIds = [...admins, ...cms, ...ctx.byRole("batch_rep"), ...adminStaff, ...ctx.byRole("lecturer")].map((u) => u.id);
  const hasHistory = await db.select({ n: sql<number>`count(*)::int` }).from(s.roleChanges).where(inArray(s.roleChanges.userId, demoIds));
  if (hasHistory[0].n === 0) {
    const day = (d: number) => new Date(Date.UTC(2026, 8, 1) + d * 86400000);
    const hist: (typeof s.roleChanges.$inferInsert)[] = [];
    ctx.byRole("batch_rep").forEach((u, i) => hist.push({ userId: u.id, fromRole: "student", toRole: "batch_rep", changedBy: admins[i % 3].id, reason: "Elected batch representative for 2026/27", changedAt: day(20 + i) }));
    cms.slice(0, 4).forEach((u, i) => hist.push({ userId: u.id, fromRole: "admin_staff", toRole: "content_manager", changedBy: admins[0].id, reason: "Now owns announcements and documents for their department", changedAt: day(5 + i) }));
    cms.slice(3, 6).forEach((u, i) => hist.push({ userId: u.id, fromRole: "student", toRole: "content_manager", changedBy: admins[1].id, reason: "SRU committee member, posts SRU notices", changedAt: day(25 + i) }));
    admins.slice(5, 8).forEach((u, i) => hist.push({ userId: u.id, fromRole: "admin_staff", toRole: "system_admin", changedBy: admins[0].id, reason: "Joined the IT Services team that runs UniPortal", changedAt: day(2 + i) }));
    hist.push({ userId: adminStaff[3].id, fromRole: "lecturer", toRole: "admin_staff", changedBy: admins[2].id, reason: "Moved from teaching to programme administration", changedAt: day(40) });
    hist.push({ userId: adminStaff[3].id, fromRole: "student", toRole: "lecturer", changedBy: admins[2].id, reason: "Signed in before the role was set up; corrected", changedAt: day(1) });
    await withActor({ userId: admins[0].id }, (tx) => tx.insert(s.roleChanges).values(hist));
  }

  // Phase 3: announcements, each posted by a demo content manager (shows in the audit log under their name).
  const ann = (title: string, body: string, category: "academic" | "sru", daysAgo: number, extra: Partial<typeof s.announcements.$inferInsert> = {}) => ({ title, body, category, publishedAt: new Date(Date.UTC(2026, 10, 30, 4) - daysAgo * 86400000), ...extra });
  const announcements = [
    ann("Campus closed for Thai Pongal", "The campus is closed on 14 January. Lectures that day will be rescheduled by your programme office.", "academic", 1),
    ann("Library hours extended for exams", "From 7 December the library is open until 10 PM on weekdays and 6 PM on Saturdays.", "academic", 2),
    ann("Cutting Edge exhibition: call for projects", "Final year students can register their projects for the Cutting Edge exhibition on 12 December. Registration closes on 5 December.", "academic", 3, { audience: { batchIds: [ctx.batchId("BAT-CS-Y3-2627"), ctx.batchId("BAT-SE-Y3-2627")] } }),
    ann("IEEE hackathon this weekend", "Teams of up to four. Food, mentors and prizes. Sign up through the IEEE Student Branch page.", "sru", 4),
    ann("Foundation: mid-year exam timetable", "Your mid-year exams run from 4 to 8 January. Check the calendar for each paper.", "academic", 5, { audience: { programmeIds: [ctx.progId("PRG-FDN-IT")] } }),
    ann("AI and Data Science: guest talk on LLMs", "A guest talk on building with large language models, 9 December, 2 PM, GP-L1.", "academic", 6, { audience: { programmeIds: [ctx.progId("PRG-BSC-AIDS")] } }),
    ann("BIS Year 2: industry visit", "The Enterprise Systems class visits a Colombo software company on 11 December. Bus leaves at 8 AM.", "academic", 7, { audience: { batchIds: [ctx.batchId("BAT-BIS-Y2-2627")] } }),
    ann("SRU elections: results", "Thank you to everyone who voted. The new SRU committee is listed on the SRU notice board.", "sru", 9),
    ann("Wi-Fi maintenance on Saturday", "Campus Wi-Fi will be down from 6 AM to 10 AM on Saturday for upgrades.", "academic", 10),
    ann("Counselling drop-in sessions", "Student Services runs drop-in counselling every Wednesday, 12:30 to 2 PM, in the Student Services office.", "academic", 12),
    ann("Sports day volunteers needed", "The SRU is looking for volunteers for the inter-faculty sports day in March.", "sru", 14),
    ann("Lecturer office hours", "Lecturers now list their weekly office hours on each module page.", "academic", 16, { audience: { roles: ["student", "batch_rep"] } }),
    ann("Batch reps: monthly meeting", "Batch reps meet the programme leaders on the first Monday of each month, 4 PM, RD-201.", "academic", 18, { audience: { roles: ["batch_rep"] } }),
  ];
  const existingTitles = new Set((await db.select({ t: s.announcements.title }).from(s.announcements)).map((r) => r.t));
  const toAdd = announcements.filter((a) => !existingTitles.has(a.title));
  for (const [i, a] of toAdd.entries()) {
    const author = cms[i % cms.length];
    await withActor({ userId: author.id }, (tx) => tx.insert(s.announcements).values({ ...a, authorId: author.id }));
  }

  // Phase 4: connected sheets (paused, so the scheduled sync never calls Google) and run history.
  const DS: [Dataset, string, string][] = [
    ["programmes", "Programmes", "Registry"], ["batches", "Batches", "Registry"], ["groups", "Groups", "Registry"], ["staff", "Staff directory", "HR"],
    ["modules", "Module catalogue", "Programme office"], ["timetable", "Timetable", "Timetabling"], ["calendar", "Academic calendar", "Registry"],
    ["batch_reps", "Batch reps", "SRU"], ["clubs", "Clubs and societies", "SRU"], ["documents", "Policies and forms", "Registry"],
  ];
  const sources = await withActor({ userId: admins[0].id }, async (tx) => {
    const existing = await tx.select().from(s.syncSources).where(like(s.syncSources.name, "% (demo)"));
    const missing = DS.filter(([d]) => !existing.some((e) => e.dataset === d));
    if (missing.length)
      await tx.insert(s.syncSources).values(
        missing.map(([dataset, label, owner]) => ({
          name: `${label} (demo)`,
          dataset,
          spreadsheetId: `demo-sheet-${dataset.replace("_", "-")}`,
          range: label,
          ownerEmail: `${owner.toLowerCase().replace(/ /g, ".")}@${DEMO_DOMAIN}`,
          enabled: false,
        })),
      );
    return tx.select().from(s.syncSources).where(like(s.syncSources.name, "% (demo)"));
  });
  const runCount = await db.select({ n: sql<number>`count(*)::int` }).from(s.syncRuns).where(inArray(s.syncRuns.sourceId, sources.map((x) => x.id)));
  if (runCount[0].n === 0) {
    const src = (d: Dataset) => sources.find((x) => x.dataset === d)!;
    const at = (daysAgo: number, h: number) => new Date(Date.UTC(2026, 10, 30, h) - daysAgo * 86400000);
    const runs: (typeof s.syncRuns.$inferInsert)[] = [];
    for (let d = 6; d >= 0; d--) {
      for (const [dataset] of DS) {
        const rows = dataset === "timetable" ? 96 : dataset === "calendar" ? 30 : dataset === "staff" ? 25 : 12;
        const changed = d === 6 ? rows : (d * 7 + dataset.length) % 5 === 0 ? 2 : 0;
        runs.push({ sourceId: src(dataset).id, dataset, trigger: "scheduled", status: "succeeded", startedAt: at(d, 0), finishedAt: at(d, 0), rowsRead: rows, inserted: d === 6 ? rows : 0, updated: d === 6 ? 0 : changed, unchanged: d === 6 ? 0 : rows - changed });
      }
    }
    runs.push(
      { sourceId: src("timetable").id, dataset: "timetable", trigger: "manual", triggeredBy: adminStaff[0].id, status: "partial", startedAt: at(2, 6), finishedAt: at(2, 6), rowsRead: 98, updated: 3, unchanged: 93, skipped: 2, issues: [{ row: 41, column: "start_time", value: "9.30am", message: "Use 24-hour time such as 09:30" }, { row: 77, column: "group", value: "GRP-CS-Y2-G4", message: "No group with this ID. Add it to the Groups sheet first." }] },
      { sourceId: src("batch_reps").id, dataset: "batch_reps", trigger: "manual", triggeredBy: admins[1].id, status: "failed", startedAt: at(4, 8), finishedAt: at(4, 8), rowsRead: 0, issues: [{ row: null, column: null, message: "Could not read the sheet: the service account has no access. Share the sheet with it as Viewer." }] },
      { sourceId: null, dataset: "clubs", trigger: "upload", triggeredBy: cms[3].id, fileName: "clubs-2026-27.csv", status: "partial", startedAt: at(3, 5), finishedAt: at(3, 5), rowsRead: 9, updated: 2, unchanged: 6, skipped: 1, issues: [{ row: 3, column: "member_count", value: "about 40", message: "Must be a whole number" }] },
      { sourceId: null, dataset: "calendar", trigger: "upload", triggeredBy: adminStaff[1].id, fileName: "calendar-semester-2.csv", status: "succeeded", startedAt: at(1, 9), finishedAt: at(1, 9), rowsRead: 6, inserted: 4, unchanged: 2 },
    );
    await db.insert(s.syncRuns).values(runs);
  }

  // Phase 5: a few everyday edits by named people, so the audit log shows real actors.
  await withActor({ userId: adminStaff[4].id }, (tx) =>
    tx.update(s.staff).set({ phone: "+94 11 257 0420" }).where(and(eq(s.staff.externalId, "STF-019"), sql`${s.staff.phone} is distinct from '+94 11 257 0420'`)),
  );
  await withActor({ userId: cms[0].id }, (tx) =>
    tx.update(s.announcements).set({ pinned: true }).where(and(eq(s.announcements.title, "Library hours extended for exams"), eq(s.announcements.pinned, false))),
  );
  await withActor({ userId: admins[0].id }, (tx) =>
    tx.update(s.quickLinks).set({ sortOrder: 5 }).where(and(eq(s.quickLinks.label, "Engagement Hub"), eq(s.quickLinks.sortOrder, 4))),
  );
  await withActor({ userId: admins[0].id }, async (tx) => {
    const have = await tx.select({ id: s.quickLinks.id }).from(s.quickLinks).where(eq(s.quickLinks.label, "Library catalogue"));
    if (have.length === 0)
      await tx.insert(s.quickLinks).values([
        { label: "Library catalogue", url: "https://example.org/library", sortOrder: 4 },
        { label: "IT Service Desk", url: "https://example.org/servicedesk", sortOrder: 6 },
      ]);
  });

  const counts = await db.execute(sql`
    select role::text, count(*)::int as n from users where email like ${"%@" + DEMO_DOMAIN} group by role order by role`);
  console.log("Demo users by role:", Object.fromEntries((counts as unknown as { role: string; n: number }[]).map((r) => [r.role, r.n])));
  console.log("Demo seed complete.");
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function toSnake(k: string) {
  return k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
