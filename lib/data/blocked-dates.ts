import { unstable_cache } from "next/cache";
import { and, asc, gte, lte } from "drizzle-orm";
import type { BlockedRange } from "@/lib/availability";
import { addMonths, endOfMonth } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { blockedDates } from "@/lib/db/schema";
import { todayInAlgiers } from "@/lib/validation/booking";

/** How far ahead visitors can pick dates. */
export const BOOKING_HORIZON_MONTHS = 18;

/** Last bookable day: the end of the month, 18 months from `today`. */
export function horizonEnd(today: string): string {
  return endOfMonth(addMonths(today, BOOKING_HORIZON_MONTHS));
}

const DB_TIMEOUT_MS = 4000;

/** Ranges that touch [from, to], earliest first. Not cached: used by the server-side re-check. */
export async function queryBlockedRanges(from: string, to: string): Promise<BlockedRange[]> {
  const rows = await getDb()
    .select({ startDate: blockedDates.startDate, endDate: blockedDates.endDate })
    .from(blockedDates)
    .where(and(lte(blockedDates.startDate, to), gte(blockedDates.endDate, from)))
    .orderBy(asc(blockedDates.startDate));
  return rows;
}

// Revalidated every 5 minutes; call revalidateTag("blocked-dates") from the future admin.
const cachedRanges = unstable_cache(queryBlockedRanges, ["blocked-ranges"], {
  revalidate: 300,
  tags: ["blocked-dates"],
});

export type BlockedRangesResult = {
  ranges: BlockedRange[];
  /** True when the database could not be read: the page then shows no blocked dates. */
  degraded: boolean;
};

/** Blocked ranges for the booking window. Never throws, so the page always renders. */
export async function getBlockedRanges(today = todayInAlgiers()): Promise<BlockedRangesResult> {
  try {
    const ranges = await Promise.race([
      cachedRanges(today, horizonEnd(today)),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("blocked_dates timeout")), DB_TIMEOUT_MS),
      ),
    ]);
    return { ranges, degraded: false };
  } catch (error) {
    console.error("getBlockedRanges failed", error);
    return { ranges: [], degraded: true };
  }
}
