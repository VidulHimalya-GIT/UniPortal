import { Suspense } from "react";
import type { Metadata } from "next";
import { ROLES, type Role } from "@/db/schema";
import { formatCampusTime, listDepartments, listUsers, ROLE_HELP, ROLE_LABEL } from "@/lib/admin";
import { requireRole } from "@/lib/authz";
import { PAGE } from "@/components/page-head";
import { AdminNav } from "../admin-nav";
import { UserRow } from "./user-row";

export const metadata: Metadata = { title: "Users and roles" };

export default function UsersPage(props: PageProps<"/admin/users">) {
  return (
    <main className={PAGE}>
      <div className="page-head">
      <h1>Users and roles</h1>
      <AdminNav current="/admin/users" />
      <p className="mt-3 max-w-3xl text-sm text-muted">
        People appear here after they first sign in. Role changes need a reason and a confirmation, and are logged; at least one system admin must remain.
      </p>
      </div>
      <Suspense fallback={<p className="mt-6 text-muted">Loading users…</p>}>
        <Users searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

const input = "field";

async function Users({ searchParams }: { searchParams: PageProps<"/admin/users">["searchParams"] }) {
  const sp = await searchParams;
  const me = await requireRole(["system_admin"]);
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const role = typeof sp.role === "string" && (ROLES as readonly string[]).includes(sp.role) ? (sp.role as Role) : undefined;
  const [users, departments] = await Promise.all([listUsers({ q: q || undefined, role }), listDepartments()]);
  const roles = ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r], help: ROLE_HELP[r] }));

  return (
    <>
      <form className="panel mt-5 flex flex-wrap items-end gap-3 p-4" role="search">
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
        <button className="btn-quiet">Filter</button>
      </form>

      {users.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No one matches those filters.</p>
      ) : (
        <div className="panel mt-5 overflow-x-auto" tabIndex={0} role="region" aria-label="People">
          <table className="data-table">
            <thead>
              <tr><th>Person</th><th>Role</th><th>Department</th><th>Reason</th><th>Last sign-in</th><th><span className="sr-only">Save</span></th></tr>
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
          {users.length === 200 && <p className="px-3 py-2 text-xs text-muted">Showing the first 200. Search to narrow the list.</p>}
        </div>
      )}
    </>
  );
}
