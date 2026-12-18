import { expect, test } from "@playwright/test";
import { fillGuest, inSeasonDate } from "./helpers";

test.describe("/billets", () => {
  test("a day-pass request succeeds with a reference", async ({ page }) => {
    await page.goto("/billets");
    await page.locator("#dp-visitDate").fill(inSeasonDate());
    await fillGuest(page, "dp", "-3");
    await page
      .locator("form")
      .getByRole("button", { name: /Envoyer/ })
      .click();
    await expect(page.getByText(/Référence\s+AQP-\d{4}-\d{4}/)).toBeVisible();
  });

  test("shows French validation errors", async ({ page }) => {
    await page.goto("/billets");
    await page.locator("#dp-fullName").fill("A");
    await page.locator("#dp-phone").fill("1");
    await page.locator("#dp-email").fill("x");
    await page
      .locator("form")
      .getByRole("button", { name: /Envoyer/ })
      .click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByText("Indiquez votre nom complet.")).toBeVisible();
  });
});
