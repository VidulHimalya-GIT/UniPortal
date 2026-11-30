import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { PAGE, PageHead } from "@/components/page-head";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { search } from "@/lib/modules";
import { cohortFor } from "@/lib/queries";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <main className={PAGE}>
      <div className="max-w-4xl">
      <PageHead title="Search">Modules, documents, rooms, notices, dates and staff.</PageHead>
      <Suspense fallback={<p className="mt-6 text-muted">Searching…</p>}>
        <Results searchParams={props.searchParams} />
      </Suspense>
      </div>
    </main>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const user = await requireRole([...ROLES]);
  const hits = q ? await search(q, { role: user.role, ...(await cohortFor(user)) }) : [];
  return (
    <>
      <form role="search" action="/search" className="mt-5 flex gap-2">
        <label htmlFor="q" className="sr-only">Search modules, documents, rooms, notices, dates and staff</label>
        <input id="q" name="q" defaultValue={q} autoFocus placeholder="Module code, policy, room, lecturer…" className="field h-12 flex-1 px-4 text-base shadow-[var(--shadow-card)]" />
        <button className="btn h-12 px-6">Search</button>
      </form>
      {q && (
        <section aria-live="polite" className="mt-6">
          <p className="text-sm text-muted">{hits.length === 0 ? `No results for "${q}".` : `${hits.length} ${hits.length === 1 ? "result" : "results"} for "${q}".`}</p>
          <ul className="panel stagger mt-3 divide-y divide-line">
            {hits.map((h, i) => {
              const external = /^(https?:|mailto:)/.test(h.href);
              return (
                <li key={i} className="p-4">
                  <span className="mr-2 rounded bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-accent">{h.kind}</span>
                  {external ? (
                    <a href={h.href} className="font-semibold hover:text-accent hover:underline" target={h.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{h.title}</a>
                  ) : (
                    <Link href={h.href} className="font-semibold hover:text-accent hover:underline">{h.title}</Link>
                  )}
                  <p className="mt-0.5 text-sm text-muted">{h.detail}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
