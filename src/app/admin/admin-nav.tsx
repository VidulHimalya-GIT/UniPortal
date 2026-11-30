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
    <nav aria-label="Admin" className="mt-4 flex flex-wrap gap-1.5 text-sm">
      <Link href="/admin" className="inline-flex items-center pointer-coarse:min-h-11 rounded-lg px-3 py-1.5 font-medium text-muted hover:bg-sunken hover:text-ink">Admin</Link>
      {LINKS.map((l) =>
        l.href === current ? (
          <span key={l.href} aria-current="page" className="inline-flex items-center pointer-coarse:min-h-11 rounded-lg bg-selected px-3 py-1.5 font-semibold text-on-selected">{l.label}</span>
        ) : (
          <Link key={l.href} href={l.href} className="inline-flex items-center pointer-coarse:min-h-11 rounded-lg px-3 py-1.5 font-medium text-muted hover:bg-sunken hover:text-ink">{l.label}</Link>
        ),
      )}
    </nav>
  );
}
