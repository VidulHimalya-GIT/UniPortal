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

  const sel = "field mt-1 min-w-24 max-w-full";
  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-end gap-3">
      <label className="flex min-w-0 max-w-full flex-col text-xs text-muted">
        Programme
        <select className={sel} value={props.value.programme ?? ""} onChange={(e) => set("programme", e.target.value)}>
          <option value="">Choose…</option>
          {props.programmes.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <label className="flex min-w-0 max-w-full flex-col text-xs text-muted">
        Year
        <select className={sel} value={props.value.batch ?? ""} onChange={(e) => set("batch", e.target.value)} disabled={!props.batches.length}>
          <option value="">{props.batches.length ? "Choose…" : "—"}</option>
          {props.batches.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <label className="flex min-w-0 max-w-full flex-col text-xs text-muted">
        Group
        <select className={sel} value={props.value.group ?? ""} onChange={(e) => set("group", e.target.value)} disabled={!props.groups.length}>
          <option value="">{props.groups.length ? "All groups" : "—"}</option>
          {props.groups.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
    </div>
  );
}
