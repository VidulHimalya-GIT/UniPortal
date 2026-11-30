import { describe, expect, it } from "vitest";

describe.skipIf(!process.env.DATABASE_URL)("search", async () => {
  const { search } = await import("../modules");
  const student = { role: "student" as const, programmeId: null, batchId: null, groupId: null };

  it("ignores very short queries and escapes wildcards", async () => {
    expect(await search("a", student)).toEqual([]);
    expect(await search("%%", student)).toEqual([]);
  });

  it("finds modules by code and name, case-insensitively", async () => {
    const hits = await search("client-server", student);
    expect(hits.some((h) => h.kind === "Module" && h.href.includes("5COSC022C"))).toBe(true);
  });

  it("hides notices aimed at another batch", async () => {
    const hits = await search("SDGP group registration", student);
    expect(hits.filter((h) => h.kind === "Notice")).toHaveLength(0);
  });
});
