"use client";

import { useActionState } from "react";
import { addPlannerItem, type PlanState } from "./actions";

/** Add a plan of your own (work shift, club practice) so the planner can check it for clashes. */
export function AddPlannerItem({ date }: { date: string }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(addPlannerItem, {});
  return (
    <form action={action} className="grid gap-3" aria-describedby="add-plan-help">
      <input type="hidden" name="onDate" value={date} />
      <p id="add-plan-help" className="text-sm text-muted">Add a shift, practice or meet-up and we&apos;ll warn you if it clashes with a class.</p>
      <label className="grid gap-1 text-xs font-medium text-muted">
        What
        <input name="title" required maxLength={120} placeholder="e.g. Cricket practice" className="field" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 text-xs font-medium text-muted">
          From
          <input name="startTime" type="time" required defaultValue="16:00" className="field" />
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted">
          To
          <input name="endTime" type="time" required defaultValue="17:00" className="field" />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Adding…" : "Add to my day"}</button>
        <p role="status" aria-live="polite" className={`text-sm ${state.error ? "text-danger" : "text-success"}`}>{state.error ?? state.ok}</p>
      </div>
    </form>
  );
}
