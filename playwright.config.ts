import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

loadEnvConfig(process.cwd());

/**
 * E2E runs against E2E_BASE_URL (a Vercel Preview, or any running instance).
 * Without it, it starts `next start` on :3100 (run `npm run build` first) and
 * talks to whatever DATABASE_URL points at: use a LOCAL or throwaway database.
 *
 *   E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD   owner created by `npm run db:seed`
 *   VERCEL_AUTOMATION_BYPASS_SECRET        only for a protected Vercel Preview
 */
const external = process.env.E2E_BASE_URL?.replace(/\/+$/, "");
const baseURL = external ?? "http://localhost:3100";
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
// Local runs have no proxy in front: fake a fresh client IP per run so the hourly
// rate limit of a previous run does not leak into this one. Vercel overwrites it.
const fakeIp = `203.0.113.${1 + Math.floor(Math.random() * 250)}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  reporter: [["list"]],
  use: {
    baseURL,
    locale: "fr-FR",
    timezoneId: "Africa/Algiers",
    trace: "retain-on-failure",
    extraHTTPHeaders: {
      "x-forwarded-for": fakeIp,
      ...(bypass
        ? { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" }
        : {}),
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: external
    ? undefined
    : {
        command: "npx next start -p 3100",
        url: "http://localhost:3100",
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
