import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { moduleByCode } from "@/lib/modules";
import { DAY_LABEL, formatDate, formatTime } from "@/lib/time";

export async function generateMetadata(props: PageProps<"/modules/[code]">) {
  const { code } = await props.params;
  return { title: decodeURIComponent(code) };
}

export default function ModulePage(props: PageProps<"/modules/[code]">) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="max-w-4xl">
      <Link href="/modules" className="text-sm underline">← All modules</Link>
      <Suspense fallback={<p className="mt-6 text-muted">Loading module…</p>}>
        <ModuleDetail params={props.params} />
      </Suspense>
      </div>
    </main>
  );
}

async function ModuleDetail({ params }: { params: PageProps<"/modules/[code]">["params"] }) {
  await requireRole([...ROLES]);
  const { code } = await params;
  const data = await moduleByCode(decodeURIComponent(code));
  if (!data) notFound();
  const { module: m, leader, lecturers, sessions, dates } = data;
  const hasStatus = sessions.some((x) => x.status !== "scheduled");
  return (
    <article className="mt-4">
      <p className="flex gap-x-3 text-sm font-medium text-muted"><span>{m.code}</span>{m.type && <span>{m.type}</span>}</p>
      <h1 className="text-2xl font-semibold">{m.name}</h1>

      <dl className="mt-6 grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4">
        <div><dt className="text-xs text-muted">Credits</dt><dd className="font-medium">{m.credits ?? "—"}</dd></div>
        <div><dt className="text-xs text-muted">Runs</dt><dd className="font-medium">{m.length ?? "—"}</dd></div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted">Assessment</dt>
          <dd className="font-medium">{m.assessmentWeighting?.map((w) => `${w.component} ${w.weight}%`).join(", ") ?? "—"}</dd>
        </div>
      </dl>

      {(m.deliveryPlanUrl || m.handbookUrl) && (
        <p className="mt-4 flex flex-wrap gap-3 text-sm">
          {m.deliveryPlanUrl && <a className="rounded-md border border-line-strong bg-surface px-3 py-1.5" href={m.deliveryPlanUrl} target="_blank" rel="noreferrer">Delivery plan ↗</a>}
          {m.handbookUrl && <a className="rounded-md border border-line-strong bg-surface px-3 py-1.5" href={m.handbookUrl} target="_blank" rel="noreferrer">Module handbook ↗</a>}
        </p>
      )}

      <section className="mt-8" aria-labelledby="staff-h">
        <h2 id="staff-h" className="text-lg font-semibold">Staff</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {leader && <li><strong>Module leader:</strong> {leader.name}, <a className="underline" href={`mailto:${leader.email}`}>{leader.email}</a></li>}
          {lecturers.filter((l) => l.id !== leader?.id).map((l) => (
            <li key={l.id}>{l.title ?? "Lecturer"}: {l.name}, <a className="underline" href={`mailto:${l.email}`}>{l.email}</a></li>
          ))}
          {!leader && lecturers.length === 0 && <li className="text-muted">No staff listed yet.</li>}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="dates-h">
        <h2 id="dates-h" className="text-lg font-semibold">Upcoming dates</h2>
        {dates.length === 0 ? <p className="mt-2 text-sm text-muted">None listed.</p> : (
          <ul className="mt-2 space-y-1 text-sm">
            {dates.map((d) => <li key={d.id} className="flex gap-x-3"><span className="w-24 shrink-0 tabular-nums text-muted">{formatDate(d.startsOn)}</span><span>{d.title}</span></li>)}
          </ul>
        )}
      </section>

      <section className="mt-8" aria-labelledby="classes-h">
        <h2 id="classes-h" className="text-lg font-semibold">Weekly classes</h2>
        {sessions.length === 0 ? <p className="mt-2 text-sm text-muted">No classes scheduled.</p> : (
          <table className="mt-2 w-full text-left text-sm">
            <thead className="border-b text-muted"><tr><th className="py-1">Day</th><th>Time</th><th>Group</th><th>Room</th><th>Type</th>{hasStatus && <th>Status</th>}</tr></thead>
            <tbody>
              {sessions.map((x) => (
                <tr key={x.id} className="border-b">
                  <td className="py-1.5">{DAY_LABEL[x.day]}</td>
                  <td className="tabular-nums">{formatTime(x.startTime)} to {formatTime(x.endTime)}</td>
                  <td>{x.batchName} {x.groupCode}</td>
                  <td>{x.room ?? "—"}</td>
                  <td>{x.sessionType ?? "—"}</td>
                  {hasStatus && <td>{x.status === "scheduled" ? "" : x.status}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </article>
  );
}
