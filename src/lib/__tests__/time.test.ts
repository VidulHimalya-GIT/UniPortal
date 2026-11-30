import { describe, expect, it } from "vitest";
import { addDays, campusNow, formatTime } from "../time";

describe("campus time", () => {
  it("uses Sri Lanka time for today", () => {
    // 20:00 UTC Monday is 01:30 Tuesday in Colombo.
    const n = campusNow(new Date("2026-11-30T20:00:00Z"));
    expect(n).toEqual({ isoDate: "2026-12-01", day: "tue", hhmm: "01:30" });
  });
  it("formats and adds", () => {
    expect(formatTime("13:30:00")).toBe("1:30 PM");
    expect(formatTime("00:05:00")).toBe("12:05 AM");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
