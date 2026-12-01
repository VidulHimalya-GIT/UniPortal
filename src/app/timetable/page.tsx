import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { CohortFilter } from "@/components/cohort-filter";
import { PAGE, PageHead } from "@/components/page-head";
import { SessionCard } from "@/components/session-card";
import { requireRole } from "@/lib/authz";
import { cohortParams } from "@/lib/cohort-params";
import { cohortFor, filterOptions, timetableFor, type Session } from "@/lib/queries";
import { campusNow, DAY_LABEL, WEEK, type DayKey } from "@/lib/time";
import { ROLES } from "@/db/schema";

export const metadata: Metadata = { title: "Timetable" };

export default function TimetablePage(props: PageProps<"/timetable">) {
  return (
    <main className={PAGE}>
      <PageHead title="Timetable">Your week by programme, year and group. Pick a group to see only your classes.</PageHead>
      <Suspense fallback={<p className="mt-6 text-muted">Loading timetable…</p>}>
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
  const tab = (active: boolean) => `inline-flex items-center pointer-coarse:min-h-11 rounded-lg px-3.5 py-1.5 text-sm font-medium ${active ? "bg-selected text-on-selected" : "bg-surface text-ink-soft border border-line-strong hover:border-accent hover:text-accent"}`;

  return (
    <>
      <div className="panel mt-5 flex flex-wrap items-end justify-between gap-4 p-4">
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
        <p className="mt-6 rounded-xl border border-dashed border-line-strong bg-surface p-6 text-muted">Choose your programme and year to see the timetable.</p>
      ) : sessions.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-line-strong bg-surface p-6 text-muted">No sessions are scheduled for this group yet.</p>
      ) : view === "day" ? (
        <section className="mt-6" aria-labelledby="day-h">
          <nav aria-label="Days" className="flex flex-wrap gap-2">
            {days.map((d) => (
              <Link key={d} href={qs({ view: "day", day: d })} className={tab(d === day)} aria-current={d === day ? "page" : undefined}>
                {DAY_LABEL[d].slice(0, 3)}{d === now.day ? " (today)" : ""}
              </Link>
            ))}
          </nav>
          <h2 id="day-h" className="panel-title mt-5">{DAY_LABEL[day]}</h2>
          <div className="stagger mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {(byDay.get(day) ?? []).map((s) => <SessionCard key={s.id} s={s} showGroup={showGroup} />)}
            {!byDay.get(day) && <p className="text-muted">No classes.</p>}
          </div>
        </section>
      ) : (
        <div className="stagger mt-6 grid gap-3 md:grid-cols-5">
          {days.map((d) => (
            <section key={d} aria-labelledby={`h-${d}`} className="p-1">
              <h2 id={`h-${d}`} className={`flex items-center gap-2 border-b-2 px-1 pb-2 pt-1 text-sm font-semibold ${d === now.day ? "border-accent text-ink" : "border-line text-ink-soft"}`}>
                {DAY_LABEL[d]} {d === now.day && <span className="rounded bg-selected px-1.5 py-0.5 text-xs font-semibold text-on-selected">Today</span>}
              </h2>
              <div className="mt-2 space-y-2">
                {(byDay.get(d) ?? []).map((s) => <SessionCard key={s.id} s={s} showGroup={showGroup} />)}
                {!byDay.get(d) && <p className="text-sm text-muted">No classes</p>}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
