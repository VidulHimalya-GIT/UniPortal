import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, like } from "drizzle-orm";

/** Creates its own data so it passes on an empty database (CI) and a seeded one. */
describe.skipIf(!process.env.DATABASE_URL)("search", async () => {
  const { db, schema: s } = await import("@/db");
  const { withActor } = await import("@/db/actor");
  const { search } = await import("../modules");
  const tag = `ZQ${Date.now()}`;
  const student = { role: "student" as const, programmeId: null, batchId: null, groupId: null };

  beforeAll(async () => {
    await withActor({ label: "test" }, async (tx) => {
      await tx.insert(s.modules).values({ externalId: `${tag}-M`, code: `${tag}C`, name: `Quantum Basket Weaving ${tag}` });
      await tx.insert(s.announcements).values({ title: `Batch-only notice ${tag}`, body: "x", category: "academic", audience: { batchIds: ["00000000-0000-0000-0000-000000000000"] } });
      await tx.insert(s.announcements).values({ title: `Everyone notice ${tag}`, body: "x", category: "academic" });
    });
  });

  afterAll(async () => {
    await db.delete(s.modules).where(eq(s.modules.externalId, `${tag}-M`));
    await db.delete(s.announcements).where(like(s.announcements.title, `%${tag}`));
  });

  it("ignores very short queries and escapes wildcards", async () => {
    expect(await search("a", student)).toEqual([]);
    expect(await search("%%", student)).toEqual([]);
  });

  it("finds modules by code and name, case-insensitively", async () => {
    const byName = await search(`quantum basket weaving ${tag.toLowerCase()}`, student);
    expect(byName.some((h) => h.kind === "Module" && h.href === `/modules/${tag}C`)).toBe(true);
    const byCode = await search(`${tag}c`, student);
    expect(byCode.some((h) => h.kind === "Module")).toBe(true);
  });

  it("hides notices aimed at another batch", async () => {
    const hits = await search(`notice ${tag}`, student);
    expect(hits.filter((h) => h.kind === "Notice").map((h) => h.title)).toEqual([`Everyone notice ${tag}`]);
  });
});
