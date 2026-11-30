import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { PAGE } from "@/components/page-head";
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
    <main className={PAGE}>
      <div className="max-w-5xl">
      <Link href="/modules" className="group inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
        <Icon name="arrowLeft" className="size-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none" />All modules
      </Link>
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
      <div className="page-head">
        <p className="flex gap-x-3 text-sm font-bold text-accent"><span>{m.code}</span>{m.type && <span>{m.type}</span>}</p>
        <h1 className="mt-1">{m.name}</h1>
      <dl className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-4">
        <div><dt className="text-xs text-muted">Credits</dt><dd className="font-medium">{m.credits ?? "—"}</dd></div>
        <div><dt className="text-xs text-muted">Runs</dt><dd className="font-medium">{m.length ?? "—"}</dd></div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted">Assessment</dt>
          <dd className="font-medium">{m.assessmentWeighting?.map((w) => `${w.component} ${w.weight}%`).join(", ") ?? "—"}</dd>
        </div>
      </dl>
      </div>

      {(m.deliveryPlanUrl || m.handbookUrl) && (
        <p className="mt-4 flex flex-wrap gap-3 text-sm">
          {m.deliveryPlanUrl && <a className="btn-quiet" href={m.deliveryPlanUrl} target="_blank" rel="noreferrer">Delivery plan <Icon name="external" className="size-4" /><span className="sr-only">(opens in a new tab)</span></a>}
          {m.handbookUrl && <a className="btn-quiet" href={m.handbookUrl} target="_blank" rel="noreferrer">Module handbook <Icon name="external" className="size-4" /><span className="sr-only">(opens in a new tab)</span></a>}
        </p>
      )}

      <div className="mt-5 grid gap-5 md:grid-cols-2">
      <section className="panel p-5" aria-labelledby="staff-h">
        <h2 id="staff-h" className="panel-title">Staff</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {leader && <li><strong>Module leader:</strong> {leader.name}, <a className="underline" href={`mailto:${leader.email}`}>{leader.email}</a></li>}
          {lecturers.filter((l) => l.id !== leader?.id).map((l) => (
            <li key={l.id}>{l.title ?? "Lecturer"}: {l.name}, <a className="underline" href={`mailto:${l.email}`}>{l.email}</a></li>
          ))}
          {!leader && lecturers.length === 0 && <li className="text-muted">No staff listed yet.</li>}
        </ul>
      </section>

      <section className="panel p-5" aria-labelledby="dates-h">
        <h2 id="dates-h" className="panel-title">Upcoming dates</h2>
        {dates.length === 0 ? <p className="mt-3 text-sm text-muted">None listed.</p> : (
          <ul className="mt-3 space-y-2 text-sm">
            {dates.map((d) => <li key={d.id} className="flex gap-x-3"><span className="w-24 shrink-0 font-bold text-accent">{formatDate(d.startsOn)}</span><span>{d.title}</span></li>)}
          </ul>
        )}
      </section>

      </div>

      <section className="panel mt-5 p-5" aria-labelledby="classes-h">
        <h2 id="classes-h" className="panel-title">Weekly classes</h2>
        {sessions.length === 0 ? <p className="mt-3 text-sm text-muted">No classes scheduled.</p> : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-labelledby="classes-h">
          <table className="data-table">
            <thead><tr><th>Day</th><th>Time</th><th>Group</th><th>Room</th><th>Type</th>{hasStatus && <th>Status</th>}</tr></thead>
            <tbody>
              {sessions.map((x) => (
                <tr key={x.id}>
                  <td>{DAY_LABEL[x.day]}</td>
                  <td className="tabular-nums">{formatTime(x.startTime)} to {formatTime(x.endTime)}</td>
                  <td>{x.batchName} {x.groupCode}</td>
                  <td>{x.room ?? "—"}</td>
                  <td>{x.sessionType ?? "—"}</td>
                  {hasStatus && <td>{x.status === "scheduled" ? "" : x.status}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>
    </article>
  );
}
