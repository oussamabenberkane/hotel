import { createHash, createHmac, randomBytes } from "node:crypto";

/**
 * Guest access links. The token is HMAC-SHA256(server secret, "kind:nonce"): 256 bits, base64url.
 * The database keeps only
 *   - access_token_hash: SHA-256 of the token (what a request is matched against), and
 *   - access_nonce: the random 256-bit nonce the token is derived from.
 * A database leak alone therefore yields no usable link (the server secret is also needed), yet
 * staff can show the link again later and e-mails sent after the first one can carry it.
 * Regenerating = new nonce: the old link stops working. Tokens are never logged.
 */
export type AccessKind = "reservation" | "day_pass";

export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** A link stays valid this long after the last day of the stay / the visit. */
export const ACCESS_GRACE_DAYS = 60;

const DEV_SECRET = "aquahotel-dev-guest-link-secret";

/** GUEST_LINK_SECRET, else a key derived from BETTER_AUTH_SECRET. Required in production. */
export function linkSecret(env: Record<string, string | undefined> = process.env): Buffer {
  const explicit = env.GUEST_LINK_SECRET?.trim();
  if (explicit) return Buffer.from(explicit, "utf8");
  const auth = env.BETTER_AUTH_SECRET?.trim();
  if (auth) {
    return createHmac("sha256", auth).update("aquahotel:guest-link:v1").digest();
  }
  if (env.NODE_ENV === "production") {
    throw new Error("GUEST_LINK_SECRET (or BETTER_AUTH_SECRET) is not set");
  }
  return Buffer.from(DEV_SECRET, "utf8");
}

export function newNonce(): string {
  return randomBytes(32).toString("base64url");
}

export function deriveToken(kind: AccessKind, nonce: string, key: Buffer = linkSecret()): string {
  return createHmac("sha256", key).update(`${kind}:${nonce}`).digest("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isWellFormedToken(token: unknown): token is string {
  return typeof token === "string" && TOKEN_PATTERN.test(token);
}

/** End of the last day of the stay / visit (UTC), plus the grace period. */
export function accessExpiry(endDate: string, now: Date = new Date()): Date {
  const end = Date.parse(`${endDate}T23:59:59Z`);
  const base = Math.max(end, now.getTime());
  return new Date(base + ACCESS_GRACE_DAYS * 86_400_000);
}

export type NewAccess = {
  accessNonce: string;
  accessTokenHash: string;
  accessExpiresAt: Date;
};

/** Columns to store on a new reservation / day pass. */
export function newAccess(
  kind: AccessKind,
  endDate: string,
  now: Date = new Date(),
  key?: Buffer,
): NewAccess {
  const nonce = newNonce();
  return {
    accessNonce: nonce,
    accessTokenHash: hashToken(deriveToken(kind, nonce, key)),
    accessExpiresAt: accessExpiry(endDate, now),
  };
}

export function accessPath(kind: AccessKind, token: string): string {
  return kind === "reservation" ? `/sejour/${token}` : `/billet/${token}`;
}

/** Absolute link, or null when the row has no nonce yet (created before guest links existed). */
export function accessUrl(
  kind: AccessKind,
  nonce: string | null | undefined,
  baseUrl: string,
  key?: Buffer,
): string | null {
  if (!nonce) return null;
  return `${baseUrl.replace(/\/+$/, "")}${accessPath(kind, deriveToken(kind, nonce, key))}`;
}

// ---------------------------------------------------------------------------
// Lookup by reference + e-mail or phone
// ---------------------------------------------------------------------------

export function normalizeReference(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export const REFERENCE_PATTERN = /^AQ[HP]-\d{4}-\d{4,}$/;

/** Digits only; drops the country code and the trunk zero so "+213 555 12 34 56" = "0555123456". */
export function normalizePhone(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00213")) digits = digits.slice(5);
  else if (digits.startsWith("213") && digits.length >= 11) digits = digits.slice(3);
  return digits.replace(/^0+/, "");
}

export function contactMatches(given: string, stored: { email: string; phone: string }): boolean {
  const value = given.trim();
  if (!value) return false;
  if (value.includes("@")) {
    const email = stored.email.trim().toLowerCase();
    return email !== "" && value.toLowerCase() === email;
  }
  const a = normalizePhone(value);
  const b = normalizePhone(stored.phone);
  return a.length >= 8 && a === b;
}
