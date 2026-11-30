import { describe, expect, it } from "vitest";
import * as p from "../parse";

describe("cell parsers", () => {
  it("treats placeholders as empty", () => {
    for (const v of ["", "  ", "N/A", "-", "TBC", null, undefined]) expect(p.text(v)).toBeNull();
  });
  it("parses dates in the agreed formats", () => {
    expect(p.date("2026-12-08")).toBe("2026-12-08");
    expect(p.date("08/12/2026")).toBe("2026-12-08");
    expect(p.date("8.12.26")).toBe("2026-12-08");
    expect(p.date("8 Dec 2026")).toBe("2026-12-08");
    expect(p.date("8-Sept-2026")).toBe("2026-09-08");
    expect(() => p.date("31/02/2026")).toThrow(p.ParseError);
    expect(() => p.date("next week")).toThrow(p.ParseError);
  });
  it("parses times", () => {
    expect(p.time("8.30")).toBe("08:30");
    expect(p.time("08:30")).toBe("08:30");
    expect(p.time("1:30 PM")).toBe("13:30");
    expect(p.time("12:00am")).toBe("00:00");
    expect(p.time("1330")).toBe("13:30");
    expect(() => p.time("25:00")).toThrow(p.ParseError);
  });
  it("parses weekdays and enums", () => {
    expect(p.weekday("Monday")).toBe("mon");
    expect(p.weekday("THU")).toBe("thu");
    const status = p.oneOf({ scheduled: "scheduled", cancelled: "cancelled", "moved online": "online" }, "status");
    expect(status("Moved Online")).toBe("online");
    expect(() => status("maybe")).toThrow(/scheduled, cancelled, online/);
  });
  it("parses assessment weighting and checks the total", () => {
    expect(p.weighting("Coursework 50; Exam 50")).toEqual([
      { component: "Coursework", weight: 50 },
      { component: "Exam", weight: 50 },
    ]);
    expect(p.weighting("CW 60%, Exam: 40%")).toEqual([
      { component: "CW", weight: 60 },
      { component: "Exam", weight: 40 },
    ]);
    expect(() => p.weighting("CW 60, Exam 50")).toThrow(/110/);
  });
  it("normalises headers", () => {
    expect(p.headerKey(" Start Time ")).toBe("start_time");
    expect(p.headerKey("Module Code/ID")).toBe("module_code_id");
  });
});
