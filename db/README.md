# Aqua Hotel data foundation

## Single-hotel setup

This app serves one hotel record with the slug `aqua-hotel`. Provision that record and attach its admin, staff, and client memberships to its ID. Other hotel records and memberships are ignored by the application. There is no superadmin role or platform administration screen. The existing database schema still supports multiple hotel records, so remove obsolete records separately if a database cleanup is required. The app does not delete data automatically.

This schema belongs to Aqua Hotel only. No MyStay connection, project ID, user, or migration is reused.

## Provisioning

1. The independent `aqua-hotel` Neon resource was created on the **Free** plan in Frankfurt (`fra1`) through the Vercel Marketplace installation. It is connected to the existing `aquahotel` Vercel project for Production and Preview, with preview deployment branching enabled. The Vercel Function region is `fra1`.
2. Vercel injected a sensitive, server-only `DATABASE_URL` for both environments. Do not prefix it with `NEXT_PUBLIC_` or print its value. For local work, obtain the pooled TLS URL through an authorized Neon or Vercel secret workflow and keep it in `.env.local`, outside Git.
3. Run `npm run db:migrate`. The runner records versions in `schema_migrations` and skips applied files. Run it on a preview branch first; do not run migrations against MyStay.
4. Run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/tests/access.sql` on a disposable branch to check anonymous, client, and cross-hotel access. This test intentionally rolls back its fixtures.
5. Provision real hotel content and operator accounts in a trusted server-side process. For the first hotel, set `app.role=bootstrap` within a transaction before inserting into `hotels` and `memberships`; create the user's `password_hash` with `hashPassword`, not plain text. Keep the bootstrap connection private. An admin may subsequently create client and staff memberships for their hotel. Public signup is disabled until invitation and account recovery flows exist.
6. Build and redeploy after migrations and the code are committed. Do not expose the Postgres URL through client code or use the Neon Data API against these tables. Deploy the database-backed pages only after adding real, verified hotels and a human operations owner.

## Authentication choice

Neon Managed Better Auth now offers managed email/password and sessions. Auth.js Credentials also supports email/password, but its own docs leave password storage, rate limiting, and password reset to the application. This first backend uses a small server-only email/password module with scrypt and random, hashed, revocable 7-day session tokens in `HttpOnly`, `SameSite=Lax` cookies. The module has no public signup or login UI yet. Managed Better Auth is a good replacement once the new Neon project exists and its auth endpoint and configuration can be tested. Session reads always resolve membership for the requested hotel; roles are never trusted from a browser claim. Add login rate limiting and password reset before exposing login publicly.

## Isolation and contracts

`src/lib/types/domain.ts` exports `HotelSummary`, `HotelDetail`, `StayInquiry`, `ActiveStay`, `Order`, `ServiceRequest`, `Message`, `InquiryRecord`, `Actor`, `Role`, and `Result<T>`. Errors are `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `INVALID_INPUT`, and `UNAVAILABLE`.

Every operational table has `hotel_id`. Composite foreign keys prevent cross-hotel rooms, menu items, orders, and stays. Business tables use forced row level security. `withActor` sets transaction-local user, hotel, and role values; the application also filters by hotel and verifies active membership from a hashed session. These context values are safe only while SQL access remains server-only and all queries use parameters. A user with the database password can impersonate any context, so do not grant that password to browser clients or expose these tables through the Data API. `users` and `sessions` are likewise server-only and not served by a Data API.

Public catalog reads require `published=true`. A public inquiry can be inserted only for a published hotel; only staff and admin of that hotel can read the inbox. The public endpoint checks origin, body size, dates, lengths, and guest count. Add edge rate limiting and abuse monitoring before public launch. Demo hotel IDs never create database inquiries. DZD amounts are integer dinars; local hotel dates are SQL `date`, with timezone `Africa/Algiers` stored per hotel. No direct booking or payment exists.

## Operations implementation

Migration `004_operations.sql` adds assignment, optimistic versions, internal inquiry notes and recorded replies, message triage, and a hotel-scoped operation history. `/fr/operations` now has staff queues and admin-only hotel management. Every action resolves the authenticated hotel membership again and uses a hotel-filtered transaction. Queue updates lock their record and reject stale versions. The inquiry reply field records a response for staff; it does not send e-mail.

Run `npm run db:migrate` and the SQL access test on a disposable Neon branch before using the desk with real records. The migration and role flows have not been exercised against a live database in this workspace.

## Current limits

The Vercel project and free Neon resource now exist and are connected. Migrations and SQL policy tests have **not** run yet. Vercel's embedded SQL editor rejected the multi-statement migration (`cannot insert multiple commands into a prepared statement`), and direct Neon console browser access was blocked. The direct Neon connector is not connected to this chat. The existing production deployment predates these local backend changes; connecting the resource did not deploy them. The discovery UI is still fictional until published hotels are loaded. The client and operations interfaces are implemented locally but remain unavailable with real records until the migrations, operator accounts, and hotel content are provisioned.

Sources for the auth decision: [Neon managed authentication](https://neon.com/faqs), [Auth.js Credentials](https://authjs.dev/getting-started/providers/credentials), [Auth.js credential responsibilities](https://authjs.dev/getting-started/authentication/credentials).
