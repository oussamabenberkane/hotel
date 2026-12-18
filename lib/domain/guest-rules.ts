import type { DayPassStatus, ReservationStatus } from "@/lib/db/schema";

/** Pure business rules for what a guest may do. `today` is an Africa/Algiers YYYY-MM-DD. */

export const GUEST_NOTE_MAX = 500;
/** Statuses in which the hotel still wants to hear from the guest. */
export const NOTE_STATUSES: readonly ReservationStatus[] = ["pending", "confirmed", "checked_in"];

/** Cancel: while pending, or confirmed and the stay has not started. */
export function canGuestCancelReservation(
  r: { status: ReservationStatus; checkIn: string },
  today: string,
): boolean {
  return r.status === "pending" || (r.status === "confirmed" && today < r.checkIn);
}

/** Same rule for day passes: pending, or confirmed before the visit day. */
export function canGuestCancelDayPass(
  d: { status: DayPassStatus; visitDate: string },
  today: string,
): boolean {
  return d.status === "pending" || (d.status === "confirmed" && today < d.visitDate);
}

export function canGuestNote(status: ReservationStatus): boolean {
  return NOTE_STATUSES.includes(status);
}
