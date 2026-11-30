import { Suspense } from "react";
import Link from "next/link";
import { SessionCard } from "@/components/session-card";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { announcementsFor, calendarFor, cohortFor, quickLinksFor, timetableFor } from "@/lib/queries";
import { addDays, campusNow, formatDate } from "@/lib/time";

export default function Dashboard() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Suspense fallback={<p className="text-muted">Loading your day…</p>}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}

const KIND_LABEL: Record<string, string> = { deadline: "Deadline", exam: "Exams", holiday: "Holiday", term: "Term", event: "Event" };

async function DashboardContent() {
  const user = await requireRole([...ROLES]);
  const cohort = await cohortFor(user);
  const now = campusNow();
  const [sessions, upcoming, notices, links] = await Promise.all([
    timetableFor(cohort),
    calendarFor(cohort, now.isoDate, addDays(now.isoDate, 21)),
    announcementsFor({ role: user.role, ...cohort }, 8),
    quickLinksFor(user.role),
  ]);
  const today = sessions.filter((s) => s.day === now.day);
  const first = user.name?.split(" ")[0];

  return (
    <>
      <h1 className="text-2xl font-semibold">{first ? `Hello, ${first}` : "Your day"}</h1>
      <p className="text-sm text-muted">{formatDate(now.isoDate, { weekday: "long", day: "numeric", month: "long" })}</p>

      {links.length > 0 && (
        <nav aria-label="Quick links" className="mt-4 flex flex-wrap gap-2">
          {links.map((l) => (
            <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="rounded-md border border-line-strong bg-surface px-3 py-1 text-sm hover:bg-sunken">
              {l.label} <span aria-hidden>↗</span><span className="sr-only">(opens in a new tab)</span>
            </a>
          ))}
        </nav>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="today-h" className="lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 id="today-h" className="text-lg font-semibold">Today&apos;s classes</h2>
            <Link href="/timetable" className="text-sm underline">Full timetable</Link>
          </div>
          {!cohort.batchId ? (
            <p className="mt-3 rounded-lg border border-dashed border-line-strong bg-surface p-4 text-sm text-muted">
              Your programme isn&apos;t linked to your account yet. <Link href="/timetable" className="underline">Pick it on the timetable page</Link>.
            </p>
          ) : today.length === 0 ? (
            <p className="mt-3 rounded-lg bg-surface p-4 text-sm text-muted">No classes today.</p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {today.map((s) => <SessionCard key={s.id} s={s} showGroup={!cohort.groupId} />)}
            </div>
          )}

          <h2 className="mt-8 text-lg font-semibold">Coming up (next 3 weeks)</h2>
          {upcoming.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing scheduled.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-surface">
              {upcoming.map((e) => (
                <li key={e.id} className="flex items-start gap-3 p-3">
                  <span className="w-24 shrink-0 text-sm tabular-nums text-muted">{e.startsOn < now.isoDate ? "Now" : formatDate(e.startsOn)}</span>
                  <div>
                    <p className="font-medium">{e.title}</p>
                    <p className="flex flex-wrap gap-x-3 text-xs text-muted">
                      <span>{KIND_LABEL[e.kind]}</span>
                      {e.moduleCode && <span>{e.moduleCode}</span>}
                      {e.endsOn && e.endsOn !== e.startsOn && <span>until {formatDate(e.endsOn)}</span>}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="notices-h">
          <h2 id="notices-h" className="text-lg font-semibold">Notices</h2>
          {notices.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No notices.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {notices.map((n) => (
                <li key={n.id} className={`rounded-lg border bg-surface p-3 ${n.pinned ? "border-warn-line" : "border-line"}`}>
                  <p className="flex gap-x-3 text-xs text-muted">
                    <span>{n.category === "sru" ? "SRU" : "Academic"}</span>
                    {n.pinned && <span className="font-medium text-warn">Pinned</span>}
                  </p>
                  <h3 className="font-semibold">{n.title}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
