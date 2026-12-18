import { and, eq, isNull } from "drizzle-orm";
import { site } from "@/content/site";
import { getDb } from "@/lib/db";
import {
  dayPassRequests,
  reservations,
  type DayPassRequest,
  type Reservation,
} from "@/lib/db/schema";
import {
  accessExpiry,
  accessUrl,
  contactMatches,
  deriveToken,
  hashToken,
  isWellFormedToken,
  newAccess,
  normalizeReference,
  REFERENCE_PATTERN,
  type AccessKind,
} from "./guest-token";
import { LIMITS, throttle, throttleKey } from "./throttle";

export type TokenFailure = "malformed" | "unknown" | "expired" | "rate_limited";

export type Found<T> = { row: T; reason?: undefined } | { row: null; reason: TokenFailure };

/**
 * Resolves an access token to its reservation. Malformed, unknown and expired tokens all look
 * the same to the caller's user (a generic "link invalid" page); `reason` is for tests and logs
 * (never log the token itself). Unknown/malformed tokens count against a per-IP limit.
 */
export async function findReservationByToken(
  token: string,
  opts: { now?: Date; ipHash?: string | null } = {},
): Promise<Found<Reservation>> {
  const now = opts.now ?? new Date();
  const db = getDb();
  if (!isWellFormedToken(token)) return fail(opts.ipHash, "malformed");
  const [row] = await db
    .select()
    .from(reservations)
    .where(eq(reservations.accessTokenHash, hashToken(token)));
  if (!row) return fail(opts.ipHash, "unknown");
  if (!row.accessExpiresAt || row.accessExpiresAt <= now) return { row: null, reason: "expired" };
  return { row };
}

export async function findDayPassByToken(
  token: string,
  opts: { now?: Date; ipHash?: string | null } = {},
): Promise<Found<DayPassRequest>> {
  const now = opts.now ?? new Date();
  const db = getDb();
  if (!isWellFormedToken(token)) return fail(opts.ipHash, "malformed");
  const [row] = await db
    .select()
    .from(dayPassRequests)
    .where(eq(dayPassRequests.accessTokenHash, hashToken(token)));
  if (!row) return fail(opts.ipHash, "unknown");
  if (!row.accessExpiresAt || row.accessExpiresAt <= now) return { row: null, reason: "expired" };
  return { row };
}

async function fail(
  ipHash: string | null | undefined,
  reason: TokenFailure,
): Promise<Found<never>> {
  if (ipHash) {
    const allowed = await throttle(
      getDb(),
      "badtoken:ip",
      ipHash,
      LIMITS.badTokenPerIp.max,
      LIMITS.badTokenPerIp.windowMs,
    );
    if (!allowed) return { row: null, reason: "rate_limited" };
  }
  return { row: null, reason };
}

export function linkForReservation(r: Pick<Reservation, "accessNonce">): string | null {
  return accessUrl("reservation", r.accessNonce, site.url);
}
export function linkForDayPass(d: Pick<DayPassRequest, "accessNonce">): string | null {
  return accessUrl("day_pass", d.accessNonce, site.url);
}

/**
 * Staff and lookup: the link of a row, creating the access columns first when the row predates
 * guest links. Returns the token (for redirects) and the absolute URL.
 */
export async function ensureAccessLink(
  kind: AccessKind,
  id: string,
  now: Date = new Date(),
): Promise<{ token: string; url: string; expiresAt: Date }> {
  const db = getDb();
  const table = kind === "reservation" ? reservations : dayPassRequests;
  const [row] = await db.select().from(table).where(eq(table.id, id));
  if (!row) throw new Error("Not found");
  const endDate =
    kind === "reservation" ? (row as Reservation).checkOut : (row as DayPassRequest).visitDate;
  let nonce = row.accessNonce;
  let expiresAt = row.accessExpiresAt;
  if (!nonce || !expiresAt || !row.accessTokenHash) {
    const created = newAccess(kind, endDate, now);
    // Only fills a row that still has no link: a concurrent call keeps the first one.
    await db
      .update(table)
      .set(created)
      .where(and(eq(table.id, id), isNull(table.accessNonce)));
    const [again] = await db.select().from(table).where(eq(table.id, id));
    nonce = again?.accessNonce ?? created.accessNonce;
    expiresAt = again?.accessExpiresAt ?? created.accessExpiresAt;
  }
  const token = deriveToken(kind, nonce);
  return { token, url: accessUrl(kind, nonce, site.url) as string, expiresAt: expiresAt as Date };
}

