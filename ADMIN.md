# Espace propriétaire (/admin)

French only, desktop first (1280 px and up), usable down to 768 px (the sidebar becomes an icon rail).
There is one role, the **owner**, and one kind of login. Every action is checked on the server
(`requirePermission` in `lib/authz.ts`).

## Routes

| Route                          | Who       | What                                                                                            |
| ------------------------------ | --------- | ----------------------------------------------------------------------------------------------- |
| `/admin/login`                 | everyone  | Sign in (no public sign-up)                                                                     |
| `/admin`                       | owner     | Dashboard: arrivals, departures, in-house, pending counts, rooms by status, park level          |
| `/admin/reservations`          | owner     | Inbox: status tabs, filters, search, sort, pagination                                           |
| `/admin/reservations/nouvelle` | owner     | Phone booking or walk-in (e-mail optional; pending, confirmed or checked in)                    |
| `/admin/reservations/[id]`     | owner     | Detail, history, confirm / decline / cancel / check in / check out / no-show, rooms             |
| `/admin/chambres`              | owner     | Room board by floor; change room status                                                         |
| `/admin/billets`               | owner     | Day passes: capacity per day, confirm / decline / cancel / mark used                            |
| `/admin/billets/valider`       | owner     | Validate a ticket at the park entrance: type the reference or scan the QR code                  |
| `/admin/compte`                | owner     | Change your own password                                                                        |
| `/admin/parametres`            | owner     | Park capacity, season, hours, check-in/out times, day-pass and room prices, audit log           |
| `/admin/types-de-chambre`      | owner     | Edit room types, add / deactivate rooms                                                         |
| `/admin/finances`              | owner     | Net result of the month, 12-month cash flow, receipts by method, expenses by category           |
| `/admin/finances/journal`      | owner     | Ledger of payments and expenses; add an expense, void a line (kept, struck through)             |
| `/admin/finances/a-encaisser`  | owner     | Confirmed stays and tickets not paid in full; record a payment                                  |
| `/admin/equipe`                | owner     | Each employee’s day, score and allowed zones (AI demo); who can sign in; closed former accounts |
| `/admin/ia`                    | owner     | AI demo: live WebGL plan, alerts, camera feed, lifeguard cover, suggested actions               |
| `/admin/ia/alertes`            | owner     | AI demo: alert history and detail                                                               |
| `/admin/ia/assistant`          | owner     | AI demo: questions with prepared answers                                                        |
| `/admin/ia/previsions`         | owner     | AI demo: seven-day visitors, occupancy and staff to plan                                        |
| `/admin/ia/conseils`           | owner     | AI demo: prices with their reasons, cleaning order, maintenance, guest reviews                  |
| `/admin/ia/simulations`        | owner     | AI demo: play a danger with or without the AI, test the lifeguard team                          |
| `/admin/acces-refuse`          | -         | Where a session without the right role lands                                                    |
| any other `/admin/...`         | signed in | Staff 404 inside the shell                                                                      |

## Roles

Only the owner signs in. Employees have no account: the AI centre shows their work to the owner.
The former `admin` and `receptionist` values stay in the database enum only so old accounts keep their name in the
reservation history. Migration `0009_single_owner` closes those accounts and ends their sessions; they cannot be
reopened. The permission table lives in `lib/permissions.ts`. Nothing is ever hard-deleted: decline, cancel or deactivate.

## AI centre (showcase)

Everything under `/admin/ia`, the briefing on the dashboard and the employee boards on `/admin/equipe` is **simulated**:
no AI model, no camera, no connection to the park app. Each screen says so. `AI_DEMO="false"` hides it all.

- `lib/ai/engine.ts`: the simulation. Zone breaches, missing lifeguards and coverage follow real rules on the simulated
  positions; the hazards (fight, child in trouble, smoke...) are scripted in `lib/ai/incidents.ts`.
- `lib/ai/cast.ts` (employees, allowed zones), `lib/ai/site-plan.ts` (zones), `lib/ai/advice.ts` (figures),
  `lib/ai/assistant.ts` (keyword answers).
- `components/admin/ai/scene.ts`: the plan, three.js. `components/admin/charts/`: the charts, WebGL 2 with an SVG fallback.
- **Presenting**: press **Shift + P** on any page (or **Présenter** in « En direct ») to open the panel that triggers each event.
- **Simulations** (`/admin/ia/simulations`): plays nine dangers from first sign to resolution with a timer, pause, replay and speed, with or without the AI, including the hotel evacuation. The second tab removes lifeguards or adds visitors. It has its own simulation, so the live view is not affected. The timing assumptions are in `DRILLS` (`lib/ai/incidents.ts`) and are examples, not measurements.

## Create the first owner

Once per database: `SEED_OWNER_EMAIL=... SEED_OWNER_PASSWORD=... npm run db:seed` (password: 12 characters or more).
Remove both variables afterwards, then sign in at `/admin/login`.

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

- `npm run db:demo` fills a LOCAL database with a complete demo hotel (a remote one only through `scripts/seed-demo-on-deploy.mjs`):
  the test owner plus closed accounts of former employees, guests in house, arrivals and departures today, requests in every
  status with guest messages, a busy park day, 12 months of payments and expenses and room statuses. Dates are relative to
  today. Safe to re-run: it first EMPTIES reservations, day passes, payments, expenses and blocked dates (room types, rooms,
  settings and accounts are kept), opens the park all year and sets its capacity to 400. It prints guest links at the end.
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
