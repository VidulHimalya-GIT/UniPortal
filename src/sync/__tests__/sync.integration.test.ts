/** End-to-end import tests against Postgres. Skipped without DATABASE_URL. */
import { afterAll, describe, expect, it } from "vitest";
import { eq, like } from "drizzle-orm";

const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("runImport", async () => {
  const { db, schema: s } = await import("@/db");
  const { runImport } = await import("../run");
  const tag = `T${Date.now()}`;

  afterAll(async () => {
    // Remove test rows (children first) so the dev database stays clean.
    await db.delete(s.timetableEntries).where(like(s.timetableEntries.externalId, `${tag}-%`));
    await db.delete(s.batches).where(like(s.batches.externalId, `${tag}-%`));
    await db.delete(s.programmes).where(like(s.programmes.externalId, `${tag}-%`));
  });

  it("aborts on a missing required column and writes nothing", async () => {
    const run = await runImport({
      dataset: "programmes",
      trigger: "upload",
      values: [["Programme ID", "Name"], [`${tag}-P1`, "Test"]],
    });
    expect(run.status).toBe("failed");
    expect(run.issues.map((i) => i.column)).toEqual(expect.arrayContaining(["level", "awarding_body"]));
    expect(await db.select().from(s.programmes).where(eq(s.programmes.externalId, `${tag}-P1`))).toHaveLength(0);
  });

  it("imports good rows, skips bad ones with row and column, and is idempotent", async () => {
    const values = [
      ["Programme ID", "Name", "Level", "Awarding Body", "Students", "Notes"],
      [`${tag}-P1`, "BSc Test One", "BSc", "Westminster", "120", "extra column is ignored"],
      [`${tag}-P2`, "BSc Test Two", "BSc", "Mars University", "", ""],
      ["", "", "", "", "", ""],
      [`${tag}-P1`, "Dup", "BSc", "IIT", "1", ""],
    ];
    const first = await runImport({ dataset: "programmes", trigger: "upload", values });
    expect(first.status).toBe("partial");
    expect(first).toMatchObject({ rowsRead: 3, inserted: 1, skipped: 2 });
    expect(first.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 3, column: "awarding_body" }),
        expect.objectContaining({ row: 5, column: "programme_id", message: expect.stringContaining("row 2") }),
      ]),
    );

    const again = await runImport({ dataset: "programmes", trigger: "upload", values });
    expect(again).toMatchObject({ inserted: 0, updated: 0, unchanged: 1 });

    values[1][4] = "130";
    const changed = await runImport({ dataset: "programmes", trigger: "upload", values });
    expect(changed).toMatchObject({ updated: 1 });
    const audit = await db.select().from(s.auditLog).where(eq(s.auditLog.actorLabel, `sync:${changed.id}`));
    expect(audit).toHaveLength(1);
    expect((audit[0].after as { student_count: number }).student_count).toBe(130);
  });

  it("resolves references and reports unknown IDs on the right column", async () => {
    await runImport({
      dataset: "programmes",
      trigger: "upload",
      values: [["programme_id", "name", "level", "awarding_body"], [`${tag}-P9`, "Prog", "BSc", "IIT"]],
    });
    const run = await runImport({
      dataset: "batches",
      trigger: "upload",
      values: [
        ["batch_id", "programme_id", "name", "year", "academic_year"],
        [`${tag}-B1`, `${tag}-P9`, "Year 1", "1", "2026/27"],
        [`${tag}-B2`, "NOPE", "Year 2", "2", "2026/27"],
      ],
    });
    expect(run).toMatchObject({ inserted: 1, skipped: 1 });
    expect(run.issues[0]).toMatchObject({ row: 3, column: "programme_id" });
  });

  it("parses timetable rows in the formats staff actually type", async () => {
    // Uses the demo seed's module and group when present.
    const [grp] = await db.select().from(s.groups).where(eq(s.groups.externalId, "GRP-CS-Y2-G1"));
    if (!grp) return;
    const run = await runImport({
      dataset: "timetable",
      trigger: "upload",
      values: [
        ["Session ID", "Module Code", "Group", "Day", "Start Time", "End Time", "Venue", "Status", "Note"],
        [`${tag}-S1`, "5COSC022C", "GRP-CS-Y2-G1", "Friday", "1.30 pm", "3.30 pm", "GP-L3", "Moved online", "Zoom"],
        [`${tag}-S2`, "5COSC022C", "GRP-CS-Y2-G1", "Friday", "15:30", "13:30", "GP-L3", "", ""],
      ],
    });
    expect(run).toMatchObject({ inserted: 1, skipped: 1 });
    expect(run.issues[0]).toMatchObject({ row: 3, column: "end" });
    const [row] = await db.select().from(s.timetableEntries).where(eq(s.timetableEntries.externalId, `${tag}-S1`));
    expect(row).toMatchObject({ day: "fri", startTime: "13:30:00", endTime: "15:30:00", status: "online" });
  });
});
