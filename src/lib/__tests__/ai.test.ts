import { afterEach, describe, expect, it, vi } from "vitest";
import { aiEnabled, aiModel, generateText, provider, streamChat } from "../ai";

const sse = (chunks: object[]) =>
  new Response(new ReadableStream({ start(c) { for (const ch of chunks) c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(ch)}\r\n\r\n`)); c.close(); } }), { status: 200 });
const part = (text: string, finishReason?: string) => ({ candidates: [{ content: { parts: [{ text }] }, ...(finishReason ? { finishReason } : {}) }] });

describe("AI provider", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("picks the provider from AI_PROVIDER, else from whichever key is set", () => {
    vi.stubEnv("AI_PROVIDER", ""); vi.stubEnv("GEMINI_API_KEY", ""); vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(provider()).toBe(null);
    expect(aiEnabled()).toBe(false);
    vi.stubEnv("ANTHROPIC_API_KEY", "sk");
    expect(provider()).toBe("anthropic");
    vi.stubEnv("GEMINI_API_KEY", "g");
    expect(provider()).toBe("gemini");
    expect(aiModel()).toBe("gemini-flash-latest");
    vi.stubEnv("AI_PROVIDER", "anthropic");
    expect(provider()).toBe("anthropic");
    vi.stubEnv("AI_PROVIDER", "gemini"); vi.stubEnv("GEMINI_API_KEY", "");
    expect(aiEnabled()).toBe(false);
  });

  it("calls Gemini with the system prompt and reads the answer", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini"); vi.stubEnv("GEMINI_API_KEY", "g"); vi.stubEnv("GEMINI_MODEL", "");
    const fetch = vi.fn().mockResolvedValue(Response.json(part("• Wi-Fi down 2 to 4 PM")));
    vi.stubGlobal("fetch", fetch);
    expect(await generateText({ system: "S", prompt: "P" })).toBe("• Wi-Fi down 2 to 4 PM");
    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain("/models/gemini-flash-latest:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("g");
    expect(JSON.parse(init.body)).toMatchObject({ systemInstruction: { parts: [{ text: "S" }] }, contents: [{ role: "user", parts: [{ text: "P" }] }] });
  });

  it("returns null when Gemini blocks the answer", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini"); vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ candidates: [{ finishReason: "SAFETY" }] })));
    expect(await generateText({ system: "S", prompt: "P" })).toBe(null);
  });

  it("streams a Gemini chat and maps assistant turns to model", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini"); vi.stubEnv("GEMINI_API_KEY", "g");
    const fetch = vi.fn().mockResolvedValue(sse([part("Your next "), part("class is at 10:30 AM.", "STOP")]));
    vi.stubGlobal("fetch", fetch);
    const it = streamChat({ system: [{ text: "A" }, { text: "B", cache: true }], turns: [{ role: "user", content: "q1" }, { role: "assistant", content: "a1" }, { role: "user", content: "q2" }] });
    const out: string[] = [];
    let r = await it.next();
    while (!r.done) { out.push(r.value); r = await it.next(); }
    expect(out.join("")).toBe("Your next class is at 10:30 AM.");
    expect(r.value).toBe("done");
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(fetch.mock.calls[0][0]).toContain(":streamGenerateContent?alt=sse");
    expect(body.systemInstruction.parts[0].text).toBe("A\n\nB");
    expect(body.contents.map((c: { role: string }) => c.role)).toEqual(["user", "model", "user"]);
  });
});
