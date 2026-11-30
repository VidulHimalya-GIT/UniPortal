"use client";

import { useActionState, useState } from "react";
import type { Role } from "@/db/schema";
import { saveUserAccess, type SaveState } from "./actions";

type Props = {
  user: { id: string; email: string; name: string | null; role: Role; departmentId: string | null; lastSignIn: string | null };
  roles: { value: Role; label: string; help: string }[];
  departments: { id: string; name: string }[];
  isSelf: boolean;
};

const input = "rounded-md border border-line-strong bg-surface px-2 py-1 text-sm";

export function UserRow({ user, roles, departments, isSelf }: Props) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveUserAccess, {});
  const formId = `u-${user.id}`;
  const [role, setRole] = useState<Role>(user.role);
  const [confirming, setConfirming] = useState(false);
  const roleChanged = role !== user.role;
  const label = (r: Role) => roles.find((x) => x.value === r)?.label ?? r;
  return (
    <tr className="border-b align-top">
      <td className="py-2 pr-3">
        <div className="font-medium">{user.name ?? "—"}{isSelf && <span className="ml-1 text-xs text-muted">(you)</span>}</div>
        <div className="text-xs text-muted">{user.email}</div>
        <a className="text-xs underline" href={`/admin/roles?user=${user.id}`}>Role history</a>
      </td>
      <td className="py-2 pr-3">
        <form
          id={formId}
          action={action}
          onSubmit={(e) => {
            // A role change asks once before it is sent; the reason is required by the field and by the server.
            if (roleChanged && !confirming) {
              e.preventDefault();
              setConfirming(true);
            } else setConfirming(false);
          }}
        >
          <input type="hidden" name="userId" value={user.id} />
        </form>
        <label className="sr-only" htmlFor={`${formId}-role`}>Role for {user.email}</label>
        <select id={`${formId}-role`} aria-describedby={`${formId}-role-help`} form={formId} name="role" value={role} onChange={(e) => { setRole(e.target.value as Role); setConfirming(false); }} className={input}>
          {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        <p id={`${formId}-role-help`} className="mt-1 max-w-52 text-xs text-muted">{roles.find((r) => r.value === role)?.help}</p>
      </td>
      <td className="py-2 pr-3">
        <label className="sr-only" htmlFor={`${formId}-dept`}>Department for {user.email}</label>
        <select id={`${formId}-dept`} form={formId} name="departmentId" defaultValue={user.departmentId ?? ""} className={input}>
          <option value="">No department</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </td>
      <td className="py-2 pr-3">
        <label className="sr-only" htmlFor={`${formId}-reason`}>Reason for change</label>
        <input id={`${formId}-reason`} form={formId} name="reason" placeholder={roleChanged ? "Reason (required)" : "Reason (logged)"} required={roleChanged} maxLength={500} className={`${input} w-44`} />
      </td>
      <td className="py-2 pr-3 whitespace-nowrap text-xs text-muted">{user.lastSignIn ?? "Never"}</td>
      <td className="py-2">
        {confirming ? (
          <div role="group" aria-label={`Confirm role change for ${user.email}`} className="max-w-56 text-xs">
            <p className="mb-1 text-ink">Change {user.name ?? user.email} from {label(user.role)} to {label(role)}?</p>
            <div className="flex gap-2">
              <button form={formId} disabled={pending} className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50">
                {pending ? "Saving…" : "Confirm"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="px-2 py-1 text-sm underline">Cancel</button>
            </div>
          </div>
        ) : (
          <button form={formId} disabled={pending} className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50">
            {pending ? "Saving…" : "Save"}
          </button>
        )}
        <p aria-live="polite" className={`mt-1 text-xs ${state.error ? "text-danger" : "text-success"}`}>{state.error ?? state.ok}</p>
      </td>
    </tr>
  );
}
