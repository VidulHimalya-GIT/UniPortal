import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { CohortFilter } from "@/components/cohort-filter";
import { PAGE, PageHead } from "@/components/page-head";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { cohortParams } from "@/lib/cohort-params";
import { modulesFor } from "@/lib/modules";
import { cohortFor, filterOptions } from "@/lib/queries";

export const metadata: Metadata = { title: "Modules" };

export default function ModulesPage(props: PageProps<"/modules">) {
  return (
    <main className={PAGE}>
      <PageHead title="Modules">Credits, leaders and assessment for every module in your year.</PageHead>
      <Suspense fallback={<p className="mt-6 text-muted">Loading modules…</p>}>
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
      <div className="panel mt-5 p-4">
        <CohortFilter
          programmes={opts.programmes.map((p) => ({ id: p.id, label: p.name }))}
          batches={opts.batches.map((b) => ({ id: b.id, label: b.name }))}
          groups={[]}
          value={{ programme: cohort.programmeId, batch: cohort.batchId }}
        />
        <p className="mt-2 text-sm text-muted">{cohort.batchId ? `${mods.length} modules for this year.` : `All ${mods.length} modules. Pick a programme and year to narrow the list.`}</p>
      </div>
      <ul className="stagger mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {mods.map((m) => (
          <li key={m.id} className="group panel relative flex flex-col p-5 hover:border-accent/40 hover:shadow-[var(--shadow-lift)]">
            <p className="flex gap-x-3 text-xs font-bold text-accent"><span>{m.code}</span>{m.type && <span>{m.type}</span>}</p>
            <h2 className="mt-1.5 font-display text-lg font-bold leading-snug">
              <Link href={`/modules/${encodeURIComponent(m.code)}`} className="hover:text-accent">{m.name}</Link>
            </h2>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm">
              <dt className="text-muted">Credits</dt><dd>{m.credits ?? "—"}</dd>
              <dt className="text-muted">Runs</dt><dd>{m.length ?? "—"}</dd>
              <dt className="text-muted">Leader</dt>
              <dd>{m.leaderName ? <a className="relative z-10 underline decoration-line-strong hover:text-accent" href={`mailto:${m.leaderEmail}`}>{m.leaderName}</a> : "—"}</dd>
              <dt className="text-muted">Assessment</dt>
              <dd>{m.assessmentWeighting?.map((w) => `${w.component} ${w.weight}%`).join(", ") ?? "—"}</dd>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
