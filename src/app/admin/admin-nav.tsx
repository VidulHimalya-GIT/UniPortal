import Link from "next/link";

const LINKS = [
  { href: "/admin/users", label: "Users and roles" },
  { href: "/admin/roles", label: "Role history" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/sync", label: "Sheets sync" },
];

/** Sub-navigation for the system admin pages. */
export function AdminNav({ current }: { current: string }) {
  return (
    <nav aria-label="Admin" className="mt-2 text-sm">
      <Link href="/admin" className="text-slate-600 underline">Admin</Link>
      {LINKS.map((l) => (
        <span key={l.href}>
          <span className="mx-2 text-slate-400">·</span>
          {l.href === current ? (
            <span aria-current="page" className="font-semibold">{l.label}</span>
          ) : (
            <Link href={l.href} className="text-slate-600 underline">{l.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}
