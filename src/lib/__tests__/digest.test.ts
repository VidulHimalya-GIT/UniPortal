import { afterEach, describe, expect, it, vi } from "vitest";

// The digest helpers import the database module (which connects lazily); these tests never query it.
process.env.DATABASE_URL ??= "postgres://unused@localhost:5432/unused";

const { digestKey, plainDigest } = await import("../digest/summarize");
const { CHANNELS, isConfigured, missingEnv, PHONE } = await import("../digest/channels");
const { composeMessage, DEMO_EMAIL } = await import("../digest");

const notice = (id: string, title: string, body: string, updated = "2026-11-30T04:00:00Z") => ({
  id,
  title,
  body,
  category: "academic",
  pinned: false,
  publishedAt: new Date("2026-11-30T04:00:00Z"),
  updatedAt: new Date(updated),
});

describe("notice digest", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds a plain list when there is no AI", () => {
    const text = plainDigest([notice("1", "Library hours", "Open till 10 PM. More below."), notice("2", "Fees", "Pay by Friday")]);
    expect(text).toBe("2 new notices\n• Library hours: Open till 10 PM.\n• Fees: Pay by Friday");
  });

  it("caches by language and notice set, not order, and changes when a notice is edited", () => {
    const a = notice("1", "A", "x");
    const b = notice("2", "B", "y");
    expect(digestKey("en", [a, b])).toBe(digestKey("en", [b, a]));
    expect(digestKey("si", [a, b])).not.toBe(digestKey("en", [a, b]));
    expect(digestKey("en", [a, notice("2", "B", "y", "2026-11-30T09:00:00Z")])).not.toBe(digestKey("en", [a, b]));
  });

  it("greets in the chosen language", () => {
    const m = composeMessage({ name: "Nethmi Perera", language: "ta", summary: "• x", appUrl: "https://uni.example" });
    expect(m.text.startsWith("வணக்கம் Nethmi,")).toBe(true);
    expect(m.text).toContain("https://uni.example/digest");
    expect(m.subject).toContain("UniPortal");
  });

  it("knows which provider keys are missing", () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("DIGEST_FROM_EMAIL", "digest@example.com");
    expect(missingEnv(CHANNELS.email)).toEqual(["RESEND_API_KEY"]);
    vi.stubEnv("RESEND_API_KEY", "re_x");
    expect(isConfigured(CHANNELS.email)).toBe(true);
  });

  it("checks WhatsApp numbers and never sends to demo accounts", () => {
    expect(PHONE.test("+94771234567")).toBe(true);
    expect(PHONE.test("0771234567")).toBe(false);
    expect(DEMO_EMAIL.test("kasun.perera@demo.iit.ac.lk")).toBe(true);
    expect(DEMO_EMAIL.test("kasun.perera@iit.ac.lk")).toBe(false);
  });

  it("sends WhatsApp through Twilio with the number and a capped body", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC1");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "t");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886");
    const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetch);
    await CHANNELS.whatsapp.send({ email: "a@iit.ac.lk", phone: "+94771234567", subject: "S", text: "x".repeat(3000) });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain("/Accounts/AC1/Messages.json");
    const body = new URLSearchParams(init.body);
    expect(body.get("To")).toBe("whatsapp:+94771234567");
    expect(body.get("From")).toBe("whatsapp:+14155238886");
    expect(body.get("Body")!.length).toBeLessThanOrEqual(1600);
    vi.unstubAllGlobals();
  });
});
