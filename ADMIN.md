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
| `/admin/compte`                | owner, receptionist | Change your own password                                                               |
| `/admin/parametres`            | owner               | Park capacity, season, hours, check-in/out times, day-pass and room prices, audit log  |
| `/admin/types-de-chambre`      | owner               | Edit room types, add / deactivate rooms                                                |
| `/admin/equipe`                | owner               | Create receptionists, deactivate / reactivate, reset password                          |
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

- `npm run db:demo` fills a LOCAL database with sample reservations, day passes and a receptionist (refuses non-local URLs).
- `npm run test:components` (jsdom), `npm run test:unit`, `npm run test:integration` (needs `DATABASE_URL_TEST`, a throwaway database whose name contains "test").
- E2E on a local database: `npm run build`, then
  `BETTER_AUTH_URL=http://localhost:3100 E2E_OWNER_EMAIL=... E2E_OWNER_PASSWORD=... npx playwright test tests/e2e/admin-ui.spec.ts`.
  Never point these at the production database.
