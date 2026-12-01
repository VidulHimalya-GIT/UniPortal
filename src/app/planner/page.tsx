import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { CohortFilter } from "@/components/cohort-filter";
import { Icon } from "@/components/icons";
import { PAGE, PageHead } from "@/components/page-head";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { cohortParams } from "@/lib/cohort-params";
import { clock, plannerDates, type Block, type Nudge } from "@/lib/planner";
import { planFor } from "@/lib/planner-data";
import { cohortFor, filterOptions } from "@/lib/queries";
import { campusNow, formatDate } from "@/lib/time";
import { deletePlannerItem } from "./actions";
import { AddPlannerItem } from "./add-item";

export const metadata: Metadata = { title: "Day planner" };

export default function PlannerPage(props: PageProps<"/planner">) {
  return (
    <main className={PAGE}>
      <PageHead title="Day planner">Your day built from your timetable, deadlines and free time, with a warning before anything clashes.</PageHead>
      <Suspense fallback={<p className="mt-6 text-muted">Planning your day…</p>}>
        <Planner searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

const TONE: Record<Nudge["tone"], string> = {
  warn: "bg-warn-soft text-warn",
  info: "bg-sunken text-ink-soft",
  good: "bg-accent-soft text-accent",
};
const TONE_LABEL: Record<Nudge["tone"], string> = { warn: "Heads up", info: "Note", good: "On track" };

/* Each block is a hairline row; its kind reads from a tinted label chip, never a side bar. */
const BLOCK: Record<Block["kind"], { label: string; chip: string }> = {
  class: { label: "Class", chip: "bg-accent-soft text-accent" },
  personal: { label: "Your plan", chip: "bg-sunken text-ink" },
  study: { label: "Study", chip: "bg-success-soft text-success" },
  free: { label: "Free", chip: "border border-dashed border-line-strong text-muted" },
};

const at = (i: number) => ({ "--i": i }) as CSSProperties;

async function Planner({ searchParams }: { searchParams: PageProps<"/planner">["searchParams"] }) {
  const sp = await searchParams;
  const user = await requireRole([...ROLES]);
  const cohort = await cohortFor(user, cohortParams(sp));
  const now = campusNow();
  const dates = plannerDates(now.isoDate);
  const date = typeof sp.date === "string" && dates.includes(sp.date) ? sp.date : now.isoDate;
  const isToday = date === now.isoDate;
  const [opts, { plan, personal }] = await Promise.all([filterOptions(cohort), planFor(user.id, cohort, date, isToday ? now.hhmm : undefined)]);

  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (cohort.programmeId) p.set("programme", cohort.programmeId);
    if (cohort.batchId) p.set("batch", cohort.batchId);
    if (cohort.groupId) p.set("group", cohort.groupId);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `?${p}`;
  };
  const tab = (active: boolean) => `inline-flex items-center pointer-coarse:min-h-11 rounded-lg px-3 py-1.5 text-sm font-medium ${active ? "bg-selected text-on-selected" : "bg-surface text-ink-soft border border-line-strong hover:border-accent hover:text-accent"}`;
  const hours = (m: number) => (m / 60).toFixed(m % 60 ? 1 : 0);

  return (
    <>
      <div className="panel mt-5 flex flex-wrap items-end justify-between gap-4 p-4">
        <CohortFilter
          programmes={opts.programmes.map((p) => ({ id: p.id, label: p.name }))}
          batches={opts.batches.map((b) => ({ id: b.id, label: b.name }))}
          groups={opts.groups.map((g) => ({ id: g.id, label: g.code }))}
          value={{ programme: cohort.programmeId, batch: cohort.batchId, group: cohort.groupId }}
        />
        <nav aria-label="Day" className="flex flex-wrap gap-2">
          {dates.map((d, i) => (
            <Link key={d} href={qs({ date: d })} className={tab(d === date)} aria-current={d === date ? "page" : undefined}>
              {i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatDate(d, { weekday: "short", day: "numeric" })}
            </Link>
          ))}
        </nav>
      </div>

      {!cohort.groupId && (
        <p className="mt-5 rounded-xl border border-dashed border-line-strong bg-surface p-4 text-sm text-muted">
          Pick your programme, year and group to add your classes. Your own plans and deadlines still show below.
        </p>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
        <section aria-labelledby="plan-h" className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="plan-h" className="panel-title">{isToday ? "Today" : formatDate(date, { weekday: "long" })}, {formatDate(date, { day: "numeric", month: "long" })}</h2>
            <p className="text-sm text-muted">
              {hours(plan.classMinutes)} h of classes · {hours(plan.freeMinutes)} h free{isToday ? " from now" : ""}
            </p>
          </div>
          {plan.blocks.length === 0 ? (
            <p className="mt-4 rounded-lg bg-sunken p-4 text-sm text-muted">Nothing planned{isToday ? " for the rest of today" : ""}.</p>
          ) : (
            <ol className="stagger mt-3 divide-y divide-line" aria-label="Your day, in time order">
              {plan.blocks.map((b, i) => (
                <li key={`${b.kind}-${b.ref ?? i}-${b.start}`} style={at(i)} className={`flex gap-4 py-3.5 ${b.clash ? "-mx-3 rounded-lg bg-warn-soft px-3" : ""}`}>
                  <p className={`w-20 shrink-0 text-xs font-bold tabular-nums ${b.kind === "free" ? "text-muted" : "text-accent"}`}>
                    {clock(b.start)}<br /><span className="font-medium text-muted">to {clock(b.end)}</span>
                  </p>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
                      <span className={`rounded px-1.5 py-0.5 ${BLOCK[b.kind].chip}`}>{BLOCK[b.kind].label}</span>
                      {b.clash && <span className="rounded border border-warn-line bg-surface px-1.5 py-0.5 text-warn">Clash</span>}
                      {b.cancelled && <span className="rounded bg-danger-soft px-1.5 py-0.5 text-danger">Cancelled</span>}
                    </p>
                    <h3 className={`mt-1 font-semibold leading-snug ${b.kind === "free" ? "text-ink-soft" : ""} ${b.cancelled ? "line-through decoration-danger/60" : ""}`}>{b.title}</h3>
                    {b.detail && <p className="mt-0.5 text-sm text-ink-soft">{b.detail}</p>}
                  </div>
                  {b.kind === "personal" && b.ref && (
                    <form action={deletePlannerItem}>
                      <input type="hidden" name="id" value={b.ref} />
                      <button className="grid size-8 place-items-center rounded-md text-muted hover:bg-sunken hover:text-danger pointer-coarse:size-11" aria-label={`Remove ${b.title}`}>
                        <Icon name="trash" className="size-4" />
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="grid content-start gap-5">
          <section aria-labelledby="nudges-h" className="panel p-5 sm:p-6">
            <h2 id="nudges-h" className="panel-title">Nudges</h2>
            {plan.nudges.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nothing to flag.</p>
            ) : (
              <ul className="stagger mt-2 divide-y divide-line">
                {plan.nudges.map((n, i) => (
                  <li key={i} style={at(i)} className="flex items-baseline gap-3 py-3 text-sm leading-relaxed text-ink-soft">
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${TONE[n.tone]}`}>{TONE_LABEL[n.tone]}<span className="sr-only">:</span></span>
                    <span>{n.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="due-h" className="panel p-5 sm:p-6">
            <h2 id="due-h" className="panel-title">Due in the next two weeks</h2>
            {plan.dueSoon.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No deadlines.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {plan.dueSoon.map((d) => (
                  <li key={d.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0"><span className="font-semibold">{d.title}</span>{d.moduleCode && <span className="ml-2 text-xs text-muted">{d.moduleCode}</span>}</span>
                    <span className={`shrink-0 text-xs font-bold tabular-nums ${d.daysLeft <= 2 ? "text-warn" : "text-muted"}`}>{d.daysLeft === 0 ? "Today" : d.daysLeft === 1 ? "Tomorrow" : `${d.daysLeft} days`}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="add-h" className="panel p-5 sm:p-6">
            <h2 id="add-h" className="panel-title">Add your own plan</h2>
            <div className="mt-3"><AddPlannerItem key={date} date={date} /></div>
            {personal.length > 0 && <p className="mt-3 text-xs text-muted">{personal.length} of your own {personal.length === 1 ? "plan" : "plans"} on this day.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
