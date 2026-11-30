"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";

export type PlanState = { ok?: string; error?: string };

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const form = z
  .object({
    title: z.string().trim().min(1, "Give it a name.").max(120),
    onDate: z.iso.date(),
    startTime: z.string().regex(HHMM, "Pick a start time."),
    endTime: z.string().regex(HHMM, "Pick an end time."),
  })
  .refine((v) => v.endTime > v.startTime, { message: "The end time must be after the start time." });

export async function addPlannerItem(_prev: PlanState, formData: FormData): Promise<PlanState> {
  const user = await requireRole([...ROLES]);
  const parsed = form.safeParse(Object.fromEntries(["title", "onDate", "startTime", "endTime"].map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details and try again." };
  await db.insert(s.plannerItems).values({ userId: user.id, ...parsed.data });
  refresh();
  return { ok: `Added “${parsed.data.title}”.` };
}

export async function deletePlannerItem(formData: FormData) {
  const user = await requireRole([...ROLES]);
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  await db.delete(s.plannerItems).where(and(eq(s.plannerItems.id, id.data), eq(s.plannerItems.userId, user.id)));
  refresh();
}
