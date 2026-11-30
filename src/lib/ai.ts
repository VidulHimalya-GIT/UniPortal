import Anthropic from "@anthropic-ai/sdk";

/** Model for the assistant and the notice digest. Override with ANTHROPIC_MODEL if needed. */
export const AI_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

/**
 * If the model declines a request, the API re-runs it on a suitable fallback model in the
 * same call (server-side fallback, beta).
 */
export const AI_FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
export function ai() {
  if (!aiEnabled()) throw new Error("ANTHROPIC_API_KEY is not set.");
  client ??= new Anthropic();
  return client;
}

/** Text of a finished message, or null when the model refused. */
export function textOf(msg: Anthropic.Beta.BetaMessage): string | null {
  if (msg.stop_reason === "refusal") return null;
  return msg.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}
