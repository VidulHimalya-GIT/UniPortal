import type { Session } from "@/lib/queries";
import { formatTime } from "@/lib/time";

const STATUS: Record<string, { label: string; cls: string }> = {
  cancelled: { label: "Cancelled", cls: "bg-danger-soft text-danger" },
  online: { label: "Online", cls: "bg-info-soft text-info" },
};

/** `flat` drops the card frame for rows inside a panel. */
export function SessionCard({ s, showGroup, flat }: { s: Session; showGroup?: boolean; flat?: boolean }) {
  const st = STATUS[s.status];
  const cancelled = s.status === "cancelled";
  return (
    <article className={flat ? "" : `h-full rounded-xl border p-4 ${cancelled ? "border-danger-line bg-danger-soft/40" : "border-line bg-surface"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className={`text-xs font-bold tabular-nums ${cancelled ? "text-muted" : "text-accent"}`}>
          {formatTime(s.startTime)} to {formatTime(s.endTime)}
        </p>
        {st && <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>}
      </div>
      <h3 className={`mt-1.5 font-semibold leading-snug ${cancelled ? "line-through decoration-danger/60" : ""}`}>{s.moduleName}</h3>
      <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
        <span>{s.moduleCode}</span>
        {s.sessionType && <span>{s.sessionType}</span>}
        {showGroup && <span>{s.groupCode}</span>}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-ink-soft">
        <span>{s.room ?? "Room TBC"}</span>
        {s.lecturerName && <span>{s.lecturerName}</span>}
      </p>
      {s.statusNote && <p className="mt-1.5 text-xs text-muted">{s.statusNote}</p>}
    </article>
  );
}
