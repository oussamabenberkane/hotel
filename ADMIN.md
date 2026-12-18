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
3. A temporary password is shown **once**. Pass it on to the receptionist; they can change it in **Mon compte**.
   Lost it? **Nouveau mot de passe** on their row generates another one (their open sessions are closed).

## Settings and prices

Changes to settings, day-pass prices and room prices write a row in `settings_audit` (old value, new value, who, when);
the last 15 are listed on **Réglages et tarifs**. The public landing reads room and day-pass prices from the database
(cached up to 5 minutes, refreshed as soon as the owner saves). Opening hours and check-in/out times shown in
`content/` are still static text.

## Local data and tests

- `npm run db:demo` fills a LOCAL database with sample reservations, day passes and a receptionist (refuses non-local URLs).
- `npm run test:components` (jsdom), `npm run test:unit`, `npm run test:integration` (needs `DATABASE_URL_TEST`, a throwaway database whose name contains "test").
- E2E on a local database: `npm run build`, then
  `BETTER_AUTH_URL=http://localhost:3100 E2E_OWNER_EMAIL=... E2E_OWNER_PASSWORD=... npx playwright test tests/e2e/admin-ui.spec.ts`.
  Never point these at the production database.
