import { expect, test } from "@playwright/test";
import { fillGuest, inDays } from "./helpers";

// Runs last (file name): it burns the remaining requests of the hourly quota.
test("the 6th request from one IP within the hour is refused (French message)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  let refused = false;
  for (let i = 0; i < 8 && !refused; i++) {
    await page.goto(`/reservation?checkIn=${inDays(60 + i * 3)}&checkOut=${inDays(62 + i * 3)}`);
    await fillGuest(page, "res", `-rl${i}`);
    await page
      .locator("#reservation-form")
      .getByRole("button", { name: "Demander une réservation" })
      .click();
    const outcome = await Promise.race([
      page
        .getByRole("heading", { name: "Demande envoyée" })
        .waitFor()
        .then(() => "ok"),
      page
        .getByText("Vous avez envoyé plusieurs demandes")
        .waitFor()
        .then(() => "limited"),
    ]);
    refused = outcome === "limited";
  }
  expect(refused).toBe(true);
});
