import { and, asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { buildDayPlan } from "./planner";
import { calendarFor, timetableFor, type Cohort } from "./queries";
import { addDays, WEEK, type DayKey } from "./time";

export function weekdayOf(isoDate: string): DayKey {
  // getUTCDay: 0 = Sunday
  return WEEK[(new Date(`${isoDate}T00:00:00Z`).getUTCDay() + 6) % 7];
}

export async function personalItemsFor(userId: string, date: string) {
  return db
    .select({ id: s.plannerItems.id, title: s.plannerItems.title, startTime: s.plannerItems.startTime, endTime: s.plannerItems.endTime })
    .from(s.plannerItems)
    .where(and(eq(s.plannerItems.userId, userId), eq(s.plannerItems.onDate, date)))
    .orderBy(asc(s.plannerItems.startTime));
}

/** Load everything the planner needs for one user, cohort and day. Needs a group, so classes for other groups don't show as clashes. */
export async function planFor(userId: string, cohort: Cohort, date: string, now?: string) {
  const day = weekdayOf(date);
  const [sessions, personal, calendar] = await Promise.all([
    cohort.groupId ? timetableFor(cohort) : Promise.resolve([]),
    personalItemsFor(userId, date),
    calendarFor(cohort, date, addDays(date, 14)),
  ]);
  const todays = sessions.filter((x) => x.day === day);
  const deadlines = calendar.filter((e) => e.kind === "deadline").map((e) => ({ id: e.id, title: e.title, dueOn: e.endsOn ?? e.startsOn, moduleCode: e.moduleCode }));
  const events = calendar.filter((e) => e.kind !== "deadline" && e.startsOn <= date && (e.endsOn ?? e.startsOn) >= date && e.kind !== "term");
  const plan = buildDayPlan({ date, sessions: todays, personal, deadlines, events, now });
  return { plan, personal, day };
}
