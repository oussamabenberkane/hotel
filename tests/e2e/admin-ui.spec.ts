import { expect, test } from "@playwright/test";
import { inDays, loginAs } from "./helpers";

const ownerEmail = process.env.E2E_OWNER_EMAIL;
const ownerPassword = process.env.E2E_OWNER_PASSWORD;
const run = Date.now().toString(36);

/** Far-future dates so no other test or leftover data competes for the same rooms. */
const arrival = inDays(900 + (Date.now() % 200));
const departure = inDays(902 + (Date.now() % 200));

test.describe.configure({ mode: "serial" });
test.skip(!ownerEmail || !ownerPassword, "E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD not set");

let reference = "";
let receptionistEmail = "";
let receptionistPassword = "";

test.describe("admin UI (desktop)", () => {
  test.use({ viewport: { width: 1366, height: 820 } });

  test("owner logs in and sees the whole navigation", async ({ page }) => {
    await loginAs(page, ownerEmail!, ownerPassword!);
    await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();
    for (const name of [
      "Réservations",
      "Chambres",
      "Billets journée",
      "Réglages et tarifs",
      "Équipe",
      "Types et chambres",
    ]) {
      await expect(
        page
          .getByRole("navigation", { name: "Navigation principale" })
          .getByRole("link", { name: new RegExp(`^${name}`) }),
      ).toBeVisible();
    }
  });

  test("an unknown /admin URL shows the staff 404 inside the shell", async ({ page }) => {
    await loginAs(page, ownerEmail!, ownerPassword!);
    await page.goto("/admin/n-existe-pas");
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
  });

  test("staff creates a pending reservation without an e-mail", async ({ page }) => {
    await loginAs(page, ownerEmail!, ownerPassword!);
    await page.goto("/admin/reservations/nouvelle");
    await page.getByLabel("Nom complet").fill(`Client Tel ${run}`);
    await page.getByRole("textbox", { name: "Téléphone" }).fill("0555 98 76 54");
    // e-mail left empty on purpose
    await page.getByLabel("État de départ").selectOption("pending");
    await page.getByLabel("Arrivée", { exact: true }).fill(arrival);
    await page.getByLabel("Départ", { exact: true }).fill(departure);
    await page.getByLabel(/^Type de chambre/).selectOption({ index: 1 });
    await page.getByRole("button", { name: "Créer la réservation" }).click();
    await expect(page).toHaveURL(/\/admin\/reservations\/[0-9a-f-]{36}$/);
    await expect(page.getByText(/Pas d’e-mail/)).toBeVisible();
    await expect(page.getByText("En attente").first()).toBeVisible();
    reference = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
    expect(reference).toMatch(/^AQH-\d{4}-\d{4}$/);
  });

  test("owner confirms the request, assigns a room, checks in, then checks out early", async ({
    page,
  }) => {
    await loginAs(page, ownerEmail!, ownerPassword!);
    await page.goto(`/admin/reservations?q=${reference}`);
    await page.getByRole("link", { name: reference }).click();

    // Confirm: the form shows availability before the button is enabled.
    await expect(page.getByText(/chambre\(s\) libre\(s\) sur ces dates/)).toBeVisible();
    await page.getByLabel("Attribuer plus tard").check();
    await page.getByRole("button", { name: "Confirmer", exact: true }).click();
    await expect(page.getByText("Confirmée").first()).toBeVisible();

    // Assign a room.
    await page.getByRole("group", { name: "Chambres libres" }).locator("label").first().click();
    await page.getByRole("button", { name: "Attribuer", exact: true }).click();
    await expect(page.getByText("1 attribuée(s) sur 1")).toBeVisible();

    // Check in.
    await page.getByRole("button", { name: "Enregistrer l’arrivée" }).click();
    await expect(page.getByText("En séjour").first()).toBeVisible();

    // Early check-out goes through a confirmation dialog.
    await page.getByRole("button", { name: "Départ anticipé" }).click();
    await expect(page.getByRole("dialog")).toContainText("Enregistrer le départ ?");
    await page.getByRole("dialog").getByRole("button", { name: "Enregistrer le départ" }).click();
    await expect(page.getByText("Terminée").first()).toBeVisible();
    await expect(page.getByText(/Départ anticipé/).first()).toBeVisible(); // history entry
  });

  test("declining asks for confirmation first", async ({ page }) => {
    await loginAs(page, ownerEmail!, ownerPassword!);
    await page.goto("/admin/reservations/nouvelle");
    await page.getByLabel("Nom complet").fill(`À refuser ${run}`);
    await page.getByRole("textbox", { name: "Téléphone" }).fill("0555 11 22 33");
    await page.getByLabel("État de départ").selectOption("pending");
    await page.getByRole("button", { name: "Créer la réservation" }).click();
    await expect(page).toHaveURL(/\/admin\/reservations\/[0-9a-f-]{36}$/);
    await page.getByRole("button", { name: "Refuser", exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText("Refuser cette demande ?");
    await page.getByRole("dialog").getByRole("button", { name: "Retour" }).click();
    await expect(page.getByText("En attente").first()).toBeVisible();
    await page.getByRole("button", { name: "Refuser", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Refuser la demande" }).click();
    await expect(page.getByText("Refusée").first()).toBeVisible();
  });

  test("owner creates a receptionist and sees the temporary password once", async ({ page }) => {
    await loginAs(page, ownerEmail!, ownerPassword!);
    await page.goto("/admin/equipe");
    receptionistEmail = `recep-${run}@test.local`;
    await page.getByLabel("Nom", { exact: true }).fill(`Recep ${run}`);
    await page.getByLabel("E-mail de connexion").fill(receptionistEmail);
    await page.getByRole("button", { name: "Créer le compte" }).click();
    const secret = page.getByTestId("temporary-password");
    await expect(secret).toBeVisible();
    receptionistPassword = (await secret.innerText()).trim();
    expect(receptionistPassword).toHaveLength(16);
    await page.getByRole("button", { name: "J’ai noté le mot de passe" }).click();
    await expect(page.getByTestId("temporary-password")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText(receptionistEmail)).toBeVisible();
    await expect(page.getByText(receptionistPassword)).toHaveCount(0);
  });

  test("receptionist can work reservations but is blocked from settings and users", async ({
    page,
  }) => {
    test.skip(!receptionistPassword, "receptionist was not created");
    await loginAs(page, receptionistEmail, receptionistPassword);
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    await expect(nav.getByRole("link", { name: /^Réservations/ })).toBeVisible();
    await expect(nav.getByRole("link", { name: /^Chambres/ })).toBeVisible();
    for (const name of ["Réglages et tarifs", "Équipe", "Types et chambres"]) {
      await expect(nav.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveCount(0);
    }
    for (const path of ["/admin/parametres", "/admin/equipe", "/admin/types-de-chambre"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/acces-refuse$/);
      await expect(
        page.getByRole("heading", { name: "Accès réservé au propriétaire" }),
      ).toBeVisible();
    }
    // The desk side still works.
    await page.goto("/admin/chambres");
    await expect(page.getByRole("heading", { name: "Chambres", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Gérer les chambres" })).toHaveCount(0);
  });

  test("tablet width keeps the app usable (icon rail)", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await loginAs(page, ownerEmail!, ownerPassword!);
    await expect(page.getByRole("link", { name: /^Réservations/ })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
