import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import type { Role } from "@/db/schema";
import { Icon } from "@/components/icons";
import { PAGE, PageHead } from "@/components/page-head";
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
    <main className={PAGE}>
      <PageHead title="Admin">The tools your role can use.</PageHead>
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
    <ul className="stagger mt-5 grid gap-4 sm:grid-cols-2">
      {tools.map((t) => (
        <li key={t.href}>
          <Link href={t.href} className="panel group flex h-full items-start gap-4 p-5 hover:border-accent/40 hover:shadow-[var(--shadow-lift)]">
            <span className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-bold group-hover:text-accent">{t.title}</h2>
              <p className="mt-1 text-sm text-muted">{t.body}</p>
            </span>
            <Icon name="chevron" className="mt-1.5 size-4 shrink-0 text-line-strong transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent motion-reduce:transform-none" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
