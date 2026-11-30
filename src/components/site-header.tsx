import { connection } from "next/server";
import { auth } from "@/auth";
import { ROLE_LABEL } from "@/lib/admin";
import type { Role } from "@/db/schema";
import type { IconName } from "./icons";
import { Assistant } from "./assistant";
import { AppShell } from "./nav-links";

const STAFF = ["system_admin", "admin_staff", "content_manager"];

export async function SiteHeader() {
  // Auth.js uses crypto before it reads cookies; mark this as request-time first.
  await connection();
  const session = await auth();
  if (!session?.user) return null;
  const role = (session.user.role ?? "student") as Role;
  const links: { href: string; label: string; icon: IconName }[] = [
    { href: "/", label: "Dashboard", icon: "home" },
    { href: "/timetable", label: "Timetable", icon: "calendar" },
    { href: "/planner", label: "Day planner", icon: "planner" },
    { href: "/modules", label: "Modules", icon: "book" },
    { href: "/digest", label: "Notice digest", icon: "mail" },
    { href: "/search", label: "Search", icon: "search" },
    ...(STAFF.includes(role) ? [{ href: "/admin", label: "Admin", icon: "shield" as const }] : []),
  ];
  return (
    <>
      <AppShell links={links} user={{ name: session.user.name ?? null, email: session.user.email ?? "", role: ROLE_LABEL[role] ?? role }} />
      <Assistant staff={STAFF.includes(role)} firstName={session.user.name?.split(" ")[0] ?? null} />
    </>
  );
}
