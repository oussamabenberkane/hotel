# App client (/sejour, /billet)

Mobile-first, public, French only. **No account, no sign-up.** A guest reaches their reservation or day pass
through a personal link; without it, through a lookup (reference + e-mail or phone).

## Routes

| Route                             | What                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/reservation`                    | Request a stay. On phones: 3 steps (dates, travellers, contact), system date pickers, sticky button. Confirmation shows the personal link + reference. |
| `/billets`                        | Request day passes (sticky button on phones). Confirmation shows the ticket link.                                                                      |
| `/sejour`                         | Lookup: reference (`AQH-…` or `AQP-…`) + the e-mail or phone given in the request.                                                                     |
| `/sejour/[token]`                 | My stay: timeline, dates, room type, room number (only while checked in), price confirmed by the hotel, practical info and hours, message, cancel.     |
| `/billet/[token]`                 | Day-pass ticket: status, date, party, big reference, QR code (when confirmed), park hours, cancel. Reopens offline once opened.                        |
| `/admin/billets/valider`          | Staff: enter or scan a ticket, mark it used.                                                                                                           |
| `/manifest.webmanifest`, `/sw.js` | Light PWA (installable). No push notifications.                                                                                                        |

"Mon séjour" is linked from the landing header, mobile menu and footer.

## Token model (`lib/domain/guest-token.ts`, `guest-access.ts`)

- Token = `HMAC-SHA256(server secret, "<kind>:<nonce>")`, 256 bits, base64url (43 characters).
- The database stores **only** `access_token_hash` (SHA-256 of the token, unique, what requests are matched against),
  `access_nonce` (random 256 bits) and `access_expires_at`. A database leak alone gives no usable link: the server secret
  is needed to derive the token. The token itself is never stored and never logged.
- Why derivable and not random-and-forgotten: staff must be able to show the link again (to copy it and send it by SMS or
  WhatsApp), and the confirmed/declined/cancelled e-mails must carry the same link as the first one.
- Secret: `GUEST_LINK_SECRET` if set, otherwise a key derived from `BETTER_AUTH_SECRET` (already set in Vercel). Production
  refuses to run with neither. **Changing the secret invalidates every link already sent.**
- Expiry: the end of the stay (or the visit day) + 60 days. Expired, unknown and malformed tokens look identical (404 page
  "Lien introuvable ou expiré"). **Nouveau lien** (admin) replaces the nonce: the old link stops working at once.
- Rows created before this feature have no link; it is created on first use (admin "Créer le lien", e-mail, lookup).

## Lookup and mismatch behaviour

`/sejour` takes a reference and an e-mail **or** phone (phones are compared by digits, `+213 555…` = `0555…`). Unknown
reference, wrong contact, malformed input and an expired link all give the same message, so a reference cannot be probed.
Limits (table `guest_throttle`, keys are salted hashes): 10 lookups per hour per IP, 8 per hour per reference, 60 bad
tokens per hour per IP. Public request forms keep their own limit (5 per hour per IP).

## What a guest can do

A new actor, **guest via token** (`GuestActor`, `lib/domain/actor.ts`; `GUEST_ACTIONS` in `lib/permissions.ts`):

| Action               | Rule                                                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Cancel a reservation | status `pending`, or `confirmed` with arrival still in the future. Confirmation dialog.                                                     |
| Cancel day passes    | `pending`, or `confirmed` before the visit day.                                                                                             |
| Message to the hotel | reservation `pending`/`confirmed`/`checked_in`; max 500 characters; 5 per hour per reservation (12 per IP). Stored as a `guest_note` event. |

Everything goes through `transitionReservation` / `transitionDayPass`, which **themselves refuse** a guest actor for any
other target status, another record, or a state outside the rules above (checked under the row lock). A guest never writes
`handled_by`. The hotel gets an e-mail on a guest cancellation or note (non-fatal, like every notification).

## E-mails

received / confirmed / declined / cancelled e-mails (reservations and day passes) carry the link ("Suivre ma réservation",
"Voir mon billet"). A guest with no e-mail gets none: staff send the link by hand (see ADMIN.md).

## Offline and privacy

`/sw.js` (scope `/`) only keeps `/billet/<token>` and `/sejour/<token>` pages the visitor opened, plus the assets they
need; network first, cached copy when offline. It never touches `/admin` or `/api`. The page shows "Mis à jour le …"
because an offline copy can be stale. On a shared phone the cached page stays until the browser data is cleared.
`/sejour/*` and `/billet/*` are served with `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex` and
`Cache-Control: private, no-store`.

## Security notes

- The link is a bearer secret: anyone holding it sees the booking. It contains no personal data. Internal notes, staff
  names and e-mail addresses are never sent to the guest page (read models in `lib/queries/guest.ts`).
- Every server action re-verifies the token; the page that rendered a button proves nothing.
- QR code = the ticket link (unforgeable), drawn server-side as SVG (no client JavaScript).
- Migration `0006_guest_access` is additive (nullable columns + one new table): the previous release keeps working on the
  migrated database.
