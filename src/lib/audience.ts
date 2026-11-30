import type { Audience, Role } from "@/db/schema";

export type Viewer = { role: Role; programmeId?: string | null; batchId?: string | null };

/**
 * Who sees an announcement. Empty audience means everyone. Each filter that is set
 * must match (roles AND programmes AND batches). Staff roles see everything so they
 * can check what students see.
 */
export function canSee(audience: Audience | null | undefined, v: Viewer): boolean {
  if (["system_admin", "content_manager", "admin_staff"].includes(v.role)) return true;
  const a = audience ?? {};
  if (a.roles?.length && !a.roles.includes(v.role)) return false;
  if (a.programmeIds?.length && (!v.programmeId || !a.programmeIds.includes(v.programmeId))) return false;
  if (a.batchIds?.length && (!v.batchId || !a.batchIds.includes(v.batchId))) return false;
  return true;
}
