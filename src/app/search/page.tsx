import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { search } from "@/lib/modules";
import { cohortFor } from "@/lib/queries";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Search</h1>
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
      <form role="search" action="/search" className="mt-4 flex gap-2">
        <label htmlFor="q" className="sr-only">Search modules, documents, rooms, notices, dates and staff</label>
        <input id="q" name="q" defaultValue={q} autoFocus placeholder="Module code, policy, room, lecturer…" className="flex-1 rounded-md border border-line-strong px-3 py-2" />
        <button className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent">Search</button>
      </form>
      {q && (
        <section aria-live="polite" className="mt-6">
          <p className="text-sm text-muted">{hits.length === 0 ? `No results for "${q}".` : `${hits.length} results for "${q}".`}</p>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-surface">
            {hits.map((h, i) => {
              const external = /^(https?:|mailto:)/.test(h.href);
              return (
                <li key={i} className="p-3">
                  <span className="mr-2 rounded bg-sunken px-1.5 py-0.5 text-xs font-medium text-ink-soft">{h.kind}</span>
                  {external ? (
                    <a href={h.href} className="font-medium hover:underline" target={h.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{h.title}</a>
                  ) : (
                    <Link href={h.href} className="font-medium hover:underline">{h.title}</Link>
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
