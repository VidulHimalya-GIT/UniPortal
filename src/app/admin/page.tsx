import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import type { Role } from "@/db/schema";
import { requireRole, SYNC_ADMIN_ROLES } from "@/lib/authz";

export const metadata: Metadata = { title: "Admin" };

/** Everyone the header shows the Admin link to. */
const STAFF_ROLES: Role[] = ["system_admin", "admin_staff", "content_manager"];

const TOOLS: { href: string; title: string; body: string; roles: Role[] }[] = [
  { href: "/admin/users", title: "Users and roles", body: "Change a person's role or department. Every change is logged with a reason.", roles: ["system_admin"] },
  { href: "/admin/roles", title: "Role history", body: "Who changed whose role, when, and why.", roles: ["system_admin"] },
  { href: "/admin/audit", title: "Audit log", body: "Every insert, update and delete, filtered by table, person and date.", roles: ["system_admin"] },
  { href: "/admin/sync", title: "Google Sheets sync", body: "Connected sheets, CSV uploads and the log of import runs.", roles: SYNC_ADMIN_ROLES },
];

export default function AdminHome() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Tools />
      </Suspense>
    </main>
  );
}

async function Tools() {
  const user = await requireRole(STAFF_ROLES);
  const tools = TOOLS.filter((t) => t.roles.includes(user.role));
  if (tools.length === 0) {
    return <p className="mt-4 text-muted">There are no admin tools for your role yet. Ask a system admin if you need access.</p>;
  }
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2">
      {tools.map((t) => (
        <li key={t.href}>
          <Link href={t.href} className="block h-full rounded-lg border border-line bg-surface p-4 hover:border-line-strong focus-visible:outline-2">
            <h2 className="font-semibold">{t.title}</h2>
            <p className="mt-1 text-sm text-muted">{t.body}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
