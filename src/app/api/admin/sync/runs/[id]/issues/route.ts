import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { currentUser, SYNC_ADMIN_ROLES } from "@/lib/authz";
import { issuesToCsv } from "@/sync/csv";

export async function GET(_req: Request, ctx: RouteContext<"/api/admin/sync/runs/[id]/issues">) {
  const user = await currentUser();
  if (!user || !SYNC_ADMIN_ROLES.includes(user.role)) return new Response("Forbidden", { status: 403 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [run] = await db.select().from(s.syncRuns).where(eq(s.syncRuns.id, id));
  if (!run) return new Response("Not found", { status: 404 });
  return new Response(issuesToCsv(run.issues), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="sync-issues-${run.dataset}-${run.startedAt.toISOString().slice(0, 10)}.csv"`,
    },
  });
}
