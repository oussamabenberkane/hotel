import type { Page } from "@playwright/test";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

export function inDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}

/** A date inside the default park season (06-01 … 09-30), at most ~11 months ahead. */
export function inSeasonDate(): string {
  const now = new Date();
  let year = now.getUTCFullYear();
  if (iso(now) > `${year}-09-15`) year += 1;
  return `${year}-07-15`;
}

export async function fillGuest(page: Page, prefix: "res" | "dp", suffix = "") {
  await page.locator(`#${prefix}-fullName`).fill("Test E2E");
  await page.locator(`#${prefix}-phone`).fill("0555 12 34 56");
  await page.locator(`#${prefix}-email`).fill(`e2e${suffix}@test.local`);
}

export async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.locator("#admin-email").fill(email);
  await page.locator("#admin-password").fill(password);
  await page.locator("form").getByRole("button").click();
  await page.waitForURL(/\/admin$/);
}
