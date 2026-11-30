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
    <nav aria-label="Admin" className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
      <Link href="/admin" className="text-muted underline">Admin</Link>
      {LINKS.map((l) =>
        l.href === current ? (
          <span key={l.href} aria-current="page" className="font-semibold">{l.label}</span>
        ) : (
          <Link key={l.href} href={l.href} className="text-muted underline">{l.label}</Link>
        ),
      )}
    </nav>
  );
}
