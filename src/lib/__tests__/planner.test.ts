import { describe, expect, it } from "vitest";
import { buildDayPlan, type PlanSession } from "../planner";

const cls = (id: string, start: string, end: string, extra: Partial<PlanSession> = {}): PlanSession => ({
  id,
  startTime: `${start}:00`,
  endTime: `${end}:00`,
  moduleCode: id.toUpperCase(),
  moduleName: `Module ${id}`,
  room: `R${id}`,
  sessionType: "Lecture",
  status: "scheduled",
  ...extra,
});

describe("day planner", () => {
  it("finds a clash between two classes and marks both", () => {
    const plan = buildDayPlan({ date: "2026-12-01", sessions: [cls("a", "09:00", "11:00"), cls("b", "10:00", "12:00")] });
    expect(plan.clashes).toHaveLength(1);
    expect(plan.clashes[0]).toMatchObject({ start: "10:00", end: "11:00", involvesPersonal: false });
    expect(plan.blocks.filter((b) => b.clash).map((b) => b.ref)).toEqual(["a", "b"]);
    expect(plan.nudges[0]).toMatchObject({ tone: "warn" });
    expect(plan.nudges[0].text).toContain("batch rep");
  });

  it("flags your own plan clashing with a class, and ignores touching times", () => {
    const plan = buildDayPlan({
      date: "2026-12-01",
      sessions: [cls("a", "14:00", "16:00"), cls("b", "16:00", "17:00")],
      personal: [{ id: "p", title: "Cricket practice", startTime: "15:30", endTime: "17:30" }],
    });
    expect(plan.clashes).toHaveLength(2);
    expect(plan.clashes.every((c) => c.involvesPersonal)).toBe(true);
    expect(plan.nudges.find((n) => n.tone === "warn")!.text).toContain("Move your plan");
  });

  it("ignores cancelled classes for clashes and says the time is free", () => {
    const plan = buildDayPlan({ date: "2026-12-01", sessions: [cls("a", "09:00", "11:00", { status: "cancelled" }), cls("b", "10:00", "12:00")] });
    expect(plan.clashes).toEqual([]);
    expect(plan.nudges.some((n) => n.text.includes("cancelled"))).toBe(true);
  });

  it("puts study blocks for the nearest deadlines into free slots", () => {
    const plan = buildDayPlan({
      date: "2026-12-01",
      sessions: [cls("a", "08:00", "10:00"), cls("b", "13:00", "16:00")],
      deadlines: [
        { id: "later", title: "Essay", dueOn: "2026-12-10", moduleCode: "X1" },
        { id: "soon", title: "Notebook", dueOn: "2026-12-02", moduleCode: "X2" },
        { id: "past", title: "Old", dueOn: "2026-11-20", moduleCode: null },
      ],
    });
    const study = plan.blocks.filter((b) => b.kind === "study");
    expect(study[0]).toMatchObject({ ref: "soon", start: "10:00", end: "11:30", detail: "Due tomorrow" });
    expect(study[1]).toMatchObject({ ref: "later", start: "11:45" });
    expect(plan.dueSoon.map((d) => d.id)).toEqual(["soon", "later"]);
    expect(plan.nudges.some((n) => n.tone === "warn" && n.text.includes("Notebook is due tomorrow") && n.text.includes("10:00 AM"))).toBe(true);
    expect(plan.classMinutes).toBe(300);
  });

  it("only offers free time after now on today's plan, and says what's next", () => {
    const plan = buildDayPlan({ date: "2026-12-01", now: "12:10", sessions: [cls("a", "09:00", "10:00"), cls("b", "13:00", "14:00")] });
    const free = plan.blocks.filter((b) => b.kind === "free");
    expect(free[0].start).toBe("12:15");
    expect(plan.nudges.some((n) => n.tone === "good" && n.text.startsWith("Next up: B Lecture at 1:00 PM in Rb, in 50 min"))).toBe(true);
  });

  it("warns about back-to-back classes in different rooms", () => {
    const plan = buildDayPlan({ date: "2026-12-01", sessions: [cls("a", "09:00", "10:00"), cls("b", "10:00", "11:00")] });
    expect(plan.nudges.some((n) => n.text.startsWith("Back to back at 10:00 AM"))).toBe(true);
  });
});
