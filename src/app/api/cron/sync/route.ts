import { timingSafeEqual } from "node:crypto";
import { syncAllEnabled } from "@/sync/run";

/** Called by Vercel Cron (see vercel.json). Vercel sends Authorization: Bearer $CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected)))
    return new Response("Unauthorized", { status: 401 });
  const runs = await syncAllEnabled();
  return Response.json({ runs: runs.map((r) => ({ id: r.id, dataset: r.dataset, status: r.status, issues: r.issues.length })) });
}
