import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { AUDITED_TABLES } from "@/db/schema";
import { changedFields, formatCampusTime, listAudit, parseAuditFilter, type AuditFilter } from "@/lib/admin";
import { requireRole } from "@/lib/authz";
import { AdminNav } from "../admin-nav";

export const metadata: Metadata = { title: "Audit log" };

export default function AuditPage(props: PageProps<"/admin/audit">) {
  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <AdminNav current="/admin/audit" />
      <p className="mt-3 text-sm text-slate-600">
        Every insert, update and delete on tracked tables, from the app, the Sheets sync or direct SQL. Dates are in campus time. The log can&apos;t be edited.
      </p>
      <Suspense fallback={<p className="mt-6 text-slate-400">Loading audit log…</p>}>
        <Audit searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

const input = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const ACTION_STYLE = { insert: "bg-green-100 text-green-900", update: "bg-sky-100 text-sky-900", delete: "bg-red-100 text-red-900" };

function qs(f: AuditFilter) {
  const p = new URLSearchParams();
  if (f.table) p.set("table", f.table);
  if (f.user) p.set("user", f.user);
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  if (f.beforeId) p.set("before", String(f.beforeId));
  return `?${p}`;
}

const show = (v: unknown) => (v === undefined || v === null ? "∅" : typeof v === "string" ? v : JSON.stringify(v));

async function Audit({ searchParams }: { searchParams: PageProps<"/admin/audit">["searchParams"] }) {
  const sp = await searchParams;
  await requireRole(["system_admin"]);
  const filter = parseAuditFilter(sp);
  const { rows, nextBeforeId } = await listAudit(filter);

  return (
    <>
      <form className="mt-4 flex flex-wrap items-end gap-2" role="search">
        <div>
          <label htmlFor="table" className="block text-xs text-slate-600">Table</label>
          <select id="table" name="table" defaultValue={filter.table ?? ""} className={input}>
            <option value="">All tables</option>
            {AUDITED_TABLES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="user" className="block text-xs text-slate-600">Changed by (email, name or process)</label>
          <input id="user" name="user" defaultValue={filter.user ?? ""} placeholder="e.g. nimal or sync:" className={input} />
        </div>
        <div>
          <label htmlFor="from" className="block text-xs text-slate-600">From</label>
          <input id="from" name="from" type="date" defaultValue={filter.from ?? ""} className={input} />
        </div>
        <div>
          <label htmlFor="to" className="block text-xs text-slate-600">To</label>
          <input id="to" name="to" type="date" defaultValue={filter.to ?? ""} className={input} />
        </div>
        <button className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white">Filter</button>
        <Link href="/admin/audit" className="px-2 py-1.5 text-sm underline">Clear</Link>
      </form>

      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-slate-600">No changes match those filters.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-slate-500">
              <tr><th className="py-2">When</th><th>Table</th><th>Action</th><th>By</th><th>Record</th><th>Changes</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const diff = changedFields(r.before, r.after);
                return (
                  <tr key={r.id} className="border-b align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">{formatCampusTime(r.at)}</td>
                    <td className="pr-3">{r.tableName}</td>
                    <td className="pr-3"><span className={`rounded px-2 py-0.5 text-xs font-medium ${ACTION_STYLE[r.action]}`}>{r.action}</span></td>
                    <td className="pr-3">
                      {r.actorEmail ?? (r.actorLabel ? <span className="text-slate-600">{r.actorLabel}</span> : <span className="text-slate-600">Unknown</span>)}
                      {r.actorEmail && r.actorLabel && <div className="text-xs text-slate-500">{r.actorLabel}</div>}
                    </td>
                    <td className="pr-3 font-mono text-xs">{r.recordId.slice(0, 8)}</td>
                    <td>
                      {diff.length === 0 ? "—" : (
                        <details>
                          <summary className="cursor-pointer">{diff.length === 1 ? diff[0].field : `${diff.length} fields`}</summary>
                          <dl className="mt-1 max-w-xl text-xs">
                            {diff.map((d) => (
                              <div key={d.field} className="py-0.5">
                                <dt className="inline font-medium">{d.field}: </dt>
                                <dd className="inline break-all">
                                  {r.action !== "insert" && <><span className="text-red-800 line-through">{show(d.before)}</span>{" → "}</>}
                                  <span className="text-green-800">{show(d.after)}</span>
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </details>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex gap-4 text-sm">
        {filter.beforeId && <Link className="underline" href={qs({ ...filter, beforeId: undefined })}>Newest</Link>}
        {nextBeforeId && <Link className="underline" href={qs({ ...filter, beforeId: nextBeforeId })}>Older entries</Link>}
      </div>
    </>
  );
}
