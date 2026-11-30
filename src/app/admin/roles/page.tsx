import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { formatCampusTime, listRoleChanges, PAGE_SIZE, ROLE_LABEL } from "@/lib/admin";
import { requireRole } from "@/lib/authz";
import { AdminNav } from "../admin-nav";

export const metadata: Metadata = { title: "Role history" };

export default function RolesPage(props: PageProps<"/admin/roles">) {
  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold">Role history</h1>
      <AdminNav current="/admin/roles" />
      <Suspense fallback={<p className="mt-6 text-slate-400">Loading…</p>}>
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
          Showing changes for <strong>{rows[0].userName ?? rows[0].userEmail}</strong>. <Link className="underline" href="/admin/roles">Show everyone</Link>
        </p>
      )}
      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-slate-600">No role changes yet.</p>
      ) : (
        <table className="mt-4 w-full text-left text-sm">
          <thead className="border-b text-slate-500">
            <tr><th className="py-2">When</th><th>Person</th><th>Change</th><th>By</th><th>Reason</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b align-top">
                <td className="py-2 pr-3 whitespace-nowrap">{formatCampusTime(r.changedAt)}</td>
                <td className="pr-3"><Link className="underline" href={`/admin/roles?user=${r.userId}`}>{r.userName ?? r.userEmail}</Link></td>
                <td className="pr-3">{ROLE_LABEL[r.fromRole]} → {ROLE_LABEL[r.toRole]}</td>
                <td className="pr-3">{r.changedByEmail ?? "System"}</td>
                <td>{r.reason ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {older && (
        <Link className="mt-4 inline-block text-sm underline" href={`/admin/roles?${new URLSearchParams({ ...(userId ? { user: userId } : {}), before: older })}`}>
          Older changes
        </Link>
      )}
    </>
  );
}
