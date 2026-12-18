import { addDays } from "@/lib/dates";

/** An inclusive range of dates the hotel does not take bookings for. */
export type BlockedRange = { startDate: string; endDate: string };

export function isBlockedDate(date: string, ranges: readonly BlockedRange[]): boolean {
  return ranges.some((range) => range.startDate <= date && date <= range.endDate);
}

/**
 * First blocked night of a stay, or null. A stay occupies the nights
 * checkIn … checkOut − 1, so leaving on the morning of a blocked day is fine.
 */
export function firstBlockedNight(
  checkIn: string,
  checkOut: string,
  ranges: readonly BlockedRange[],
): string | null {
  let first: string | null = null;
  for (const range of ranges) {
    const night = range.startDate > checkIn ? range.startDate : checkIn;
    if (night <= range.endDate && night < checkOut && (first === null || night < first)) {
      first = night;
    }
  }
  return first;
}

/** The blocked range that contains `date`, if any. */
export function blockedRangeAt(date: string, ranges: readonly BlockedRange[]): BlockedRange | null {
  return ranges.find((range) => range.startDate <= date && date <= range.endDate) ?? null;
}

/** Last date of a run of blocked ranges that touch or overlap, starting at `date`. */
export function blockedRunEnd(date: string, ranges: readonly BlockedRange[]): string {
  let end = date;
  for (let guard = 0; guard < ranges.length + 1; guard++) {
    const next = ranges.find((r) => r.startDate <= addDays(end, 1) && r.endDate > end);
    if (!next) break;
    end = next.endDate;
  }
  return end;
}
