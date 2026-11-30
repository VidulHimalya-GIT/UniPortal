import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { CohortFilter } from "@/components/cohort-filter";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { cohortParams } from "@/lib/cohort-params";
import { modulesFor } from "@/lib/modules";
import { cohortFor, filterOptions } from "@/lib/queries";

export const metadata: Metadata = { title: "Modules" };

export default function ModulesPage(props: PageProps<"/modules">) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Modules</h1>
      <Suspense fallback={<p className="mt-6 text-slate-400">Loading modules…</p>}>
        <Modules searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Modules({ searchParams }: { searchParams: PageProps<"/modules">["searchParams"] }) {
  const sp = await searchParams;
  const user = await requireRole([...ROLES]);
  const cohort = await cohortFor(user, cohortParams(sp));
  const [opts, mods] = await Promise.all([filterOptions(cohort), modulesFor(cohort)]);
  return (
    <>
      <div className="mt-4">
        <CohortFilter
          programmes={opts.programmes.map((p) => ({ id: p.id, label: p.name }))}
          batches={opts.batches.map((b) => ({ id: b.id, label: b.name }))}
          groups={[]}
          value={{ programme: cohort.programmeId, batch: cohort.batchId }}
        />
        <p className="mt-2 text-sm text-slate-600">{cohort.batchId ? `${mods.length} modules for this year.` : `All ${mods.length} modules. Pick a programme and year to narrow the list.`}</p>
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {mods.map((m) => (
          <li key={m.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{m.code}{m.type ? ` · ${m.type}` : ""}</p>
            <h2 className="mt-1 font-semibold">
              <Link href={`/modules/${encodeURIComponent(m.code)}`} className="hover:underline">{m.name}</Link>
            </h2>
            <dl className="mt-3 grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-slate-500">Credits</dt><dd>{m.credits ?? "—"}</dd>
              <dt className="text-slate-500">Runs</dt><dd>{m.length ?? "—"}</dd>
              <dt className="text-slate-500">Leader</dt>
              <dd>{m.leaderName ? <a className="underline" href={`mailto:${m.leaderEmail}`}>{m.leaderName}</a> : "—"}</dd>
              <dt className="text-slate-500">Assessment</dt>
              <dd>{m.assessmentWeighting?.map((w) => `${w.component} ${w.weight}%`).join(", ") ?? "—"}</dd>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
