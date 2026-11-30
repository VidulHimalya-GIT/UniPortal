"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Opt = { id: string; label: string };

/** Programme → year → group pickers (FR4, FR9). Changing a parent clears its children. */
export function CohortFilter(props: { programmes: Opt[]; batches: Opt[]; groups: Opt[]; value: { programme?: string | null; batch?: string | null; group?: string | null } }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();

  function set(key: "programme" | "batch" | "group", v: string) {
    const next = new URLSearchParams(params.toString());
    const order = ["programme", "batch", "group"] as const;
    for (const k of order.slice(order.indexOf(key))) next.delete(k);
    if (v) next.set(key, v);
    router.push(`${path}?${next.toString()}`);
  }

  const sel = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col text-xs text-slate-600">
        Programme
        <select className={sel} value={props.value.programme ?? ""} onChange={(e) => set("programme", e.target.value)}>
          <option value="">Choose…</option>
          {props.programmes.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-600">
        Year
        <select className={sel} value={props.value.batch ?? ""} onChange={(e) => set("batch", e.target.value)} disabled={!props.batches.length}>
          <option value="">{props.batches.length ? "Choose…" : "—"}</option>
          {props.batches.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-600">
        Group
        <select className={sel} value={props.value.group ?? ""} onChange={(e) => set("group", e.target.value)} disabled={!props.groups.length}>
          <option value="">{props.groups.length ? "All groups" : "—"}</option>
          {props.groups.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
    </div>
  );
}
