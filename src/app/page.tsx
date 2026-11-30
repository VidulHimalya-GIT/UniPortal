import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PAGE } from "@/components/page-head";
import { SessionCard } from "@/components/session-card";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { planFor } from "@/lib/planner-data";
import { announcementsFor, calendarFor, cohortFor, quickLinksFor, timetableFor } from "@/lib/queries";
import { addDays, CAMPUS_TZ, campusNow, formatDate } from "@/lib/time";

export default function Dashboard() {
  return (
    <main className={PAGE}>
      <Suspense fallback={<p className="text-muted">Loading your day…</p>}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}

const KIND_LABEL: Record<string, string> = { deadline: "Deadline", exam: "Exams", holiday: "Holiday", term: "Term", event: "Event" };
const KIND_DOT: Record<string, string> = { deadline: "var(--accent)", exam: "var(--night)", holiday: "var(--line-strong)", term: "var(--line-strong)", event: "var(--line-strong)" };

/** Position in a staggered list, read by the motion CSS. */
const at = (i: number) => ({ "--i": i }) as CSSProperties;

function greeting(hhmm: string) {
  const h = Number(hhmm.slice(0, 2));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const tile = (d: Date) => ({
  day: d.toLocaleDateString("en-GB", { timeZone: CAMPUS_TZ, day: "numeric" }),
  month: d.toLocaleDateString("en-GB", { timeZone: CAMPUS_TZ, month: "short" }),
});

async function DashboardContent() {
  const user = await requireRole([...ROLES]);
  const cohort = await cohortFor(user);
  const now = campusNow();
  const [sessions, upcoming, notices, links, { plan }] = await Promise.all([
    timetableFor(cohort),
    calendarFor(cohort, now.isoDate, addDays(now.isoDate, 21)),
    announcementsFor({ role: user.role, ...cohort }, 8),
    quickLinksFor(user.role),
    planFor(user.id, cohort, now.isoDate, now.hhmm),
  ]);
  const nudges = [...plan.nudges.filter((n) => n.tone === "warn"), ...plan.nudges.filter((n) => n.tone !== "warn")].slice(0, 2);
  const today = sessions.filter((s) => s.day === now.day);
  const first = user.name?.split(" ")[0];

  return (
    <>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">
            {greeting(now.hhmm)}{first ? `, ${first}` : ""}
          </h1>
          <p className="mt-2 text-muted">Your classes, dates and notices for today.</p>
        </div>
        <div className="flex min-w-60 items-center justify-between gap-6 rounded-xl bg-night px-5 py-3.5 text-white shadow-[0_10px_24px_rgb(22_24_26/0.16)] sm:py-4">
          <p className="font-semibold">
            <span className="text-highlight">Today,</span> {formatDate(now.isoDate, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <p className="text-right text-sm text-night-ink">
            {!cohort.batchId ? "" : today.length === 0 ? "No classes" : `${today.length} ${today.length === 1 ? "class" : "classes"}`}
          </p>
        </div>
      </div>

      {nudges.length > 0 && (
        <section aria-labelledby="plan-strip-h" className="panel mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:px-5">
          <h2 id="plan-strip-h" className="flex shrink-0 items-center gap-2 text-sm font-bold">
            <Icon name="planner" className="size-4 text-accent" /> Your day
          </h2>
          <ul className="grid min-w-0 flex-1 gap-1.5 text-sm">
            {nudges.map((n, i) => (
              <li key={i} className={n.tone === "warn" ? "font-medium text-warn" : "text-ink-soft"}>
                {n.tone === "warn" && <span className="sr-only">Heads up: </span>}{n.text}
              </li>
            ))}
          </ul>
          <Link href="/planner" className="link shrink-0 text-sm">Open day planner</Link>
        </section>
      )}

      <div className="mt-6 grid gap-5 sm:mt-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
        <div className="grid content-start gap-5">
          <section aria-labelledby="today-h" className="panel p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="today-h" className="panel-title">Today&apos;s classes</h2>
              <Link href="/timetable" className="link text-sm">Full timetable</Link>
            </div>
            {!cohort.batchId ? (
              <p className="mt-4 rounded-lg border border-dashed border-line-strong p-4 text-sm text-muted">
                Your programme isn&apos;t linked to your account yet. <Link href="/timetable" className="link">Pick it on the timetable page</Link>.
              </p>
            ) : today.length === 0 ? (
              <p className="mt-4 rounded-lg bg-sunken p-4 text-sm text-muted">No classes today.</p>
            ) : (
              <ul className="stagger mt-3 divide-y divide-line">
                {today.map((s, i) => <li key={s.id} style={at(i)} className="py-3.5 last:pb-0"><SessionCard flat s={s} showGroup={!cohort.groupId} /></li>)}
              </ul>
            )}
          </section>

          <section aria-labelledby="upcoming-h" className="panel p-5 sm:p-6">
            <h2 id="upcoming-h" className="panel-title">Coming up</h2>
            <p className="mt-1 text-sm text-muted">The next three weeks</p>
            {upcoming.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Nothing scheduled.</p>
            ) : (
              <ul className="timeline mt-5 grid gap-5">
                {upcoming.map((e, i) => (
                  <li key={e.id} style={{ ...at(i), "--dot": KIND_DOT[e.kind] } as CSSProperties}>
                    <p className="text-xs font-bold tabular-nums text-accent">{e.startsOn < now.isoDate ? "Now" : formatDate(e.startsOn)}</p>
                    <p className="mt-0.5 font-semibold">{e.title}</p>
                    <p className="flex flex-wrap gap-x-3 text-sm text-muted">
                      <span>{KIND_LABEL[e.kind]}</span>
                      {e.moduleCode && <span>{e.moduleCode}</span>}
                      {e.endsOn && e.endsOn !== e.startsOn && <span>until {formatDate(e.endsOn)}</span>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="notices-h" className="panel self-start p-5 sm:p-6">
          <h2 id="notices-h" className="panel-title">Notices</h2>
          {notices.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No notices.</p>
          ) : (
            <ul className="stagger mt-4 divide-y divide-line">
              {notices.map((n, i) => {
                const d = tile(n.publishedAt);
                return (
                  <li key={n.id} style={at(i)} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-line bg-canvas" aria-hidden="true">
                      <span className="font-display text-xl font-bold leading-none">{d.day}</span>
                      <span className="mt-1 text-[0.6875rem] font-bold text-accent">{d.month}</span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold leading-snug">{n.title}</h3>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs font-semibold text-muted">
                        <span>{n.category === "sru" ? "SRU" : "Academic"}</span>
                        {n.pinned && <span className="rounded bg-warn-soft px-1.5 py-0.5 text-warn">Pinned</span>}
                        <span className="sr-only">Posted {d.day} {d.month}</span>
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{n.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
      {links.length > 0 && (
        <nav aria-label="Quick links" className="mt-5">
          <ul className="stagger grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
            {links.map((l, i) => (
              <li key={l.id} style={at(i)}>
                <a href={l.url} target="_blank" rel="noreferrer" className="group flex h-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 shadow-[var(--shadow-card)] hover:border-accent/40 hover:shadow-[var(--shadow-lift)]">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug group-hover:text-accent">{l.label}</span>
                    <span className="block truncate text-xs text-muted">{host(l.url)}</span>
                  </span>
                  <span className="sr-only">(opens in a new tab)</span>
                  <Icon name="external" className="size-4 shrink-0 text-line-strong transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent motion-reduce:transform-none" />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
