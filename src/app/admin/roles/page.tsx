import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { formatCampusTime, listRoleChanges, PAGE_SIZE, ROLE_LABEL } from "@/lib/admin";
import { requireRole } from "@/lib/authz";
import { PAGE } from "@/components/page-head";
import { AdminNav } from "../admin-nav";

export const metadata: Metadata = { title: "Role history" };

export default function RolesPage(props: PageProps<"/admin/roles">) {
  return (
    <main className={PAGE}>
      <div className="page-head">
      <h1>Role history</h1>
      <AdminNav current="/admin/roles" />
      </div>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <History searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function History({ searchParams }: { searchParams: PageProps<"/admin/roles">["searchParams"] }) {
  const sp = await searchParams;
  await requireRole(["system_admin"]);
  const userId = typeof sp.user === "string" ? sp.user : undefined;
  const before = typeof sp.before === "string" ? sp.before : undefined;
  const rows = await listRoleChanges({ userId, before });
  const older = rows.length === PAGE_SIZE ? rows[rows.length - 1].changedAt.toISOString() : undefined;

  return (
    <>
      {userId && rows[0] && (
        <p className="mt-4 text-sm">
          Showing changes for <strong>{rows[0].userName ?? rows[0].userEmail}</strong>. <Link className="link" href="/admin/roles">Show everyone</Link>
        </p>
      )}
      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No role changes yet.</p>
      ) : (
        <div className="panel mt-5 overflow-x-auto" tabIndex={0} role="region" aria-label="Role changes">
        <table className="data-table">
          <thead>
            <tr><th>When</th><th>Person</th><th>Change</th><th>By</th><th>Reason</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap">{formatCampusTime(r.changedAt)}</td>
                <td className="pr-3"><Link className="underline" href={`/admin/roles?user=${r.userId}`}>{r.userName ?? r.userEmail}</Link></td>
                <td className="pr-3">{ROLE_LABEL[r.fromRole]} → {ROLE_LABEL[r.toRole]}</td>
                <td className="pr-3">{r.changedByEmail ?? "System"}</td>
                <td>{r.reason ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      {older && (
        <Link className="btn-quiet mt-4" href={`/admin/roles?${new URLSearchParams({ ...(userId ? { user: userId } : {}), before: older })}`}>
          Older changes
        </Link>
      )}
    </>
  );
}