/** Staff: the old link stops working, a fresh one (and a fresh expiry) replaces it. */
export async function regenerateAccessLink(
  kind: AccessKind,
  id: string,
  now: Date = new Date(),
): Promise<{ token: string; url: string; expiresAt: Date }> {
  const db = getDb();
  const table = kind === "reservation" ? reservations : dayPassRequests;
  const [row] = await db.select().from(table).where(eq(table.id, id));
  if (!row) throw new Error("Not found");
  const endDate =
    kind === "reservation" ? (row as Reservation).checkOut : (row as DayPassRequest).visitDate;
  const created = newAccess(kind, endDate, now);
  await db.update(table).set(created).where(eq(table.id, id));
  return {
    token: deriveToken(kind, created.accessNonce),
    url: accessUrl(kind, created.accessNonce, site.url) as string,
    expiresAt: created.accessExpiresAt,
  };
}

/** Staff finds a day pass from a scanned link, a pasted link, a bare token or a reference. */
export function parseTicketInput(
  input: string,
): { kind: "token"; token: string } | { kind: "reference"; reference: string } | null {
  const value = input.trim();
  if (!value) return null;
  const fromPath = /\/(?:billet|sejour)\/([A-Za-z0-9_-]{43})(?:[/?#]|$)/.exec(value);
  if (fromPath?.[1]) return { kind: "token", token: fromPath[1] };
  if (isWellFormedToken(value)) return { kind: "token", token: value };
  const reference = normalizeReference(value);
  if (REFERENCE_PATTERN.test(reference)) return { kind: "reference", reference };
  return null;
}

export type LookupResult =
  | { ok: true; kind: AccessKind; token: string }
  | { ok: false; reason: "not_found" | "rate_limited" };

/**
 * The lookup fallback: reference + the e-mail OR phone given in the request. Any mismatch (unknown
 * reference, wrong contact, expired link, malformed input) returns the same `not_found`, so
 * nobody can learn whether a reference exists. Limited per IP and per reference.
 */
export async function lookupGuestAccess(
  input: { reference: string; contact: string; ipHash: string | null },
  now: Date = new Date(),
): Promise<LookupResult> {
  const db = getDb();
  const reference = normalizeReference(input.reference);
  if (input.ipHash) {
    const ok = await throttle(
      db,
      "lookup:ip",
      input.ipHash,
      LIMITS.lookupPerIp.max,
      LIMITS.lookupPerIp.windowMs,
      now,
    );
    if (!ok) return { ok: false, reason: "rate_limited" };
  }
  const refOk = await throttle(
    db,
    "lookup:ref",
    throttleKey(reference || "-"),
    LIMITS.lookupPerReference.max,
    LIMITS.lookupPerReference.windowMs,
    now,
  );
  if (!refOk) return { ok: false, reason: "rate_limited" };

  if (!REFERENCE_PATTERN.test(reference) || input.contact.trim() === "") {
    return { ok: false, reason: "not_found" };
  }
  const kind: AccessKind = reference.startsWith("AQH") ? "reservation" : "day_pass";
  const table = kind === "reservation" ? reservations : dayPassRequests;
  const [row] = await db.select().from(table).where(eq(table.reference, reference));
  if (!row || !contactMatches(input.contact, row)) return { ok: false, reason: "not_found" };
  const endDate =
    kind === "reservation" ? (row as Reservation).checkOut : (row as DayPassRequest).visitDate;
  // Same window as the link itself: past it, the hotel has to be called.
  if (accessExpiry(endDate, new Date(0)) <= now) return { ok: false, reason: "not_found" };
  const { token } = await ensureAccessLink(kind, row.id, now);
  return { ok: true, kind, token };
}
