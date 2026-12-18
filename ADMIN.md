# Espace équipe (/admin)

French only, desktop first (1280 px and up), usable down to 768 px (the sidebar becomes an icon rail).
Every action is checked on the server (`requirePermission` in `lib/authz.ts`); the UI only hides what a
role cannot do.

## Routes

| Route                          | Who                 | What                                                                                   |
| ------------------------------ | ------------------- | -------------------------------------------------------------------------------------- |
| `/admin/login`                 | everyone            | Sign in (no public sign-up)                                                            |
| `/admin`                       | owner, receptionist | Dashboard: arrivals, departures, in-house, pending counts, rooms by status, park level |
| `/admin/reservations`          | owner, receptionist | Inbox: status tabs, filters, search, sort, pagination                                  |
| `/admin/reservations/nouvelle` | owner, receptionist | Phone booking or walk-in (e-mail optional; pending, confirmed or checked in)           |
| `/admin/reservations/[id]`     | owner, receptionist | Detail, history, confirm / decline / cancel / check in / check out / no-show, rooms    |
| `/admin/chambres`              | owner, receptionist | Room board by floor; change room status                                                |
| `/admin/billets`               | owner, receptionist | Day passes: capacity per day, confirm / decline / cancel / mark used                   |
| `/admin/billets/valider`       | owner, receptionist | Validate a ticket at the park entrance: type the reference or scan the QR code         |
| `/admin/compte`                | owner, receptionist | Change your own password                                                               |
| `/admin/parametres`            | owner               | Park capacity, season, hours, check-in/out times, day-pass and room prices, audit log  |
| `/admin/types-de-chambre`      | owner               | Edit room types, add / deactivate rooms                                                |
| `/admin/equipe`                | owner               | Create receptionists, deactivate / reactivate, reset password                          |
| `/admin/finances`              | owner               | Finances: net result of the month, 12-month cash flow, receipts by method, expenses by category |
| `/admin/finances/journal`      | owner               | Ledger of payments and expenses; add an expense, void a line (kept, struck through)            |
| `/admin/finances/a-encaisser`  | owner               | Confirmed stays and tickets not paid in full; record a payment                                 |
| `/admin/acces-refuse`          | -                   | Where a receptionist lands on an owner-only page                                       |
| any other `/admin/...`         | signed in           | Staff 404 inside the shell                                                             |

## Roles

- **owner**: everything.
- **receptionist**: reservations, day passes, room status, internal notes. Not users, prices, settings, room types or room data.

The permission table lives in `lib/permissions.ts`. Nothing is ever hard-deleted: decline, cancel or deactivate.
Irreversible changes (decline, cancel, no-show, early check-out, deactivating an account) ask for confirmation.

## Create the first owner and the first receptionist

1. First owner (once per database): `SEED_OWNER_EMAIL=... SEED_OWNER_PASSWORD=... npm run db:seed` (password: 12 characters or more).
   Remove both variables afterwards.
2. Sign in at `/admin/login` as the owner, open **Équipe**, fill in name and e-mail, **Créer le compte**.
3. A temporary password is shown **once**. Pass it on to the receptionist. At first sign-in they are sent to
   `/admin/mot-de-passe` and cannot reach anything else until they choose their own password (enforced server-side
   in `requireRole`, not only in the UI). Lost it? **Nouveau mot de passe** on their row generates another one
   (open sessions are closed, a change is required again).

## Owner locked out: `npm run owner:reset`

`npm run owner:reset -- owner@example.com` sets a generated temporary password, prints it once, forces a change at
the next sign-in and signs the owner out everywhere. It uses `DATABASE_URL_UNPOOLED` (else `DATABASE_URL`) from the
environment, so to reset production, run it with the production variables (for example after `vercel env pull`).
It refuses accounts that are not owners.

## Migrations on deploy

`npm run build` first runs `scripts/migrate-on-deploy.mjs`: on **production** builds only (`VERCEL_ENV=production`)
it applies the pending files of `drizzle/` through `DATABASE_URL_UNPOOLED` and fails the build on any error.
Preview and local builds skip it. Re-running is safe (Drizzle tracks applied migrations; an advisory lock serialises
concurrent builds). To disable: set `SKIP_MIGRATIONS=1` on the Production environment in Vercel and redeploy.

## Settings and prices

Changes to settings, day-pass prices and room prices write a row in `settings_audit` (old value, new value, who, when);
the last 15 are listed on **Réglages et tarifs**. The public landing reads room and day-pass prices from the database
(cached up to 5 minutes, refreshed as soon as the owner saves). Check-in/out times, park hours and season on the
landing, in the FAQ and in the structured data come from the same settings; only the reception hours stay in
`content/site.ts`.

## Local data and tests

- `npm run db:demo` fills a LOCAL database with a complete demo hotel (refuses non-local URLs): the three login-page test
  accounts plus extra staff (one deactivated, one who must change their password), guests in house, arrivals and departures
  today, pending / cancelled / declined / no-show requests with guest messages, a park day at 370/400, 12 months of payments
  and expenses (a voided payment and expense included) and room statuses. Dates are relative to today. Safe to re-run: it
  first EMPTIES reservations, day passes, payments, expenses and blocked dates (room types, rooms, settings and accounts are
  kept), opens the park all year and sets its capacity to 400. It prints guest links and the accounts at the end.
- `npm run test:components` (jsdom), `npm run test:unit`, `npm run test:integration` (needs `DATABASE_URL_TEST`, a throwaway database whose name contains "test").
- E2E on a local database: `npm run build`, then
  `BETTER_AUTH_URL=http://localhost:3100 E2E_OWNER_EMAIL=... E2E_OWNER_PASSWORD=... npx playwright test tests/e2e/admin-ui.spec.ts`.
  Never point these at the production database.

## Guest app: what staff see and do (see GUEST.md)

- **Valider un billet** (`/admin/billets/valider`, also a button on Billets journée): type the reference (`AQP-2026-0001`)
  or scan the guest's QR code (camera scan works where the browser offers `BarcodeDetector`, e.g. Chrome on Android;
  manual entry always works). The screen shows name, party, date and status; **Marquer comme utilisé** goes through the
  normal day-pass transition (only a confirmed ticket can be used; a ticket for another day needs an explicit
  "malgré la date"). Already used, pending, declined or cancelled tickets are refused with the reason.
- **Messages du client**: a guest can write to the hotel from their link. The message appears in the reservation detail
  ("Messages du client", also in the history) and the hotel gets an e-mail. In the inbox, a reservation with messages
  written since you last opened it shows a yellow **« 1 message »** tag; opening the reservation marks them as read.
- **Lien client** (reservation detail): copy the guest's link, or send it by **WhatsApp** / **SMS** with a ready message.
  This is how a guest created by phone or at the desk (no e-mail) gets their link. **Nouveau lien** cancels the old link
  (use it if a link was shared by mistake). Rows created before guest links existed get theirs with **Créer le lien**.
- A guest can cancel their own pending / future-confirmed reservation or tickets; it shows in the history as
  « Annulée par le client » and the hotel is e-mailed.
