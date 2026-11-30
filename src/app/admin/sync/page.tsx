import { Suspense } from "react";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { DATASETS } from "@/db/schema";
import { requireRole, SYNC_ADMIN_ROLES } from "@/lib/authz";
import { DATASET_DEFS } from "@/sync/datasets";
import { addSource, runSourceNow, toggleSource, uploadTemplate } from "./actions";

export default function SyncAdminPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Google Sheets sync</h1>
      <p className="mt-1 text-sm text-muted">
        Sheets stay the source of truth during phase 1. Each run is logged below; rows with problems are skipped and listed so the sheet owner can fix them.
      </p>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <SyncAdmin />
      </Suspense>
    </main>
  );
}

const btn = "rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-on-accent hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2";
const input = "rounded-md border border-line-strong px-2 py-1.5 text-sm";

async function SyncAdmin() {
  const user = await requireRole(SYNC_ADMIN_ROLES);
  const [sources, runs] = await Promise.all([
    db.select().from(s.syncSources).orderBy(s.syncSources.dataset),
    db.select().from(s.syncRuns).orderBy(desc(s.syncRuns.startedAt)).limit(30),
  ]);
  const sourceName = new Map(sources.map((x) => [x.id, x.name]));
  const isSysAdmin = user.role === "system_admin";

  return (
    <>
      <section className="mt-8" aria-labelledby="sources-h">
        <h2 id="sources-h" className="text-lg font-semibold">Connected sheets</h2>
        {sources.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No sheets connected yet.</p>
        ) : (
          <table className="mt-3 w-full text-left text-sm">
            <thead className="border-b text-muted">
              <tr><th className="py-2">Name</th><th>Dataset</th><th>Tab / range</th><th>Owner</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {sources.map((src) => (
                <tr key={src.id} className="border-b">
                  <td className="py-2">
                    <a className="underline" href={`https://docs.google.com/spreadsheets/d/${src.spreadsheetId}`} target="_blank" rel="noreferrer">{src.name}</a>
                  </td>
                  <td>{DATASET_DEFS[src.dataset].label}</td>
                  <td>{src.range}</td>
                  <td>{src.ownerEmail ?? "—"}</td>
                  <td>{src.enabled ? "Scheduled" : "Paused"}</td>
                  <td className="flex gap-2 py-2">
                    <form action={runSourceNow}>
                      <input type="hidden" name="sourceId" value={src.id} />
                      <button className={btn}>Sync now</button>
                    </form>
                    {isSysAdmin && (
                      <form action={toggleSource}>
                        <input type="hidden" name="sourceId" value={src.id} />
                        <input type="hidden" name="enabled" value={String(!src.enabled)} />
                        <button className="text-sm underline">{src.enabled ? "Pause" : "Resume"}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {isSysAdmin && (
          <form action={addSource} className="mt-4 grid gap-2 rounded-lg border border-line p-4 sm:grid-cols-6">
            <h3 className="font-medium sm:col-span-6">Connect a sheet</h3>
            <label className="sr-only" htmlFor="src-name">Name</label>
            <input id="src-name" name="name" placeholder="e.g. CS Year 2 timetable" className={`${input} sm:col-span-2`} required />
            <label className="sr-only" htmlFor="src-dataset">Dataset</label>
            <select id="src-dataset" name="dataset" className={input} required>
              {DATASETS.map((d) => <option key={d} value={d}>{DATASET_DEFS[d].label}</option>)}
            </select>
            <label className="sr-only" htmlFor="src-sheet">Sheet link</label>
            <input id="src-sheet" name="sheet" placeholder="Google Sheet link" className={`${input} sm:col-span-3`} required />
            <label className="sr-only" htmlFor="src-range">Tab</label>
            <input id="src-range" name="range" placeholder="Tab name, e.g. Timetable" className={`${input} sm:col-span-2`} required />
            <label className="sr-only" htmlFor="src-owner">Owner email</label>
            <input id="src-owner" name="ownerEmail" type="email" placeholder="Sheet owner email" className={`${input} sm:col-span-2`} />
            <button className={`${btn} sm:col-span-2`}>Connect</button>
            <p className="text-xs text-muted sm:col-span-6">Share the sheet with the service account email as a Viewer first.</p>
          </form>
        )}
      </section>

      <section className="mt-10" aria-labelledby="upload-h">
        <h2 id="upload-h" className="text-lg font-semibold">Upload a spreadsheet</h2>
        <p className="mt-1 text-sm text-muted">
          CSV files only, exported from the agreed template. Rows are matched by their ID column, so uploading the same file again updates those rows
          instead of adding copies. <Link className="underline" href="#templates">See the columns for each dataset.</Link>
        </p>
        <form action={uploadTemplate} className="mt-3 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="up-dataset">Dataset to import</label>
          <select id="up-dataset" name="dataset" className={input} required>
            {DATASETS.map((d) => <option key={d} value={d}>{DATASET_DEFS[d].label}</option>)}
          </select>
          <label className="sr-only" htmlFor="up-file">CSV file</label>
          <input id="up-file" name="file" type="file" accept=".csv,text/csv" className="text-sm" required />
          <button className={btn}>Import</button>
        </form>
      </section>

      <section className="mt-10" aria-labelledby="runs-h">
        <h2 id="runs-h" className="text-lg font-semibold">Recent runs</h2>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="border-b text-muted">
            <tr><th className="py-2">Started</th><th>Source</th><th>Trigger</th><th>Result</th><th>New</th><th>Changed</th><th>Same</th><th>Skipped</th><th>Problems</th></tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id} className="border-b align-top">
                <td className="py-2 whitespace-nowrap">{r.startedAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo", dateStyle: "short", timeStyle: "short" })}</td>
                <td>{(r.sourceId && sourceName.get(r.sourceId)) ?? r.fileName ?? DATASET_DEFS[r.dataset].label}</td>
                <td>{r.trigger}</td>
                <td><StatusBadge status={r.status} /></td>
                <td>{r.inserted}</td><td>{r.updated}</td><td>{r.unchanged}</td><td>{r.skipped}</td>
                <td>
                  {r.issues.length > 0 ? (
                    <details>
                      <summary className="cursor-pointer">{r.issues.length} {r.issues.length === 1 ? "problem" : "problems"}</summary>
                      <ul className="mt-1 max-w-md list-disc pl-4 text-xs text-ink-soft">
                        {r.issues.slice(0, 20).map((i, n) => (
                          <li key={n}>{i.row ? `Row ${i.row}` : ""}{i.column ? `, ${i.column}` : ""}: {i.message}</li>
                        ))}
                      </ul>
                      <a className="text-xs underline" href={`/api/admin/sync/runs/${r.id}/issues`}>Download issues list (CSV)</a>
                    </details>
                  ) : "—"}
                  {r.missingFromSource.length > 0 && (
                    <p className="mt-1 text-xs text-warn">{r.missingFromSource.length} records are no longer in the sheet (kept, not deleted).</p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="templates" className="mt-10" aria-labelledby="tpl-h">
        <h2 id="tpl-h" className="text-lg font-semibold">Template columns</h2>
        <p className="mt-1 text-sm text-muted">Required columns are in bold. Every row needs a stable ID that never changes; row numbers are not used.</p>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm underline">Show the columns for all {DATASETS.length} datasets</summary>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {DATASETS.map((d) => (
            <div key={d} className="rounded-md border border-line p-3">
              <dt className="font-medium">{DATASET_DEFS[d].label}</dt>
              <dd className="mt-1 text-sm text-ink-soft">
                {Object.entries(DATASET_DEFS[d].columns).map(([k, c], i) => (
                  <span key={k}>{i > 0 && ", "}{c.required ? <strong>{k}</strong> : k}</span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        </details>
      </section>
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const style: Record<string, string> = {
    succeeded: "bg-success-soft text-success",
    partial: "bg-warn-soft text-warn",
    failed: "bg-danger-soft text-danger",
    running: "bg-sunken text-ink",
  };
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${style[status] ?? ""}`}>{status}</span>;
}
