import { defineConfig } from "@playwright/test";

const PORT = 3200;
export const BASE_URL = `http://localhost:${PORT}`;

/**
 * End-to-end and accessibility tests. Needs DATABASE_URL (migrated) and a production build.
 * Run: npm run build && npm run test:e2e
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `${BASE_URL}/signin`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      AUTH_SECRET: process.env.AUTH_SECRET ?? "e2e-secret",
      AUTH_GOOGLE_ID: process.env.AUTH_GOOGLE_ID ?? "e2e",
      AUTH_GOOGLE_SECRET: process.env.AUTH_GOOGLE_SECRET ?? "e2e",
      AUTH_TRUST_HOST: "true",
      DATABASE_URL: process.env.DATABASE_URL!,
    },
  },
});
