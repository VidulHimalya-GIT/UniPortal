import type { Session } from "@/lib/queries";
import { formatTime } from "@/lib/time";

const STATUS: Record<string, { label: string; cls: string }> = {
  cancelled: { label: "Cancelled", cls: "bg-danger-soft text-danger" },
  online: { label: "Online", cls: "bg-info-soft text-info" },
};

export function SessionCard({ s, showGroup }: { s: Session; showGroup?: boolean }) {
  const st = STATUS[s.status];
  return (
    <article className={`rounded-lg border bg-surface p-3 ${s.status === "cancelled" ? "border-danger-line" : "border-line"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium tabular-nums">
          {formatTime(s.startTime)} to {formatTime(s.endTime)}
        </p>
        {st && <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>}
      </div>
      <h3 className={`mt-1 font-semibold ${s.status === "cancelled" ? "line-through" : ""}`}>{s.moduleName}</h3>
      <p className="flex flex-wrap gap-x-3 text-xs text-muted">
        <span>{s.moduleCode}</span>
        {s.sessionType && <span>{s.sessionType}</span>}
        {showGroup && <span>{s.groupCode}</span>}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-soft">
        <span>{s.room ?? "Room TBC"}</span>
        {s.lecturerName && <span>{s.lecturerName}</span>}
      </p>
      {s.statusNote && <p className="mt-1 text-xs text-muted">{s.statusNote}</p>}
    </article>
  );
}
