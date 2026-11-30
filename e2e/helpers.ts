import type { BrowserContext, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { encode } from "next-auth/jwt";
import { BASE_URL } from "../playwright.config";

/** Sign in without Google by minting the same JWT session cookie Auth.js would set. */
export async function signInAs(context: BrowserContext, email: string, role: string) {
  const token = await encode({
    token: { email, name: "E2E", role },
    secret: process.env.AUTH_SECRET ?? "e2e-secret",
    salt: "authjs.session-token",
  });
  await context.addCookies([{ name: "authjs.session-token", value: token, url: BASE_URL, httpOnly: true, sameSite: "Lax" }]);
}

/** WCAG 2.1 A and AA rules (NFR6). Returns violations formatted for a readable failure. */
export async function a11yViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(" ")).slice(0, 5).join("\n  ")}`);
}
