import { describe, expect, it } from "vitest";
import { canSee } from "../audience";

describe("canSee", () => {
  const student = { role: "student" as const, programmeId: "p1", batchId: "b1" };
  it("shows untargeted announcements to everyone", () => {
    expect(canSee({}, student)).toBe(true);
    expect(canSee(null, student)).toBe(true);
  });
  it("matches role, programme and batch together", () => {
    expect(canSee({ batchIds: ["b1"] }, student)).toBe(true);
    expect(canSee({ batchIds: ["b2"] }, student)).toBe(false);
    expect(canSee({ roles: ["lecturer"] }, student)).toBe(false);
    expect(canSee({ roles: ["student"], programmeIds: ["p2"] }, student)).toBe(false);
    expect(canSee({ batchIds: ["b1"] }, { role: "student" })).toBe(false);
  });
  it("lets content staff see everything", () => {
    expect(canSee({ batchIds: ["b9"] }, { role: "content_manager" })).toBe(true);
  });
});
