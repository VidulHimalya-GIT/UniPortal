import { and, desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { DigestChannel, DigestLanguage, User } from "@/db/schema";
import { announcementsFor, cohortFor } from "@/lib/queries";
import { CAMPUS_TZ } from "@/lib/time";
import { CHANNELS, isConfigured, missingEnv } from "./channels";
import { summarizeNotices, type DigestNotice } from "./summarize";

export { LANGUAGE_LABEL } from "./summarize";

/** Demo accounts are made up; nothing is ever sent to them. */
export const DEMO_EMAIL = /@demo\.iit\.ac\.lk$/i;

/** Notices this user can see, posted in the last `days` days. */
export async function noticesForDigest(user: User, days = 1): Promise<DigestNotice[]> {
  const cohort = await cohortFor(user);
  const since = Date.now() - days * 86400000;
  const rows = await announcementsFor({ role: user.role, ...cohort }, 60);
  return rows.filter((n) => n.publishedAt.getTime() >= since).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.getTime() - a.publishedAt.getTime());
}

const SUBJECT: Record<DigestLanguage, string> = {
  en: "Your UniPortal notice digest",
  si: "ඔබේ UniPortal නිවේදන සාරාංශය",
  ta: "உங்கள் UniPortal அறிவிப்புச் சுருக்கம்",
};
const GREETING: Record<DigestLanguage, (name: string) => string> = {
  en: (n) => `Hi ${n},`,
  si: (n) => `ආයුබෝවන් ${n},`,
  ta: (n) => `வணக்கம் ${n},`,
};
const FOOTER: Record<DigestLanguage, string> = {
  en: "Read every notice in full on UniPortal. Change or stop this digest under Notice digest.",
  si: "සියලු නිවේදන UniPortal හි සම්පූර්ණයෙන් කියවන්න. මෙම සාරාංශය වෙනස් කිරීමට හෝ නැවැත්වීමට Notice digest වෙත යන්න.",
  ta: "எல்லா அறிவிப்புகளையும் UniPortal இல் முழுமையாகப் படியுங்கள். இந்தச் சுருக்கத்தை மாற்ற அல்லது நிறுத்த Notice digest பகுதிக்குச் செல்லுங்கள்.",
};

export function composeMessage(opts: { name: string | null; language: DigestLanguage; summary: string; appUrl?: string }) {
  const date = new Date().toLocaleDateString("en-GB", { timeZone: CAMPUS_TZ, weekday: "long", day: "numeric", month: "long" });
  const first = opts.name?.split(" ")[0] ?? "there";
  const link = opts.appUrl ? `\n${opts.appUrl}/digest` : "";
  return {
    subject: `${SUBJECT[opts.language]} · ${date}`,
    text: `${GREETING[opts.language](first)}\n\n${opts.summary}\n\n${FOOTER[opts.language]}${link}`,
  };
}

export function appUrl() {
  const u = process.env.APP_URL || process.env.AUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return u.replace(/\/$/, "") || undefined;
}

export type DeliveryResult = { status: "sent" | "failed" | "skipped"; message: string };

/** Build and send one user's digest, and log the attempt. */
export async function deliverDigest(user: User, opts: { channel: DigestChannel; language: DigestLanguage; phone: string | null; days?: number }): Promise<DeliveryResult> {
  const channel = CHANNELS[opts.channel];
  const log = async (r: DeliveryResult & { noticeCount?: number; summary?: string }) => {
    await db.insert(s.digestDeliveries).values({
      userId: user.id,
      channel: opts.channel,
      language: opts.language,
      status: r.status,
      noticeCount: r.noticeCount ?? 0,
      summary: r.summary ?? null,
      error: r.status === "sent" ? null : r.message,
    });
    return { status: r.status, message: r.message };
  };

  if (DEMO_EMAIL.test(user.email)) return log({ status: "skipped", message: "Demo account: nothing is sent." });
  if (!isConfigured(channel)) return log({ status: "skipped", message: `${channel.label} sending isn't set up yet (missing ${missingEnv(channel).join(", ")}).` });

  const notices = await noticesForDigest(user, opts.days ?? 1);
  if (notices.length === 0) return log({ status: "skipped", message: "No new notices, so nothing was sent." });

  const summary = await summarizeNotices(notices, opts.language);
  const msg = composeMessage({ name: user.name, language: opts.language, summary: summary.text, appUrl: appUrl() });
  try {
    await channel.send({ email: user.email, phone: opts.phone, ...msg });
  } catch (e) {
    return log({ status: "failed", message: e instanceof Error ? e.message : "Sending failed.", noticeCount: notices.length, summary: summary.text });
  }
  return log({ status: "sent", message: `Sent ${notices.length} ${notices.length === 1 ? "notice" : "notices"} by ${channel.label.toLowerCase()}.`, noticeCount: notices.length, summary: summary.text });
}

/** Daily run (Vercel Cron): every enabled subscription, one at a time. */
export async function sendDailyDigests() {
  const subs = await db
    .select({ sub: s.digestSubscriptions, user: s.users })
    .from(s.digestSubscriptions)
    .innerJoin(s.users, eq(s.users.id, s.digestSubscriptions.userId))
    .where(eq(s.digestSubscriptions.enabled, true));
  const counts = { sent: 0, failed: 0, skipped: 0 };
  for (const { sub, user } of subs) {
    const r = await deliverDigest(user, { channel: sub.channel, language: sub.language, phone: sub.phone });
    counts[r.status]++;
  }
  return counts;
}

export async function subscriptionFor(userId: string) {
  const [sub] = await db.select().from(s.digestSubscriptions).where(eq(s.digestSubscriptions.userId, userId));
  return sub ?? null;
}

export async function recentDeliveries(userId: string, limit = 5) {
  return db.select().from(s.digestDeliveries).where(and(eq(s.digestDeliveries.userId, userId))).orderBy(desc(s.digestDeliveries.sentAt)).limit(limit);
}
