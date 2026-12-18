import { createHash } from "node:crypto";
import { and, count, eq, gt, lt } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { guestThrottle } from "@/lib/db/schema";

/** Hash of an identifier (reference, IP…) so the throttle table never holds raw personal data. */
export function throttleKey(value: string): string {
  const salt = process.env.IP_HASH_SALT || "aquahotel-dev-salt";
  return createHash("sha256").update(`${salt}:throttle:${value}`).digest("hex");
}

/**
 * Sliding-window limiter backed by the database (serverless instances share no memory).
 * Returns true and records the attempt when fewer than `max` attempts happened for
 * (bucket, key) in the last `windowMs`; returns false, recording nothing, otherwise.
 * Two truly simultaneous requests can both slip through: that is fine for abuse control.
 */
export async function throttle(
  db: Db,
  bucket: string,
  key: string,
  max: number,
  windowMs: number,
  now: Date = new Date(),
): Promise<boolean> {
  const typed = db;
  const since = new Date(now.getTime() - windowMs);
  const [row] = await typed
    .select({ n: count() })
    .from(guestThrottle)
    .where(
      and(
        eq(guestThrottle.bucket, bucket),
        eq(guestThrottle.key, key),
        gt(guestThrottle.createdAt, since),
      ),
    );
  if ((row?.n ?? 0) >= max) return false;
  await typed.insert(guestThrottle).values({ bucket, key, createdAt: now });
  // Housekeeping: now and then drop everything older than two days.
  if (Math.random() < 0.02) {
    await typed
      .delete(guestThrottle)
      .where(lt(guestThrottle.createdAt, new Date(now.getTime() - 2 * 86_400_000)));
  }
  return true;
}

const HOUR = 60 * 60 * 1000;

/** The limits of the guest app. Public forms keep their own 5/hour per IP (lib/client-ip.ts). */
export const LIMITS = {
  lookupPerIp: { max: 10, windowMs: HOUR },
  lookupPerReference: { max: 8, windowMs: HOUR },
  badTokenPerIp: { max: 60, windowMs: HOUR },
  notePerSubject: { max: 5, windowMs: HOUR },
  notePerIp: { max: 12, windowMs: HOUR },
  cancelPerIp: { max: 10, windowMs: HOUR },
} as const;
