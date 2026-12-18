import { rooms } from "@/content/rooms";
import { firstBlockedNight, type BlockedRange } from "@/lib/availability";
import { addDays, isValidISO } from "@/lib/dates";
import { MAX_NIGHTS, nightsBetween } from "@/lib/validation/booking";

export type ReservationPrefill = {
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  roomType: string;
};

type RawParams = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function count(raw: string, min: number, max: number, fallback: number): number {
  if (!/^\d{1,2}$/.test(raw)) return fallback;
  const n = Number(raw);
  return n >= min && n <= max ? n : fallback;
}

/**
 * Turns `?checkIn=…&checkOut=…&adults=…&children=…&room=…` into safe defaults.
 * Anything invalid is ignored, so a bad link never breaks the page.
 */
export function parsePrefill(
  params: RawParams,
  today: string,
  horizon: string,
  blocked: readonly BlockedRange[],
): ReservationPrefill {
  let checkIn = one(params.checkIn);
  let checkOut = one(params.checkOut);

  if (!isValidISO(checkIn) || checkIn < today || checkIn > horizon) {
    checkIn = "";
    checkOut = "";
  }
  if (checkIn && blocked.some((r) => r.startDate <= checkIn && checkIn <= r.endDate)) {
    checkIn = "";
    checkOut = "";
  }
  if (
    checkOut &&
    (!isValidISO(checkOut) ||
      checkOut <= checkIn ||
      checkOut > addDays(horizon, 1) ||
      nightsBetween(checkIn, checkOut) > MAX_NIGHTS ||
      firstBlockedNight(checkIn, checkOut, blocked))
  ) {
    checkOut = "";
  }

  const room = one(params.room);
  return {
    checkIn,
    checkOut,
    adults: count(one(params.adults), 1, 10, 2),
    children: count(one(params.children), 0, 10, 0),
    roomType: rooms.some((r) => r.slug === room) ? room : "",
  };
}
