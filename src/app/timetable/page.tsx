import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { CohortFilter } from "@/components/cohort-filter";
import { SessionCard } from "@/components/session-card";
import { requireRole } from "@/lib/authz";
import { cohortParams } from "@/lib/cohort-params";
import { cohortFor, filterOptions, timetableFor, type Session } from "@/lib/queries";
import { campusNow, DAY_LABEL, WEEK, type DayKey } from "@/lib/time";
import { ROLES } from "@/db/schema";

export const metadata: Metadata = { title: "Timetable" };

export default function TimetablePage(props: PageProps<"/timetable">) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Timetable</h1>
      <Suspense fallback={<p className="mt-6 text-slate-400">Loading timetable…</p>}>
        <Timetable searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Timetable({ searchParams }: { searchParams: PageProps<"/timetable">["searchParams"] }) {
  const sp = await searchParams;
  const user = await requireRole([...ROLES]);
  const cohort = await cohortFor(user, cohortParams(sp));
  const [opts, sessions] = await Promise.all([filterOptions(cohort), timetableFor(cohort)]);
  const now = campusNow();
  const view = sp.view === "day" ? "day" : "week";
  const day = (typeof sp.day === "string" && (WEEK as string[]).includes(sp.day) ? sp.day : now.day) as DayKey;
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (cohort.programmeId) p.set("programme", cohort.programmeId);
    if (cohort.batchId) p.set("batch", cohort.batchId);
    if (cohort.groupId) p.set("group", cohort.groupId);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `?${p}`;
  };
  const byDay = new Map<DayKey, Session[]>();
  for (const s of sessions) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  const days = WEEK.filter((d) => ["mon", "tue", "wed", "thu", "fri"].includes(d) || byDay.has(d));
  const showGroup = !cohort.groupId;
  const tab = (active: boolean) => `rounded-md px-3 py-1.5 text-sm ${active ? "bg-slate-900 text-white" : "bg-white text-slate-700 border border-slate-300"}`;

  return (
    <>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <CohortFilter
          programmes={opts.programmes.map((p) => ({ id: p.id, label: p.name }))}
          batches={opts.batches.map((b) => ({ id: b.id, label: b.name }))}
          groups={opts.groups.map((g) => ({ id: g.id, label: g.code }))}
          value={{ programme: cohort.programmeId, batch: cohort.batchId, group: cohort.groupId }}
        />
        <div className="flex gap-2" role="group" aria-label="View">
          <Link className={tab(view === "day")} href={qs({ view: "day", day })} aria-current={view === "day" ? "page" : undefined}>Day</Link>
          <Link className={tab(view === "week")} href={qs({ view: "week" })} aria-current={view === "week" ? "page" : undefined}>Week</Link>
        </div>
      </div>

      {!cohort.batchId ? (
        <p className="mt-8 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-slate-600">Choose your programme and year to see the timetable.</p>
      ) : sessions.length === 0 ? (
        <p className="mt-8 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-slate-600">No sessions are scheduled for this group yet.</p>
      ) : view === "day" ? (
        <section className="mt-6" aria-labelledby="day-h">
          <nav aria-label="Days" className="flex flex-wrap gap-2">
            {days.map((d) => (
              <Link key={d} href={qs({ view: "day", day: d })} className={tab(d === day)} aria-current={d === day ? "page" : undefined}>
                {DAY_LABEL[d].slice(0, 3)}{d === now.day ? " (today)" : ""}
              </Link>
            ))}
          </nav>
          <h2 id="day-h" className="mt-4 text-lg font-semibold">{DAY_LABEL[day]}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(byDay.get(day) ?? []).map((s) => <SessionCard key={s.id} s={s} showGroup={showGroup} />)}
            {!byDay.get(day) && <p className="text-slate-600">No classes.</p>}
          </div>
        </section>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-5">
          {days.map((d) => (
            <section key={d} aria-labelledby={`h-${d}`} className={d === now.day ? "rounded-lg bg-amber-50 p-2 ring-1 ring-amber-200" : "p-2"}>
              <h2 id={`h-${d}`} className="text-sm font-semibold text-slate-700">
                {DAY_LABEL[d]} {d === now.day && <span className="font-normal text-amber-800">· today</span>}
              </h2>
              <div className="mt-2 space-y-2">
                {(byDay.get(d) ?? []).map((s) => <SessionCard key={s.id} s={s} showGroup={showGroup} />)}
                {!byDay.get(d) && <p className="text-sm text-slate-500">No classes</p>}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
