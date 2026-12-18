import { expect, test } from "@playwright/test";

test.describe("/admin", () => {
  test("redirects an anonymous visitor to the login page", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.locator("#admin-email")).toBeVisible();
  });

  test("a wrong password does not sign in", async ({ page }) => {
    await page.goto("/admin/login");
    await page.locator("#admin-email").fill("nobody@test.local");
    await page.locator("#admin-password").fill("wrong-password-123");
    await page.locator("form").getByRole("button").click();
    await expect(page).toHaveURL(/\/admin\/login/);
    await expect(page.getByRole("alert")).toBeVisible();
  });

  test("the seeded owner can log in", async ({ page }) => {
    const email = process.env.E2E_OWNER_EMAIL;
    const password = process.env.E2E_OWNER_PASSWORD;
    test.skip(!email || !password, "E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD not set");
    await page.goto("/admin/login");
    await page.locator("#admin-email").fill(email!);
    await page.locator("#admin-password").fill(password!);
    await page.locator("form").getByRole("button").click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.locator("#admin-email")).toHaveCount(0);
  });
});
