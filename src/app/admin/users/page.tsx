import { Suspense } from "react";
import type { Metadata } from "next";
import { ROLES, type Role } from "@/db/schema";
import { formatCampusTime, listDepartments, listUsers, ROLE_HELP, ROLE_LABEL } from "@/lib/admin";
import { requireRole } from "@/lib/authz";
import { AdminNav } from "../admin-nav";
import { UserRow } from "./user-row";

export const metadata: Metadata = { title: "Users and roles" };

export default function UsersPage(props: PageProps<"/admin/users">) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Users and roles</h1>
      <AdminNav current="/admin/users" />
      <p className="mt-3 text-sm text-muted">
        People appear here after they first sign in. Role changes need a reason and a confirmation, and are logged; at least one system admin must remain.
      </p>
      <Suspense fallback={<p className="mt-6 text-muted">Loading users…</p>}>
        <Users searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

const input = "rounded-md border border-line-strong bg-surface px-2 py-1.5 text-sm";

async function Users({ searchParams }: { searchParams: PageProps<"/admin/users">["searchParams"] }) {
  const sp = await searchParams;
  const me = await requireRole(["system_admin"]);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const role = typeof sp.role === "string" && (ROLES as readonly string[]).includes(sp.role) ? (sp.role as Role) : undefined;
  const [users, departments] = await Promise.all([listUsers({ q: q || undefined, role }), listDepartments()]);
  const roles = ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r], help: ROLE_HELP[r] }));

  return (
    <>
      <form className="mt-4 flex flex-wrap items-end gap-2" role="search">
        <div>
          <label htmlFor="q" className="block text-xs text-muted">Name or email</label>
          <input id="q" name="q" defaultValue={q} className={input} />
        </div>
        <div>
          <label htmlFor="role" className="block text-xs text-muted">Role</label>
          <select id="role" name="role" defaultValue={role ?? ""} className={input}>
            <option value="">Any role</option>
            {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <button className="rounded-md border border-line-strong bg-surface px-3 py-1.5 text-sm">Filter</button>
      </form>

      {users.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No one matches those filters.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-muted">
              <tr><th className="py-2">Person</th><th>Role</th><th>Department</th><th>Reason</th><th>Last sign-in</th><th><span className="sr-only">Save</span></th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <UserRow
                  key={`${u.id}-${u.role}-${u.departmentId}`}
                  user={{ ...u, lastSignIn: u.lastSignInAt ? formatCampusTime(u.lastSignInAt) : null }}
                  roles={roles}
                  departments={departments}
                  isSelf={u.id === me.id}
                />
              ))}
            </tbody>
          </table>
          {users.length === 200 && <p className="mt-2 text-xs text-muted">Showing the first 200. Search to narrow the list.</p>}
        </div>
      )}
    </>
  );
}
