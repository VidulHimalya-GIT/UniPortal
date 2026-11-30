import type { Session } from "@/lib/queries";
import { formatTime } from "@/lib/time";

const STATUS: Record<string, { label: string; cls: string }> = {
  cancelled: { label: "Cancelled", cls: "bg-red-100 text-red-900" },
  online: { label: "Online", cls: "bg-blue-100 text-blue-900" },
};

export function SessionCard({ s, showGroup }: { s: Session; showGroup?: boolean }) {
  const st = STATUS[s.status];
  return (
    <article className={`rounded-lg border bg-white p-3 ${s.status === "cancelled" ? "border-red-200 opacity-80" : "border-slate-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium tabular-nums">
          {formatTime(s.startTime)} – {formatTime(s.endTime)}
        </p>
        {st && <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>}
      </div>
      <h3 className={`mt-1 font-semibold ${s.status === "cancelled" ? "line-through" : ""}`}>{s.moduleName}</h3>
      <p className="text-xs text-slate-600">
        {s.moduleCode}
        {s.sessionType ? ` · ${s.sessionType}` : ""}
        {showGroup ? ` · ${s.groupCode}` : ""}
      </p>
      <p className="mt-1 text-sm text-slate-700">
        {s.room ?? "Room TBC"}
        {s.lecturerName ? ` · ${s.lecturerName}` : ""}
      </p>
      {s.statusNote && <p className="mt-1 text-xs text-slate-600">{s.statusNote}</p>}
    </article>
  );
}
