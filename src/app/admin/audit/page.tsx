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
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <AdminNav current="/admin/audit" />
      <p className="mt-3 text-sm text-muted">
        Every insert, update and delete on tracked tables, from the app, the Sheets sync or direct SQL. Dates are in campus time. The log can&apos;t be edited.
      </p>
      <Suspense fallback={<p className="mt-6 text-muted">Loading audit log…</p>}>
        <Audit searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

const input = "rounded-md border border-line-strong bg-surface px-2 py-1.5 text-sm";
const ACTION_STYLE = { insert: "bg-success-soft text-success", update: "bg-info-soft text-info", delete: "bg-danger-soft text-danger" };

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
          <label htmlFor="table" className="block text-xs text-muted">Table</label>
          <select id="table" name="table" defaultValue={filter.table ?? ""} className={input}>
            <option value="">All tables</option>
            {AUDITED_TABLES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="user" className="block text-xs text-muted">Changed by (email, name or process)</label>
          <input id="user" name="user" aria-describedby="user-help" defaultValue={filter.user ?? ""} placeholder="e.g. nimal or sync:" className={input} />
        </div>
        <div>
          <label htmlFor="from" className="block text-xs text-muted">From (campus time)</label>
          <input id="from" name="from" type="date" defaultValue={filter.from ?? ""} className={input} />
        </div>
        <div>
          <label htmlFor="to" className="block text-xs text-muted">To (campus time)</label>
          <input id="to" name="to" type="date" defaultValue={filter.to ?? ""} className={input} />
        </div>
        <button className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-on-accent">Filter</button>
        <Link href="/admin/audit" className="px-2 py-1.5 text-sm underline">Clear</Link>
      </form>
      <p id="user-help" className="mt-2 text-xs text-muted">&ldquo;Changed by&rdquo; also matches processes, such as sync: for Sheets imports or seed for demo data.</p>

      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No changes match those filters.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-muted">
              <tr><th className="py-2">When</th><th className="hidden md:table-cell">Table</th><th>Action</th><th>By</th><th className="hidden md:table-cell">Record</th><th>Changes</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const diff = changedFields(r.before, r.after);
                return (
                  <tr key={r.id} className="border-b align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">{formatCampusTime(r.at)}</td>
                    <td className="hidden pr-3 md:table-cell">{r.tableName}</td>
                    <td className="pr-3"><span className={`rounded px-2 py-0.5 text-xs font-medium ${ACTION_STYLE[r.action]}`}>{r.action}</span></td>
                    <td className="pr-3 [overflow-wrap:anywhere]">
                      {r.actorEmail ?? (r.actorLabel ? <span className="text-muted">{r.actorLabel}</span> : <span className="text-muted">No actor recorded</span>)}
                      {r.actorEmail && r.actorLabel && <div className="text-xs text-muted">{r.actorLabel}</div>}
                    </td>
                    <td className="hidden pr-3 font-mono text-xs md:table-cell">{r.recordId.slice(0, 8)}</td>
                    <td>
                      {diff.length === 0 ? "—" : (
                        <details>
                          <summary className="cursor-pointer">{diff.length === 1 ? diff[0].field : `${diff.length} fields`}</summary>
                          <dl className="mt-1 max-w-xl text-xs">
                            {diff.map((d) => (
                              <div key={d.field} className="py-0.5">
                                <dt className="inline font-medium">{d.field}: </dt>
                                <dd className="inline break-all">
                                  {r.action !== "insert" && <><span className="text-danger line-through">{show(d.before)}</span>{" → "}</>}
                                  <span className="text-success">{show(d.after)}</span>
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
