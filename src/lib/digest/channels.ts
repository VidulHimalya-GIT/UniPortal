/**
 * Digest delivery channels. Each one is switched on by its own environment variables, so
 * a provider can be swapped by adding a channel here without touching the digest itself.
 *
 *   Email     (Resend)          RESEND_API_KEY, DIGEST_FROM_EMAIL
 *   WhatsApp  (Twilio WhatsApp) TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM
 */
import type { DigestChannel } from "@/db/schema";

export type Outgoing = { email: string; phone: string | null; subject: string; text: string };

export type Channel = {
  id: DigestChannel;
  label: string;
  provider: string;
  env: string[];
  send(msg: Outgoing): Promise<void>;
};

export class DeliveryError extends Error {}

const email: Channel = {
  id: "email",
  label: "Email",
  provider: "Resend",
  env: ["RESEND_API_KEY", "DIGEST_FROM_EMAIL"],
  async send(msg) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.DIGEST_FROM_EMAIL, to: [msg.email], subject: msg.subject, text: msg.text }),
    });
    if (!res.ok) throw new DeliveryError(`Email provider returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
  },
};

/** WhatsApp numbers must be in international format. */
export const PHONE = /^\+[1-9]\d{7,14}$/;

const whatsapp: Channel = {
  id: "whatsapp",
  label: "WhatsApp",
  provider: "Twilio",
  env: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WHATSAPP_FROM"],
  async send(msg) {
    if (!msg.phone || !PHONE.test(msg.phone)) throw new DeliveryError("Add a WhatsApp number in international format, like +94771234567.");
    const sid = process.env.TWILIO_ACCOUNT_SID!;
    const from = process.env.TWILIO_WHATSAPP_FROM!.replace(/^whatsapp:/, "");
    const body = `*${msg.subject}*\n\n${msg.text}`;
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      // WhatsApp messages are capped at 1600 characters.
      body: new URLSearchParams({ From: `whatsapp:${from}`, To: `whatsapp:${msg.phone}`, Body: body.length > 1600 ? `${body.slice(0, 1590)}…` : body }),
    });
    if (!res.ok) throw new DeliveryError(`WhatsApp provider returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
  },
};

export const CHANNELS: Record<DigestChannel, Channel> = { email, whatsapp };

export function missingEnv(c: Channel) {
  return c.env.filter((k) => !process.env[k]);
}
export const isConfigured = (c: Channel) => missingEnv(c).length === 0;
