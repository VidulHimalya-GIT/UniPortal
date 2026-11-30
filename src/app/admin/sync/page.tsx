import { Suspense } from "react";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { DATASETS } from "@/db/schema";
import { requireRole, SYNC_ADMIN_ROLES } from "@/lib/authz";
import { PAGE, PageHead } from "@/components/page-head";
import { DATASET_DEFS } from "@/sync/datasets";
import { addSource, runSourceNow, toggleSource, uploadTemplate } from "./actions";

export default function SyncAdminPage() {
  return (
    <main className={PAGE}>
      <PageHead title="Google Sheets sync">
        Sheets stay the source of truth during phase 1. Each run is logged below; rows with problems are skipped and listed so the sheet owner can fix them.
      </PageHead>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <SyncAdmin />
      </Suspense>
    </main>
  );
}

const btn = "btn py-1.5";
const input = "field";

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
      <section className="panel mt-5 p-5" aria-labelledby="sources-h">
        <h2 id="sources-h" className="panel-title">Connected sheets</h2>
        {sources.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No sheets connected yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto border-y border-line" tabIndex={0} role="region" aria-labelledby="sources-h">
          <table className="data-table">
            <thead>
              <tr><th>Name</th><th>Dataset</th><th>Tab / range</th><th>Owner</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {sources.map((src) => (
                <tr key={src.id}>
                  <td>
                    <a className="link" href={`https://docs.google.com/spreadsheets/d/${src.spreadsheetId}`} target="_blank" rel="noreferrer">{src.name}</a>
                  </td>
                  <td>{DATASET_DEFS[src.dataset].label}</td>
                  <td>{src.range}</td>
                  <td>{src.ownerEmail ?? "—"}</td>
                  <td>{src.enabled ? "Scheduled" : "Paused"}</td>
                  <td className="flex items-center gap-3">
                    <form action={runSourceNow}>
                      <input type="hidden" name="sourceId" value={src.id} />
                      <button className={btn}>Sync now</button>
                    </form>
                    {isSysAdmin && (
                      <form action={toggleSource}>
                        <input type="hidden" name="sourceId" value={src.id} />
                        <input type="hidden" name="enabled" value={String(!src.enabled)} />
                        <button className="pointer-coarse:min-h-11 text-sm font-medium underline hover:text-accent">{src.enabled ? "Pause" : "Resume"}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}

        {isSysAdmin && (
          <form action={addSource} className="mt-5 grid gap-2 border-t border-line pt-5 sm:grid-cols-6">
            <h3 className="font-semibold sm:col-span-6">Connect a sheet</h3>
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

      <section className="panel mt-5 p-5" aria-labelledby="upload-h">
        <h2 id="upload-h" className="panel-title">Upload a spreadsheet</h2>
        <p className="mt-1 text-sm text-muted">
          CSV files only, exported from the agreed template. Rows are matched by their ID column, so uploading the same file again updates those rows
          instead of adding copies. <Link className="link" href="#templates">See the columns for each dataset.</Link>
        </p>
        <form action={uploadTemplate} className="mt-4 flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="up-dataset">Dataset to import</label>
          <select id="up-dataset" name="dataset" className={input} required>
            {DATASETS.map((d) => <option key={d} value={d}>{DATASET_DEFS[d].label}</option>)}
          </select>
          <label className="sr-only" htmlFor="up-file">CSV file</label>
          <input id="up-file" name="file" type="file" accept=".csv,text/csv" className="field min-w-0 flex-1 py-1.5 text-muted file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-sunken file:px-3 file:py-1 file:text-sm file:font-semibold file:text-ink hover:file:bg-accent-soft hover:file:text-accent sm:max-w-md" required />
          <button className={`${btn} self-stretch`}>Import</button>
        </form>
      </section>

      <section className="panel mt-5 p-5" aria-labelledby="runs-h">
        <h2 id="runs-h" className="panel-title">Recent runs</h2>
        <div className="mt-3 overflow-x-auto border-y border-line" tabIndex={0} role="region" aria-labelledby="runs-h">
        <table className="data-table">
          <thead>
            <tr><th>Started</th><th>Source</th><th>Trigger</th><th>Result</th><th>New</th><th>Changed</th><th>Same</th><th>Skipped</th><th>Problems</th></tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap">{r.startedAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo", dateStyle: "short", timeStyle: "short" })}</td>
                <td>{(r.sourceId && sourceName.get(r.sourceId)) ?? r.fileName ?? DATASET_DEFS[r.dataset].label}</td>
                <td>{r.trigger}</td>
                <td><StatusBadge status={r.status} /></td>
                <td>{r.inserted}</td><td>{r.updated}</td><td>{r.unchanged}</td><td>{r.skipped}</td>
                <td>
                  {r.issues.length > 0 ? (
                    <details>
                      <summary className="cursor-pointer font-medium hover:text-accent">{r.issues.length} {r.issues.length === 1 ? "problem" : "problems"}</summary>
                      <ul className="mt-1 max-w-md list-disc pl-4 text-xs text-ink-soft">
                        {r.issues.slice(0, 20).map((i, n) => (
                          <li key={n}>{i.row ? `Row ${i.row}` : ""}{i.column ? `, ${i.column}` : ""}: {i.message}</li>
                        ))}
                      </ul>
                      <a className="link text-xs" href={`/api/admin/sync/runs/${r.id}/issues`}>Download issues list (CSV)</a>
                    </details>
                  ) : "—"}
                  {r.missingFromSource.length > 0 && (
                    <p className="mt-1 text-xs text-warn">{r.missingFromSource.length} {r.missingFromSource.length === 1 ? "record is" : "records are"} no longer in the sheet (kept, not deleted).</p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>

      <section id="templates" className="panel mt-5 p-5" aria-labelledby="tpl-h">
        <h2 id="tpl-h" className="panel-title">Template columns</h2>
        <p className="mt-1 text-sm text-muted">Required columns are in bold. Every row needs a stable ID that never changes; row numbers are not used.</p>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium hover:text-accent">Show the columns for all {DATASETS.length} datasets</summary>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {DATASETS.map((d) => (
            <div key={d} className="rounded-lg border border-line bg-canvas p-3">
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
