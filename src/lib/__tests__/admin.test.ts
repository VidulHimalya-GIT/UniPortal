import { describe, expect, it } from "vitest";

process.env.DATABASE_URL ??= "postgres://unused@localhost/unused";
const { changedFields, parseAuditFilter } = await import("@/lib/admin");

describe("parseAuditFilter", () => {
  it("keeps valid values and drops bad ones", () => {
    expect(parseAuditFilter({ table: "users", user: " nimal ", from: "2026-11-01", to: "nope", before: "42" })).toEqual({
      table: "users",
      user: "nimal",
      from: "2026-11-01",
      to: undefined,
      beforeId: 42,
    });
    expect(parseAuditFilter({ table: "audit_log; drop", before: "-1" })).toMatchObject({ table: undefined, beforeId: undefined });
  });
});

describe("changedFields", () => {
  it("lists changed fields and ignores timestamps", () => {
    expect(
      changedFields({ name: "A", role: "student", updated_at: "x" }, { name: "A", role: "lecturer", updated_at: "y" }),
    ).toEqual([{ field: "role", before: "student", after: "lecturer" }]);
  });
  it("treats an insert as every field added", () => {
    expect(changedFields(null, { id: "1", name: "B" }).map((d) => d.field)).toEqual(["id", "name"]);
  });
});
