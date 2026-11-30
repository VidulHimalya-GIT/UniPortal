"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { DIGEST_CHANNELS, DIGEST_LANGUAGES, ROLES } from "@/db/schema";
import { requireRole } from "@/lib/authz";
import { deliverDigest } from "@/lib/digest";
import { PHONE } from "@/lib/digest/channels";

export type DigestState = { ok?: string; error?: string };

const form = z
  .object({
    enabled: z.boolean(),
    channel: z.enum(DIGEST_CHANNELS),
    language: z.enum(DIGEST_LANGUAGES),
    phone: z.string().trim().transform((v) => v.replace(/[\s-]/g, "")),
    intent: z.enum(["save", "test"]),
  })
  .refine((v) => v.channel !== "whatsapp" || PHONE.test(v.phone), { message: "Add your WhatsApp number in international format, like +94771234567.", path: ["phone"] });

export async function saveDigest(_prev: DigestState, formData: FormData): Promise<DigestState> {
  const user = await requireRole([...ROLES]);
  const parsed = form.safeParse({
    enabled: formData.get("enabled") === "on",
    channel: formData.get("channel"),
    language: formData.get("language"),
    phone: formData.get("phone") ?? "",
    intent: formData.get("intent") ?? "save",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const { enabled, channel, language, phone, intent } = parsed.data;
  const values = { enabled, channel, language, phone: phone || null };
  await db.insert(s.digestSubscriptions).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: s.digestSubscriptions.userId, set: values });

  if (intent === "test") {
    // A test covers the past week so there is something to send.
    const r = await deliverDigest(user, { channel, language, phone: phone || null, days: 7 });
    refresh();
    return r.status === "sent" ? { ok: r.message } : { error: r.message };
  }
  refresh();
  return { ok: enabled ? "Saved. Your digest goes out every evening at 6 PM." : "Saved. The digest is off." };
}
