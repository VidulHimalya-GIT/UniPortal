/**
 * The AI behind Ask UniPortal and the notice digest. Two providers, picked with AI_PROVIDER:
 *
 *   gemini     Google Gemini (free tier from Google AI Studio). GEMINI_API_KEY, optional GEMINI_MODEL.
 *              Free-tier prompts may be used by Google to improve its models: demo data only.
 *   anthropic  Claude API. ANTHROPIC_API_KEY, optional ANTHROPIC_MODEL.
 *
 * Without AI_PROVIDER, whichever key is set is used (Gemini first).
 */
import Anthropic from "@anthropic-ai/sdk";

export type Provider = "gemini" | "anthropic";
export type ChatTurn = { role: "user" | "assistant"; content: string };

export function provider(): Provider | null {
  const p = process.env.AI_PROVIDER?.toLowerCase();
  if (p === "gemini" || p === "anthropic") return p;
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

export function aiEnabled() {
  const p = provider();
  return p === "gemini" ? Boolean(process.env.GEMINI_API_KEY) : p === "anthropic" ? Boolean(process.env.ANTHROPIC_API_KEY) : false;
}

/** Model name, used in the digest cache key so a provider switch gets fresh summaries. */
export function aiModel() {
  return provider() === "gemini" ? process.env.GEMINI_MODEL || "gemini-flash-latest" : process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
}

export class AiError extends Error {
  constructor(message: string, readonly busy = false) {
    super(message);
  }
}

// ---------------- Claude ----------------

let claude: Anthropic | null = null;
const anthropic = () => (claude ??= new Anthropic());
/** If Claude declines, the API re-runs the request on a suitable fallback model (server-side fallback, beta). */
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

// ---------------- Gemini (REST) ----------------

const GEMINI = "https://generativelanguage.googleapis.com/v1beta/models";

function geminiBody(system: string, turns: ChatTurn[], maxTokens: number) {
  return JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] })),
    generationConfig: { maxOutputTokens: maxTokens },
  });
}

async function geminiFetch(method: "generateContent" | "streamGenerateContent", body: string, signal?: AbortSignal) {
  const url = `${GEMINI}/${encodeURIComponent(aiModel())}:${method}${method === "streamGenerateContent" ? "?alt=sse" : ""}`;
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! }, body, signal });
  if (!res.ok) throw new AiError(`Gemini returned ${res.status}: ${(await res.text()).slice(0, 300)}`, res.status === 429 || res.status === 503);
  return res;
}

type GeminiChunk = { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } };
const geminiText = (c: GeminiChunk) => (c.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
const geminiBlocked = (c: GeminiChunk) => Boolean(c.promptFeedback?.blockReason) || ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII"].includes(c.candidates?.[0]?.finishReason ?? "");

// ---------------- the two calls the app uses ----------------

/** One answer, no streaming. Null when the model refused. */
export async function generateText(opts: { system: string; prompt: string; maxTokens?: number }): Promise<string | null> {
  const maxTokens = opts.maxTokens ?? 4000;
  if (provider() === "gemini") {
    const res = await geminiFetch("generateContent", geminiBody(opts.system, [{ role: "user", content: opts.prompt }], maxTokens));
    const data = (await res.json()) as GeminiChunk;
    return geminiBlocked(data) ? null : geminiText(data).trim() || null;
  }
  const msg = await anthropic().beta.messages.create({
    model: aiModel(),
    max_tokens: maxTokens,
    output_config: { effort: "low" },
    system: opts.system,
    messages: [{ role: "user", content: opts.prompt }],
    ...FALLBACK,
  });
  if (msg.stop_reason === "refusal") return null;
  return msg.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("").trim() || null;
}

/**
 * A chat answer as a stream of text pieces. `system` is a list of parts: stable ones first
 * (Claude caches up to and including the part marked `cache`).
 */
export async function* streamChat(opts: { system: { text: string; cache?: boolean }[]; turns: ChatTurn[]; maxTokens?: number; signal?: AbortSignal }): AsyncGenerator<string, "done" | "refused" | "cut"> {
  const maxTokens = opts.maxTokens ?? 4000;
  if (provider() === "gemini") {
    const res = await geminiFetch("streamGenerateContent", geminiBody(opts.system.map((p) => p.text).join("\n\n"), opts.turns, maxTokens), opts.signal);
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let end: "done" | "refused" | "cut" = "done";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        const chunk = JSON.parse(line.slice(5)) as GeminiChunk;
        if (geminiBlocked(chunk)) end = "refused";
        if (chunk.candidates?.[0]?.finishReason === "MAX_TOKENS") end = "cut";
        const text = geminiText(chunk);
        if (text) yield text;
      }
    }
    return end;
  }
  const stream = anthropic().beta.messages.stream(
    {
      model: aiModel(),
      max_tokens: maxTokens,
      output_config: { effort: "low" },
      system: opts.system.map((p) => ({ type: "text" as const, text: p.text, ...(p.cache ? { cache_control: { type: "ephemeral" as const } } : {}) })),
      messages: opts.turns,
      ...FALLBACK,
    },
    { signal: opts.signal },
  );
  try {
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
    }
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new AiError("rate limited", true);
    throw e;
  }
  const final = await stream.finalMessage();
  return final.stop_reason === "refusal" ? "refused" : final.stop_reason === "max_tokens" ? "cut" : "done";
}
