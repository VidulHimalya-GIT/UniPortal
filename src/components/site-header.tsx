import Link from "next/link";
import { auth, signOut } from "@/auth";
import { NavLinks } from "./nav-links";

const STAFF = ["system_admin", "admin_staff", "content_manager"];

export async function SiteHeader() {
  const session = await auth();
  if (!session?.user) return null;
  const role = session.user.role ?? "student";
  const links = [
    { href: "/", label: "Dashboard" },
    { href: "/timetable", label: "Timetable" },
    { href: "/modules", label: "Modules" },
    { href: "/search", label: "Search" },
    ...(STAFF.includes(role) ? [{ href: "/admin", label: "Admin" }] : []),
  ];
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="text-lg font-semibold">UniPortal</Link>
        <NavLinks links={links} />
        <form
          className="ml-auto"
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/signin" });
          }}
        >
          <span className="mr-3 hidden text-sm text-slate-500 sm:inline">{session.user.email}</span>
          <button className="text-sm text-slate-600 underline">Sign out</button>
        </form>
      </div>
    </header>
  );
}
