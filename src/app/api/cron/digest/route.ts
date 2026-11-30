import { timingSafeEqual } from "node:crypto";
import { sendDailyDigests } from "@/lib/digest";

export const maxDuration = 300;

/** Daily notice digest, called by Vercel Cron (see vercel.json) with Authorization: Bearer $CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected)))
    return new Response("Unauthorized", { status: 401 });
  return Response.json(await sendDailyDigests());
}
