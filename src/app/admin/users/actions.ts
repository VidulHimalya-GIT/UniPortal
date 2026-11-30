"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ROLES } from "@/db/schema";
import { updateUserAccess } from "@/lib/admin";
import { requireRole } from "@/lib/authz";
import { RoleChangeError } from "@/lib/roles";

export type SaveState = { ok?: string; error?: string };

const form = z.object({
  userId: z.uuid(),
  role: z.enum(ROLES),
  // "" means no department.
  departmentId: z.union([z.uuid(), z.literal("")]),
  reason: z.string().trim().max(500),
});

export async function saveUserAccess(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const actor = await requireRole(["system_admin"]);
  const parsed = form.safeParse({
    userId: formData.get("userId"),
    role: formData.get("role"),
    departmentId: formData.get("departmentId") ?? "",
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) return { error: "Check the role and department and try again." };
  const { userId, role, departmentId, reason } = parsed.data;
  try {
    await updateUserAccess({
      actorUserId: actor.id,
      targetUserId: userId,
      role,
      departmentId: departmentId || null,
      reason: reason || undefined,
    });
  } catch (e) {
    if (e instanceof RoleChangeError) return { error: e.message };
    throw e;
  }
  refresh();
  return { ok: "Saved" };
}
