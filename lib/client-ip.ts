import { createHash } from "node:crypto";
import { headers } from "next/headers";

/** Salted SHA-256 of the requester IP, for rate limiting only (the raw IP is never stored). */
export async function hashedClientIp(): Promise<string | null> {
  const h = await headers();
  const ip =
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip")?.trim();
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT || "aquahotel-dev-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

/** Relaxed public-form limit: this many requests per IP per window. */
export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
