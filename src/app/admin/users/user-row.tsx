"use client";

import { useActionState } from "react";
import type { Role } from "@/db/schema";
import { saveUserAccess, type SaveState } from "./actions";

type Props = {
  user: { id: string; email: string; name: string | null; role: Role; departmentId: string | null; lastSignIn: string | null };
  roles: { value: Role; label: string }[];
  departments: { id: string; name: string }[];
  isSelf: boolean;
};

const input = "rounded-md border border-slate-300 bg-white px-2 py-1 text-sm";

export function UserRow({ user, roles, departments, isSelf }: Props) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveUserAccess, {});
  const formId = `u-${user.id}`;
  return (
    <tr className="border-b align-top">
      <td className="py-2 pr-3">
        <div className="font-medium">{user.name ?? "—"}{isSelf && <span className="ml-1 text-xs text-slate-500">(you)</span>}</div>
        <div className="text-xs text-slate-600">{user.email}</div>
        <a className="text-xs underline" href={`/admin/roles?user=${user.id}`}>Role history</a>
      </td>
      <td className="py-2 pr-3">
        <form id={formId} action={action}>
          <input type="hidden" name="userId" value={user.id} />
        </form>
        <label className="sr-only" htmlFor={`${formId}-role`}>Role for {user.email}</label>
        <select id={`${formId}-role`} form={formId} name="role" defaultValue={user.role} className={input}>
          {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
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
        <input id={`${formId}-reason`} form={formId} name="reason" placeholder="Reason (logged)" maxLength={500} className={`${input} w-44`} />
      </td>
      <td className="py-2 pr-3 whitespace-nowrap text-xs text-slate-600">{user.lastSignIn ?? "Never"}</td>
      <td className="py-2">
        <button form={formId} disabled={pending} className="rounded-md bg-slate-900 px-3 py-1 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
          {pending ? "Saving…" : "Save"}
        </button>
        <p aria-live="polite" className={`mt-1 text-xs ${state.error ? "text-red-700" : "text-green-700"}`}>{state.error ?? state.ok}</p>
      </td>
    </tr>
  );
}
