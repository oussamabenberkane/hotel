import { expect, test } from "@playwright/test";
import { fillGuest, inDays } from "./helpers";

// The public forms rate-limit 5 requests per IP per hour. Count the successful
// submissions in this file (3) and in daypass.spec.ts (1) so a single run fits;
// the rate-limit test is in its own file and always runs last.

test.describe("/reservation", () => {
  test("?room=suite prefills the room type and the request succeeds with a reference", async ({
    page,
  }) => {
    await page.goto(`/reservation?checkIn=${inDays(30)}&checkOut=${inDays(33)}&room=suite`);
    await expect(page.locator("#res-roomType").first()).toHaveValue("suite");
    await fillGuest(page, "res", "-1");
    await page
      .locator("#reservation-form")
      .getByRole("button", { name: "Demander une réservation" })
      .click();
    await expect(page.getByText(/Référence\s+AQH-\d{4}-\d{4}/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Demande envoyée" })).toBeVisible();
  });

  test("shows French validation errors and keeps the form", async ({ page }) => {
    await page.goto(`/reservation?checkIn=${inDays(40)}&checkOut=${inDays(42)}`);
    await page.locator("#res-fullName").fill("A");
    await page.locator("#res-phone").fill("12");
    await page.locator("#res-email").fill("pas-un-email");
    await page
      .locator("#reservation-form")
      .getByRole("button", { name: "Demander une réservation" })
      .click();
    await expect(page.getByText("Corrigez les champs signalés")).toBeVisible();
    await expect(page.getByText("Indiquez votre nom complet.")).toBeVisible();
    await expect(page.getByText("Saisissez un numéro de téléphone valide.")).toBeVisible();
    await expect(page.getByText("Saisissez une adresse e-mail valide.")).toBeVisible();
    await expect(page.locator("#reservation-form")).toBeVisible();
  });

  test("an empty date range asks for dates", async ({ page }) => {
    await page.goto("/reservation");
    await fillGuest(page, "res", "-2");
    await page
      .locator("#reservation-form")
      .getByRole("button", { name: "Demander une réservation" })
      .click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Demande envoyée" })).toHaveCount(0);
  });

  test("honeypot: a filled hidden field looks successful but stores nothing", async ({ page }) => {
    await page.goto(`/reservation?checkIn=${inDays(50)}&checkOut=${inDays(52)}`);
    await fillGuest(page, "res", "-bot");
    await page.locator("#res-website").evaluate((el: HTMLInputElement) => {
      el.value = "http://spam.test";
    });
    await page
      .locator("#reservation-form")
      .getByRole("button", { name: "Demander une réservation" })
      .click();
    await expect(page.getByRole("heading", { name: "Demande envoyée" })).toBeVisible();
    // No real reference was issued.
    await expect(page.getByText(/Référence\s+AQH-/)).toHaveCount(0);
  });
});
